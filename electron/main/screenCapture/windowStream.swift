import AppKit
import ScreenCaptureKit
import CoreMedia
import CoreImage
import ImageIO
import UniformTypeIdentifiers
import Vision

// Runs inside the existing signed AX helper. Only the selected WindowServer ID
// and its owner may produce images. Stdout is a bounded, line-framed local pipe.
private let captureWriteLock = NSLock()
private func captureEvent(_ fields: [String: Any]) {
    guard let bytes = try? JSONSerialization.data(withJSONObject: fields) else { return }
    captureWriteLock.lock()
    defer {captureWriteLock.unlock()}
    FileHandle.standardOutput.write(bytes + Data([10]))
}
private struct CaptureUnavailable: Error { let reason: String }
@available(macOS 13.0, *)
private final class WindowFrames: NSObject, SCStreamOutput, SCStreamDelegate {
    let id: CGWindowID, expectedPID: pid_t, maxSize: Int, fps: Int
    let queue = DispatchQueue(label: "athena.window.frames")
    private var deliveredFrame = false // Accessed only on the sample queue.
    let context = CIContext(options: [.cacheIntermediates: false])
    var receiveImage: ((CGImage) -> Void)?
    var owner: pid_t = 0
    var stream: SCStream?
    var lastSize = CGSize.zero
    var lastGeometry: CGRect = .null
    init(id: CGWindowID, pid: pid_t, maxSize: Int, fps: Int) {
        self.id=id; expectedPID=pid; self.maxSize=maxSize; self.fps=fps
    }
    func window() async throws -> SCWindow {
        let content = try await SCShareableContent.excludingDesktopWindows(true, onScreenWindowsOnly: false)
        guard let w=content.windows.first(where: { $0.windowID==id }), let process=w.owningApplication,
              (expectedPID==0 || process.processID==expectedPID), (owner==0 || owner==process.processID),
              w.windowLayer==0 else { throw CaptureUnavailable(reason: "closed") }
        // An app in a different Space can expose a live, non-minimized AX main
        // window even when ScreenCaptureKit marks its surface off screen.
        var available=w.isOnScreen
        if !available && expectedPID==process.processID && AXIsProcessTrusted() {
            let target=AXUIElementCreateApplication(process.processID)
            available=applicationWindows(target,expectedPID).filter { window in
                (attribute(window,"AXMinimized") as? Bool)==false && elementFrame(window)==w.frame
            }.count==1
        }
        guard available, w.frame.width>1, w.frame.height>1,
              NSRunningApplication(processIdentifier:process.processID)?.isHidden==false else {
            throw CaptureUnavailable(reason:"unavailable")
        }
        return w
    }
    func configuration(_ w: SCWindow, _ filter: SCContentFilter) -> SCStreamConfiguration {
        let config=SCStreamConfiguration()
        var pixelScale: CGFloat=1
        if #available(macOS 14.0, *) {
            pixelScale=CGFloat(filter.pointPixelScale)
            config.ignoreShadowsSingleWindow=true
        }
        let scale=min(pixelScale,CGFloat(maxSize)/max(w.frame.width,w.frame.height))
        config.width=max(2,Int((w.frame.width*scale).rounded()))
        config.height=max(2,Int((w.frame.height*scale).rounded()))
        config.queueDepth=3; config.showsCursor=false; config.capturesAudio=false
        config.minimumFrameInterval=CMTime(value:1,timescale:CMTimeScale(fps))
        return config
    }
    func geometry(_ w:SCWindow) {
        if receiveImage != nil { return }
        let r=w.frame
        captureEvent(["kind":"target","id":id,"pid":owner,"title":String((w.title ?? "").prefix(180)),
                      "app":w.owningApplication?.applicationName ?? "", "x":r.minX,"y":r.minY,"width":r.width,"height":r.height,
                      "background":NSWorkspace.shared.frontmostApplication?.processIdentifier != owner])
    }
    func frame(_ image:CGImage) {
        if let receiveImage { receiveImage(image); deliveredFrame=true; return }
        let output=NSMutableData()
        guard let encoder=CGImageDestinationCreateWithData(output,UTType.jpeg.identifier as CFString,1,nil) else {return}
        CGImageDestinationAddImage(encoder,image,[kCGImageDestinationLossyCompressionQuality:0.70] as CFDictionary)
        guard CGImageDestinationFinalize(encoder),output.length>0,output.length<=2*1024*1024 else {return}
        captureEvent(["kind":"frame","id":id,"pid":owner,"width":image.width,"height":image.height,
                      "at":Int64(Date().timeIntervalSince1970*1000),"jpeg":(output as Data).base64EncodedString()])
    }
    func stream(_ stream:SCStream, didOutputSampleBuffer sampleBuffer:CMSampleBuffer, of type:SCStreamOutputType) {
        guard type == .screen,sampleBuffer.isValid,
              let attachments=CMSampleBufferGetSampleAttachmentsArray(sampleBuffer,createIfNecessary:false) as? [[SCStreamFrameInfo:Any]],
              let status=attachments.first?[.status] as? Int,status==SCFrameStatus.complete.rawValue,
              let buffer=sampleBuffer.imageBuffer else {return}
        autoreleasepool {
            let image=CIImage(cvPixelBuffer:buffer)
            if let cg=context.createCGImage(image,from:image.extent){frame(cg);deliveredFrame=true}
        }
    }
    func stream(_ stream:SCStream,didStopWithError error:Error) {captureEvent(["kind":"state","reason":"interrupted"]);exit(3)}
    func start(single:Bool) async throws {
        let w=try await window()
        owner=w.owningApplication!.processID
        let filter=SCContentFilter(desktopIndependentWindow:w)
        let cfg=configuration(w,filter)
        geometry(w)
        if single, #available(macOS 14.0, *) {
            if let img=try? await SCScreenshotManager.captureImage(contentFilter:filter,configuration:cfg) {
                _=try await window()
                frame(img);return
            }
            // A window on another Space can still supply complete stream frames
            // when the one-shot capture API rejects the same filter.
            _=try await window()
        }
        let stream=SCStream(filter:filter,configuration:cfg,delegate:self);self.stream=stream
        try stream.addStreamOutput(self,type:.screen,sampleHandlerQueue:queue)
        try await stream.startCapture()
        if single {
            let deadline=Date().addingTimeInterval(6)
            while !queue.sync(execute:{deliveredFrame}) && Date()<deadline {try await Task.sleep(nanoseconds:40_000_000)}
            try await stream.stopCapture()
            _=try await window()
            guard queue.sync(execute:{deliveredFrame}) else {throw CaptureUnavailable(reason:"interrupted")}
            return
        }
        lastSize=CGSize(width:cfg.width,height:cfg.height);lastGeometry=w.frame
        var background=NSWorkspace.shared.frontmostApplication?.processIdentifier != owner
        while true {
            try await Task.sleep(nanoseconds:750_000_000)
            let current=try await window()
            let next=configuration(current,SCContentFilter(desktopIndependentWindow:current))
            let size=CGSize(width:next.width,height:next.height)
            let covered=NSWorkspace.shared.frontmostApplication?.processIdentifier != owner
            if size != lastSize {try await stream.updateConfiguration(next);lastSize=size}
            if current.frame != lastGeometry || covered != background {geometry(current);lastGeometry=current.frame;background=covered}
        }
    }
}
func runWindowCapture() -> Never {
    let args=CommandLine.arguments
    guard args.count==7,["single","stream"].contains(args[2]),let id=UInt32(args[3]),id>0,
          let pid=Int32(args[4]),pid>=0, let size=Int(args[5]),(320...1600).contains(size),
          let fps=Int(args[6]),(1...12).contains(fps) else {exit(2)}
    guard CGPreflightScreenCaptureAccess() else {captureEvent(["kind":"state","reason":"permission"]);exit(2)}
    let worker=WindowFrames(id:id,pid:pid,maxSize:size,fps:fps)
    FileHandle.standardInput.readabilityHandler={handle in if handle.availableData.isEmpty {exit(0)} }
    Task {
        do{try await worker.start(single:args[2]=="single");exit(0)}
        catch {captureEvent(["kind":"state","reason":(error as? CaptureUnavailable)?.reason ?? "interrupted"]);exit(3)}
    }
    dispatchMain()
}

