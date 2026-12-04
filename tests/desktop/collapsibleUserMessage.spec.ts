import { test, expect, _electron as electron } from '@playwright/test'
import { mkdtemp } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import type { ChatSnapshot } from '../../shared/chat'
import { IPC } from '../../shared/ipcChannels'

test('long user messages collapse at 260px without hiding attachments or affecting assistant messages', async () => {
  const profile = await mkdtemp(join(tmpdir(), 'athena-collapsible-message-'))
  const app = await electron.launch({ args: ['.'], env: { ...process.env, ATHENA_TEST_DATA: profile } })
  try {
    await expect.poll(() => app.windows().some(page => page.url().includes('surface=control'))).toBe(true)
    const control = app.windows().find(page => page.url().includes('surface=control'))!
    await control.setViewportSize({ width: 1100, height: 760 })
    await control.getByRole('button', { name: 'Conversation', exact: true }).click()

    const sessionId = '00000000-0000-4000-8000-000000000050'
    const longMarkdown = ['# Implementation requirements', ...Array.from({ length: 28 }, (_, index) => `${index + 1}. Preserve rendered Markdown item ${index + 1} and all of its original text.`), '', '```ts', 'const completePrompt = true', '```'].join('\n\n')
    const snapshot: ChatSnapshot = await control.evaluate(() => window.athena!.getChat())
    snapshot.revision += 100
    snapshot.sessionId = sessionId
    snapshot.sessions = [{ id: sessionId, title: 'Long message layout', createdAt: 1, updatedAt: 1, config: { provider: 'OpenAI', model: null, effort: 'auto' } }]
    snapshot.messages = [
      { id: 'short-user', role: 'user', content: 'Short message', status: 'complete', createdAt: 1 },
      { id: 'long-user', role: 'user', content: longMarkdown, status: 'complete', createdAt: 2 },
      { id: 'long-assistant', role: 'assistant', content: longMarkdown, status: 'complete', createdAt: 3 },
      { id: 'attached-user', role: 'user', content: longMarkdown, status: 'complete', createdAt: 4, attachments: [{ id: '00000000-0000-4000-8000-000000000051', name: 'Pasted specification.txt', mime: 'text/plain', size: 24, kind: 'text', characters: 24, origin: 'paste' }] },
    ]
    await app.evaluate(({ BrowserWindow }, { channel, value }) => {
      BrowserWindow.getAllWindows().find(window => window.webContents.getURL().includes('surface=control'))!.webContents.send(channel, value)
    }, { channel: IPC.chatChanged, value: snapshot })

    await expect(control.getByRole('button', { name: 'Show more' })).toHaveCount(2)
    await expect(control.locator('[data-message-id="short-user"]')).not.toHaveClass(/is-overflowing/)
    await expect(control.getByRole('article', { name: 'Athena message' }).locator('.chat-user-message-collapse')).toHaveCount(0)

    const first = control.locator('[data-message-id="long-user"]')
    const collapsed = await first.evaluate(element => {
      const viewport = element.querySelector<HTMLElement>('.chat-user-message-viewport')!
      const content = element.querySelector<HTMLElement>('.chat-user-message-content')!
      return { clientHeight: viewport.clientHeight, contentHeight: content.scrollHeight, maxHeight: getComputedStyle(viewport).maxHeight, overflow: getComputedStyle(viewport).overflowY }
    })
    expect(collapsed.clientHeight).toBe(260)
    expect(collapsed.contentHeight).toBeGreaterThan(260)
    expect(collapsed.maxHeight).toBe('260px')
    expect(collapsed.overflow).toBe('hidden')

    await first.getByRole('button', { name: 'Show more' }).click()
    await expect(first.getByRole('button', { name: 'Show less' })).toHaveAttribute('aria-expanded', 'true')
    expect(await first.locator('.chat-user-message-viewport').evaluate(element => element.clientHeight)).toBeGreaterThan(260)
    await expect(control.locator('[data-message-id="attached-user"]')).toHaveClass(/is-collapsed/)
    await first.getByRole('button', { name: 'Show less' }).click()
    await first.scrollIntoViewIfNeeded()
    await control.screenshot({ path: join(tmpdir(), 'athena-collapsible-user-message.png') })

    const attachedRow = control.locator('#chat-message-attached-user')
    await expect(attachedRow.getByRole('button', { name: 'Preview Pasted specification.txt' })).toBeVisible()
    expect(await attachedRow.evaluate(element => {
      const attachment = element.querySelector('.chat-message-attachments')
      return attachment !== null && !element.querySelector('.chat-user-message-collapse')?.contains(attachment)
    })).toBe(true)

    await control.setViewportSize({ width: 620, height: 720 })
    await first.scrollIntoViewIfNeeded()
    const transcript = control.locator('.chat-transcript')
    expect(await transcript.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true)
  } finally {
    await app.close()
  }
})
