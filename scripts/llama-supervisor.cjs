// An IPC disconnect also occurs if Electron crashes. Own the native process
// here so the OS closes our parent channel even on an ungraceful app exit.
const { spawn } = require('node:child_process')
const { createInterface } = require('node:readline')
const [binary, ...args] = process.argv.slice(2)
const child = spawn(binary, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
let stopping = false
function stop() {
  if (stopping) return
  stopping = true
  child.kill('SIGTERM')
  setTimeout(() => child.kill('SIGKILL'), 2500).unref()
}
process.once('disconnect', stop)
process.once('SIGTERM', stop)
function report(message) {
  if (process.connected) process.send(message, () => {})
}
for (const stream of [child.stdout, child.stderr]) {
  createInterface({ input: stream }).on('line', (line) => {
    const listener =
      /^\s*[\d.]+\s+I\s+srv\s+server_on_li(?:sten)?\s*:\s*listening on http:\/\/127\.0\.0\.1:(\d+)/i.exec(line)
    if (listener) report({ port: Number(listener[1]) })
    const layers = /load_tensors:\s+offloaded (\d+)\/(\d+) layers to GPU/i.exec(line)
    if (layers) report({ gpuLayers: Number(layers[1]) })
    const progress = /(?:loading|progress)[^%]{0,60}?(\d+(?:\.\d+)?)\s*%/i.exec(line)
    if (progress) report({ progress: Number(progress[1]) })
  })
}
child.once('error', () => process.exit(1))
child.once('exit', (code) => process.exit(code ?? 1))
