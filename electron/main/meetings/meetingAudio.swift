import AppKit
import AVFoundation
import CoreAudio
import CoreMedia
import ScreenCaptureKit

// stdout is mono PCM16 at 24 kHz. Only source state (never meeting content) goes to stderr.
func message(_ fields: [String: Any], to handle: FileHandle = .standardError) {
    if let json = try? JSONSerialization.data(withJSONObject: fields) { handle.write(json + Data([10])) }
}
struct CaptureError: LocalizedError {
    var message: String
    init(_ message: String) { self.message = message }
    var errorDescription: String? { message }
}
func check(_ status: OSStatus, _ operation: String) throws {
    guard status == noErr else { throw CaptureError("\(operation) failed (macOS \(status)). Check Athena’s System Audio Recording permission.") }
}
func property<T>(_ object: AudioObjectID, _ selector: AudioObjectPropertySelector, _ initial: T) -> T {
    var address = AudioObjectPropertyAddress(mSelector: selector, mScope: kAudioObjectPropertyScopeGlobal, mElement: kAudioObjectPropertyElementMain)
    var value = initial, size = UInt32(MemoryLayout<T>.size)
    return withUnsafeMutablePointer(to: &value) { pointer in
        AudioObjectGetPropertyData(object, &address, 0, nil, &size, pointer) == noErr ? pointer.pointee : initial
    }
}
let browsers: Set<String> = ["com.google.Chrome", "com.google.Chrome.beta", "com.google.chrome.for.testing", "com.google.Chrome.forTesting", "org.chromium.Chromium", "com.microsoft.edgemac", "com.apple.Safari", "com.apple.SafariTechnologyPreview", "org.mozilla.firefox", "com.brave.Browser", "company.thebrowser.Browser", "com.vivaldi.Vivaldi", "com.operasoftware.Opera"]
func meetingKind(_ app: NSRunningApplication) -> String {
    let bundle = app.bundleIdentifier ?? ""
    if browsers.contains(bundle) { return "browser" }
    if ["com.microsoft.teams2", "com.microsoft.teams", "us.zoom.xos", "com.webex.meetingmanager", "com.cisco.webexmeetingsapp", "com.hnc.Discord"].contains(bundle) { return "conference" }
    // Unknown apps may also embed multiple pages. Require explicit app-wide scope for them.
    return "application"
}
func selectable(_ app: NSRunningApplication) -> Bool {
    guard app.activationPolicy == .regular, let id = app.bundleIdentifier, app.bundleURL != nil else { return false }
    return !id.hasPrefix("com.athena.") && id != "com.github.Electron" && !app.isTerminated
}
@available(macOS 14.2, *)
func processObjects(_ app: NSRunningApplication) -> [AudioObjectID] {
    var address = AudioObjectPropertyAddress(mSelector: kAudioHardwarePropertyProcessObjectList, mScope: kAudioObjectPropertyScopeGlobal, mElement: kAudioObjectPropertyElementMain)
    var size: UInt32 = 0
    guard AudioObjectGetPropertyDataSize(AudioObjectID(kAudioObjectSystemObject), &address, 0, nil, &size) == noErr, size > 0 else { return [] }
    var objects = [AudioObjectID](repeating: 0, count: Int(size) / MemoryLayout<AudioObjectID>.size)
    let ok = objects.withUnsafeMutableBytes { AudioObjectGetPropertyData(AudioObjectID(kAudioObjectSystemObject), &address, 0, nil, &size, $0.baseAddress!) == noErr }
    let root = app.bundleURL!.resolvingSymlinksInPath().path + "/Contents/"
    return ok ? objects.prefix(Int(size)/4).filter { object in
        let pid = property(object, kAudioProcessPropertyPID, pid_t(0))
        if pid == app.processIdentifier { return true }
        // Constrain helpers by their real executable location; shared WebKit/audio daemons are never included.
        guard pid > 0 else { return false }
        var path = [CChar](repeating: 0, count: 4 * Int(MAXPATHLEN))
        guard proc_pidpath(pid, &path, UInt32(path.count)) > 0 else { return false }
        return URL(fileURLWithPath: String(cString: path)).resolvingSymlinksInPath().path.hasPrefix(root)
    }.sorted() : []
}
final class PCMOutput {
    private let conversion = DispatchQueue(label: "athena.meeting.pcm")
    private let slots = DispatchSemaphore(value: 8)
    private let out = AVAudioFormat(commonFormat: .pcmFormatInt16, sampleRate: 24000, channels: 1, interleaved: false)!
    private var converter: AVAudioConverter?
    private var packet = Data()
    func submit(_ list: UnsafePointer<AudioBufferList>, format: AVAudioFormat, frames: AVAudioFrameCount) {
        guard frames > 0, frames <= 65536, slots.wait(timeout: .now()) == .success else { return }
        guard let copy = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: frames) else { slots.signal(); return }
        copy.frameLength = frames
        let source = UnsafeMutableAudioBufferListPointer(UnsafeMutablePointer(mutating: list))
        let destination = UnsafeMutableAudioBufferListPointer(copy.mutableAudioBufferList)
        guard source.count == destination.count else { slots.signal(); return }
        for i in source.indices {
            guard let data = source[i].mData, let dst = destination[i].mData, source[i].mDataByteSize >= destination[i].mDataByteSize else { slots.signal(); return }
            memcpy(dst, data, Int(destination[i].mDataByteSize))
        }
        conversion.async { [self] in
            defer { slots.signal() }
            if converter?.inputFormat != format { converter = AVAudioConverter(from: format, to: out) }
            guard let converter, let result = AVAudioPCMBuffer(pcmFormat: out, frameCapacity: UInt32(ceil(Double(frames)*24000/format.sampleRate))+64) else { return }
            var supplied = false
            let status = converter.convert(to: result, error: nil) { _, state in
                if supplied { state.pointee = .noDataNow; return nil }
                supplied = true; state.pointee = .haveData; return copy
            }
            if status != .error, let data = result.int16ChannelData, result.frameLength > 0 {
                packet.append(UnsafeBufferPointer(start: data[0], count: Int(result.frameLength)))
                while packet.count >= 4800 {
                    FileHandle.standardOutput.write(packet.prefix(4800))
                    packet.removeFirst(4800)
                }
            }
        }
    }
}
@available(macOS 14.2, *)
final class ProcessTap {
    var tap = AudioObjectID(kAudioObjectUnknown), device = AudioObjectID(kAudioObjectUnknown)
    var io: AudioDeviceIOProcID?
    deinit { stop() }
    func stop() {
        if let io { AudioDeviceStop(device, io); AudioDeviceDestroyIOProcID(device, io); self.io = nil }
        if device != kAudioObjectUnknown { AudioHardwareDestroyAggregateDevice(device); device = kAudioObjectUnknown }
        if tap != kAudioObjectUnknown { AudioHardwareDestroyProcessTap(tap); tap = kAudioObjectUnknown }
    }
    func start(objects: [AudioObjectID], sink: PCMOutput) throws {
        guard !objects.isEmpty else { throw CaptureError("The application has no identifiable Core Audio process yet.") }
        let description = CATapDescription(monoMixdownOfProcesses: objects)
        description.name = "Athena meeting audio"; description.isPrivate = true; description.muteBehavior = .unmuted
        try check(AudioHardwareCreateProcessTap(description, &tap), "Create application tap")
        var asbd = property(tap, kAudioTapPropertyFormat, AudioStreamBasicDescription())
        guard let format = AVAudioFormat(streamDescription: &asbd), asbd.mBytesPerFrame > 0 else { throw CaptureError("Unsupported meeting audio format.") }
        let spec: [String: Any] = [
            kAudioAggregateDeviceNameKey: "Athena meeting input", kAudioAggregateDeviceUIDKey: UUID().uuidString,
            kAudioAggregateDeviceIsPrivateKey: true, kAudioAggregateDeviceTapAutoStartKey: false,
            kAudioAggregateDeviceTapListKey: [[kAudioSubTapUIDKey: description.uuid.uuidString, kAudioSubTapDriftCompensationKey: true]]
        ]
        try check(AudioHardwareCreateAggregateDevice(spec as CFDictionary, &device), "Create private tap input")
        let bytesPerFrame = asbd.mBytesPerFrame
        try check(AudioDeviceCreateIOProcIDWithBlock(&io, device, DispatchQueue(label: "athena.meeting.tap")) { _, input, _, _, _ in
            guard input.pointee.mNumberBuffers > 0 else { return }
            sink.submit(input, format: format, frames: input.pointee.mBuffers.mDataByteSize / bytesPerFrame)
        }, "Attach application audio input")
        try check(AudioDeviceStart(device, io), "Start application audio input")
    }
}
final class ScreenAudio: NSObject, SCStreamOutput, SCStreamDelegate {
    let sink: PCMOutput
    var stream: SCStream?
    init(_ sink: PCMOutput) { self.sink = sink }
    func start(_ pid: pid_t) async throws {
        let content = try await SCShareableContent.excludingDesktopWindows(true, onScreenWindowsOnly: false)
        guard let selected = content.applications.first(where: { $0.processID == pid }), let display = content.displays.first else { throw CaptureError("The selected application is unavailable to ScreenCaptureKit.") }
        let filter = SCContentFilter(display: display, including: [selected], exceptingWindows: [])
        let config = SCStreamConfiguration()
        config.capturesAudio = true; config.excludesCurrentProcessAudio = true; config.channelCount = 1; config.sampleRate = 24000
        config.width = 2; config.height = 2; config.minimumFrameInterval = CMTime(value: 1, timescale: 1)
        let stream = SCStream(filter: filter, configuration: config, delegate: self)
        try stream.addStreamOutput(self, type: .audio, sampleHandlerQueue: DispatchQueue(label: "athena.meeting.sc.audio"))
        self.stream = stream; try await stream.startCapture()
    }
    func stream(_ stream: SCStream, didStopWithError error: Error) { message(["error": error.localizedDescription]); exit(1) }
    func stream(_ stream: SCStream, didOutputSampleBuffer sample: CMSampleBuffer, of type: SCStreamOutputType) {
        guard type == .audio, sample.isValid, let description = sample.formatDescription,
              let asbd = CMAudioFormatDescriptionGetStreamBasicDescription(description), let format = AVAudioFormat(streamDescription: asbd) else { return }
        try? sample.withAudioBufferList { buffers, _ in
            sink.submit(UnsafePointer(buffers.unsafePointer), format: format, frames: UInt32(sample.numSamples))
        }
    }
}
let args = Array(CommandLine.arguments.dropFirst())
let apps = NSWorkspace.shared.runningApplications.filter(selectable)
if args == ["list"] {
    let values: [[String: Any]] = apps.map { app in
        var playing = false, usingInput = false
        let kind = meetingKind(app)
        if #available(macOS 14.2, *) {
            let objects = processObjects(app)
            playing = objects.contains { property($0, kAudioProcessPropertyIsRunningOutput, UInt32(0)) != 0 }
            if kind == "browser" && playing {
                usingInput = objects.contains { property($0, kAudioProcessPropertyIsRunningInput, UInt32(0)) != 0 }
            }
        }
        return ["id": app.bundleIdentifier!, "name": app.localizedName ?? app.bundleIdentifier!, "kind": kind, "playing": playing, "usingInput": usingInput]
    }
    message(["targets": values], to: .standardOutput); exit(0)
}
if args.count == 3, args[0] == "open-tab" {
    guard let target = apps.first(where: { $0.bundleIdentifier == args[1] }), meetingKind(target) == "browser",
          let bundle = target.bundleURL, let url = URL(string: args[2]), url.scheme == "http", url.host == "127.0.0.1",
          url.port != nil, url.path == "/", url.user == nil, url.password == nil, url.fragment?.count == 64 else { exit(1) }
    let config = NSWorkspace.OpenConfiguration()
    NSWorkspace.shared.open([url], withApplicationAt: bundle, configuration: config) { _, error in exit(error == nil ? 0 : 1) }
    RunLoop.main.run()
}
if args.count == 2 && args[0] == "windows" {
    guard let app = apps.first(where: { $0.bundleIdentifier == args[1] }) else { message(["error":"Meeting application unavailable."]); exit(1) }
    Task { @MainActor in
        do {
            let content = try await SCShareableContent.excludingDesktopWindows(true, onScreenWindowsOnly: false)
            let windows = content.windows.filter { $0.owningApplication?.processID == app.processIdentifier && $0.windowLayer == 0 && $0.frame.width > 80 && $0.frame.height > 60 }
            message(["pid": Int(app.processIdentifier), "windows": windows.map { ["id":String($0.windowID), "name":$0.title ?? app.localizedName ?? "Meeting window"] }], to: .standardOutput)
            exit(0)
        } catch { message(["error":error.localizedDescription]); exit(1) }
    }
    RunLoop.main.run()
}
guard args.count == 3, args[0] == "capture", ["auto","tap","screen"].contains(args[2]), let target = apps.first(where: { $0.bundleIdentifier == args[1] }) else {
    message(["error": "Choose a running meeting application."]); exit(1)
}
let sink = PCMOutput()
var stopping = false
var cleanup = { }
func finish(_ code: Int32) { if stopping { return }; stopping = true; cleanup(); exit(code) }
let inputEnd = DispatchSource.makeReadSource(fileDescriptor: STDIN_FILENO, queue: .main)
inputEnd.setEventHandler { var byte: UInt8 = 0; if read(STDIN_FILENO, &byte, 1) <= 0 { finish(0) } }; inputEnd.resume()
signal(SIGTERM, SIG_IGN)
let termination = DispatchSource.makeSignalSource(signal: SIGTERM, queue: .main)
termination.setEventHandler { finish(0) }; termination.resume()
Task { @MainActor in
    do {
        if #available(macOS 14.2, *), args[2] != "screen" {
            let tap = ProcessTap()
            do {
                var objects = processObjects(target)
                try tap.start(objects: objects, sink: sink)
                cleanup = { tap.stop() }
                message(["method":"Core Audio process tap", "ready":true])
                var output = property(AudioObjectID(kAudioObjectSystemObject), kAudioHardwarePropertyDefaultOutputDevice, AudioObjectID(0))
                while !target.isTerminated {
                    try await Task.sleep(nanoseconds: 1_000_000_000)
                    let next = processObjects(target)
                    let route = property(AudioObjectID(kAudioObjectSystemObject), kAudioHardwarePropertyDefaultOutputDevice, AudioObjectID(0))
                    if next != objects || route != output {
                        tap.stop()
                        try tap.start(objects: next, sink: sink)
                        objects = next; output = route
                        message(["method":"Core Audio process tap", "ready":true])
                    }
                }
                throw CaptureError("The selected meeting application closed.")
            } catch {
                tap.stop()
                if args[2] == "tap" || target.isTerminated { throw error }
            }
        } else if args[2] == "tap" { throw CaptureError("Core Audio process taps require macOS 14.2 or later.") }
        let audio = ScreenAudio(sink)
        try await audio.start(target.processIdentifier)
        message(["method":"ScreenCaptureKit application audio", "ready":true])
        while !target.isTerminated { try await Task.sleep(nanoseconds: 1_000_000_000) }
        try? await audio.stream?.stopCapture()
        throw CaptureError("The selected meeting application closed.")
    } catch { message(["error":error.localizedDescription]); finish(1) }
}
RunLoop.main.run()