// Locate the accessibility region that contains an incoming presentation. A Share
// button, a person's camera tile and an ordinary meeting window are not evidence.
private func presentationRegion(_ window: AXUIElement) -> AXUIElement? {
    let names: Set<String> = ["shared content", "shared content view", "shared content area", "shared screen", "shared presentation", "screen share content", "screen sharing content"]
    var queue = [window], index = 0, seen = Set<CFHashCode>()
    var regions: [AXUIElement] = []
    while index < queue.count && index < 1800 {
        let node = queue[index]
        index += 1
        guard seen.insert(CFHash(node)).inserted else { continue }
        let role = text(attribute(node, "AXRole"))
        if ["AXGroup", "AXImage", "AXScrollArea", "AXWindow"].contains(role),
           ["AXTitle","AXDescription"].contains(where: { names.contains(text(attribute(node,$0)).lowercased()) }),
           let rect = elementFrame(node), rect.width >= 120, rect.height >= 72 {
            regions.append(node)
            continue
        }
        // Chat messages, document fields and lists cannot name a presentation.
        if ["AXTextArea","AXTextField","AXList","AXTable","AXMenu","AXOutline"].contains(role) { continue }
        queue.append(contentsOf: (attribute(node, "AXChildren") as? [AXUIElement] ?? []).prefix(200))
    }
    return regions.count == 1 ? regions[0] : nil
}

