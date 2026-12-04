import { mkdir, mkdtemp, copyFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
if (process.platform === 'darwin') {
  for (const [file, binary] of [['screenCapture/screenOCR.swift', 'athena-screen-ocr'], ['meetings/meetingAudio.swift', 'athena-meeting-audio'], ['desktop/desktopAccessibility.swift', 'athena-desktop-accessibility']]) {
    const source = resolve('electron/main', file)
    const output = resolve('build/native', binary)
    const old = await stat(output).catch(() => null)
    const capture = binary === 'athena-desktop-accessibility' ? resolve('electron/main/screenCapture/windowStream.swift') : undefined
    if (!old || old.mtimeMs < Math.max((await stat(source)).mtimeMs,(await stat(fileURLToPath(import.meta.url))).mtimeMs,capture ? (await stat(capture)).mtimeMs : 0)) {
      await mkdir(resolve('build/native'), { recursive: true })
      const target=`${process.arch==='arm64'?'arm64':'x86_64'}-apple-macos13.0`
      const stage=await mkdtemp(resolve(tmpdir(),'athena-native-'))
      try {
        const entry=resolve(stage,'main.swift')
        await copyFile(source,entry)
        execFileSync('/usr/bin/xcrun', ['swiftc', '-O', '-target', target, entry,...(capture?['-D','ATHENA_WINDOW_CAPTURE',capture]:[]), '-o', output], { stdio: 'inherit' })
      } finally {await rm(stage,{recursive:true,force:true})}
    }
  }
}
