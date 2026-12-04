import { BrowserWindow, dialog } from 'electron'
import { writeFile } from 'node:fs/promises'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NoteMarkdown } from '../../../shared/NoteMarkdown'
import { noteAsMarkdown, noteTitle, type MyNote } from '../../../shared/myNotes'

const printStyles = `
@page { size: A4; margin: 18mm 19mm; }
* { box-sizing: border-box; }
body { margin: 0; color: #202124; font: 11pt/1.5 -apple-system, BlinkMacSystemFont, Arial, sans-serif; overflow-wrap: anywhere; }
h1,h2,h3,h4,h5,h6 { line-height: 1.25; break-after: avoid; }
h1 { font-size: 23pt; margin: 0 0 14pt; }
h2 { font-size: 16pt; } h3 { font-size: 13pt; }
p,li { orphans: 2; widows: 2; }
pre,code { font-family: Menlo, Consolas, monospace; font-size: 9pt; }
pre { padding: 8pt; background: #f3f4f5; white-space: pre-wrap; }
table { border-collapse: collapse; width: 100%; table-layout: fixed; margin: 10pt 0; }
th,td { text-align: left; padding: 4pt 6pt; border: 1px solid #c9cdd1; }
th { background: #eef0f2; } tr { break-inside: avoid; }
blockquote { margin-left: 0; padding-left: 10pt; border-left: 2pt solid #aeb5ba; }
a { color: #20567e; } hr { border: 0; border-top: 1px solid #c9cdd1; }
.task-list-item { list-style: none; }
`

export async function exportMyNote(note: MyNote, format: 'md'|'pdf') {
  const title = noteTitle(note)
  const filename = title.replace(/[\u0000-\u001f\\/:*?"<>|]/g, '-').replace(/^\.+|[. ]+$/g, '').slice(0, 100) || 'Untitled note'
  const choice = await dialog.showSaveDialog({title:'Export note', defaultPath:filename + '.' + format,
    filters:[{name:format === 'pdf' ? 'PDF document' : 'Markdown', extensions:[format]}]})
  if (choice.canceled || !choice.filePath) return
  if (format === 'md') {
    await writeFile(choice.filePath, noteAsMarkdown(note), {mode:0o600})
    return
  }
  const print = new BrowserWindow({show:false, webPreferences:{sandbox:true, contextIsolation:true, nodeIntegration:false}})
  try {
    const shell = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'"><style>${printStyles}</style></head><body></body></html>`
    await print.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(shell))
    const html = renderToStaticMarkup(createElement('article', null, createElement('h1', null, title), createElement(NoteMarkdown, {body:note.body})))
    // Pass markup as a string literal. The sandboxed print page has no scripts or network access.
    await print.webContents.executeJavaScript('document.title = ' + JSON.stringify(title) + '; document.body.innerHTML = ' + JSON.stringify(html) + '; void 0')
    const bytes = await print.webContents.printToPDF({printBackground:true, pageSize:'A4', preferCSSPageSize:true, generateTaggedPDF:true})
    await writeFile(choice.filePath, bytes, {mode:0o600})
  } finally { print.destroy() }
}