private struct PresentationRegion {
    let window: AXUIElement, surface: AXUIElement, bounds: CGRect, content: CGRect
}

private func findPresentation(_ app: NSRunningApplication) -> PresentationRegion? {
    let ax = AXUIElementCreateApplication(app.processIdentifier)
    AXUIElementSetMessagingTimeout(ax, 0.4)
    let regions = applicationWindows(ax,app.processIdentifier).compactMap { window -> PresentationRegion? in
        guard attribute(window,"AXMinimized") as? Bool != true, let bounds=elementFrame(window),
              let surface=presentationRegion(window), let content=elementFrame(surface), bounds.contains(content) else {return nil}
        return PresentationRegion(window:window,surface:surface,bounds:bounds,content:content)
    }
    return regions.count == 1 ? regions[0] : nil
}

private func presentation(_ bundle: String, includeImage: Bool) async throws -> [String: Any] {
    guard AXIsProcessTrusted() && CGPreflightScreenCaptureAccess() else {return ["state":"permission"]}
    let apps=NSRunningApplication.runningApplications(withBundleIdentifier:bundle)
    guard apps.count==1, let app=apps.first, !app.isHidden, let region=findPresentation(app) else {return ["state":"waiting"]}
    let content = try await SCShareableContent.excludingDesktopWindows(true,onScreenWindowsOnly:false)
    let matches = content.windows.filter { $0.owningApplication?.processID==app.processIdentifier && $0.windowLayer==0 && $0.frame==region.bounds }
    guard matches.count==1, let w=matches.first else {return ["state":"waiting"]}
    let frames=WindowFrames(id:w.windowID,pid:app.processIdentifier,maxSize:1600,fps:2)
    var cropped: CGImage?
    frames.receiveImage = { image in
        let x=CGFloat(image.width)/region.bounds.width, y=CGFloat(image.height)/region.bounds.height
        let rect=region.content.offsetBy(dx:-region.bounds.minX,dy:-region.bounds.minY)
        let x0=ceil(rect.minX*x), y0=ceil(rect.minY*y)
        cropped=image.cropping(to:CGRect(x:x0,y:y0,width:floor(rect.maxX*x)-x0,height:floor(rect.maxY*y)-y0))
    }
    try await frames.start(single:true)
    guard let image=cropped, let now=findPresentation(app), CFEqual(now.window,region.window),
          CFEqual(now.surface,region.surface), now.bounds==region.bounds, now.content==region.content else {return ["state":"waiting"]}
    let ocr=VNRecognizeTextRequest()
    ocr.recognitionLevel = .accurate
    ocr.usesLanguageCorrection=false
    ocr.automaticallyDetectsLanguage=true
    try VNImageRequestHandler(cgImage:image).perform([ocr])
    let lines=(ocr.results ?? []).compactMap { $0.topCandidates(1).first?.string }
    var result:[String:Any]=["state":"presenting","window":String(w.windowID),"text":String(lines.joined(separator:"\n").prefix(16000))]
    if includeImage {
        let bytes=NSMutableData()
        guard let encoder=CGImageDestinationCreateWithData(bytes,UTType.jpeg.identifier as CFString,1,nil) else { throw CaptureUnavailable(reason:"unavailable") }
        CGImageDestinationAddImage(encoder,image,[kCGImageDestinationLossyCompressionQuality:0.76] as CFDictionary)
        guard CGImageDestinationFinalize(encoder), bytes.length<=2*1024*1024 else {throw CaptureUnavailable(reason:"unavailable")}
        result["jpeg"]=(bytes as Data).base64EncodedString()
    }
    return result
}

func runPresentationCapture() -> Never {
    let args=CommandLine.arguments
    guard args.count==3 || args.count==4 && args[3]=="image" else {exit(2)}
    Task {
        do { captureEvent(try await presentation(args[2],includeImage:args.count==4)) }
        catch { captureEvent(["state":"unavailable"]) }
        exit(0)
    }
    dispatchMain()
}
