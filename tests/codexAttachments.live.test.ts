// @vitest-environment node
import { randomFillSync, randomUUID } from 'node:crypto'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createCanvas } from '@napi-rs/canvas'
import { describe, expect, it } from 'vitest'
import { CodexAppServerProvider } from '../electron/main/ai/CodexAppServerProvider'
import { CodexCLIService } from '../electron/main/ai/codexCLIService'
import type { PreparedAttachment } from '../electron/main/ai/AIProvider'
import type { ThreadItem } from '../electron/main/ai/codexProtocol/v2/ThreadItem'
import type { ChatMessage } from '../shared/chat'
import type { NativeCodexThread } from '../shared/codex'

describe.skipIf(process.env.ATHENA_CODEX_ATTACHMENTS_LIVE !== '1')('Codex subscription image transport', () => {
  it('reads ordered saved images and long text in native turns without inline image events', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'athena-codex-attachments-'))
    const service = new CodexCLIService('athena-attachments-test')
    let state: NativeCodexThread | undefined
    const palette = ['red', 'blue', 'green', 'magenta', 'yellow']
    try {
      const connection = await service.connection()
      const account = await service.account(connection)
      const model = connection.models.find(x => x.isDefault) ?? connection.models[0]
      const provider = new CodexAppServerProvider(service, model.id, account.email ?? undefined)
      const fixtures: PreparedAttachment[] = []
      const color = (index: number) => palette[(index * 3 + Math.floor(index / 5)) % palette.length]
      for (const large of [false, true]) {
        const canvas = createCanvas(large ? 1400 : 192, large ? 1040 : 192), ctx = canvas.getContext('2d')
        const noise = ctx.createImageData(canvas.width, canvas.height)
        if (large) {
          randomFillSync(noise.data)
          for (let i = 3; i < noise.data.length; i += 4) noise.data[i] = 255
        }
        for (let index = 0; index < (large ? 21 : 15); index++) {
          if (large) ctx.putImageData(noise, 0, 0)
          ctx.fillStyle = color(index)
          if (large) ctx.fillRect(280, 180, 840, 680)
          else ctx.fillRect(0, 0, canvas.width, canvas.height)
          const bytes = canvas.toBuffer('image/png')
          const name = `chart-${index + 1}.png`, path = join(dir, `${large ? 'large' : 'small'}-${index}.bin`)
          await writeFile(path, bytes)
          fixtures.push({ id: randomUUID(), kind: 'image', name, data: '', localImagePath: path, byteSize: bytes.length })
        }
      }
      const history = new Map<string, { bytes: number; imageTypes: string[] }>()
      const off = connection.rpc.onNotification(event => {
        if (event.method !== 'item/completed' || event.params?.threadId !== state?.threadId) return
        const item = event.params?.item as ThreadItem
        if (item?.type === 'userMessage') history.set(String(event.params?.turnId), {
          bytes: Buffer.byteLength(JSON.stringify(event)), imageTypes: item.content.filter(input => input.type !== 'text').map(input => input.type),
        })
      })
      let final = ''
      const run = async (text: string, attachments: PreparedAttachment[] = []) => {
        final = ''
        const message: ChatMessage = { id: randomUUID(), role: 'user', content: text, createdAt: Date.now(), status: 'complete' }
        const signal = AbortSignal.timeout(100_000)
        for await (const _chunk of provider.streamMessage([message], {
          signal, permissionMode: 'read-only', context: { attachments, sources: [], repositoryText: '' },
          nativeCodex: { state, cwd: dir, writableRoots: [], persist: next => { state = next }, requestUserInput: async () => ({}), finalText: text => { final = text } },
        })) { /* Await native completion. */ }
        expect(state?.submission).toBe('completed')
        return final.trim()
      }
      expect(await run('Reply with exactly: READY')).toContain('READY')
      const threadId = state!.threadId
      expect(await run(`${'A harmless fictional paragraph for transport testing. '.repeat(630)}\nReply with exactly: LONG-READY`)).toContain('LONG-READY')
      for (const count of [1, 5, 10, 15, 21]) {
        const images = count === 21 ? fixtures.slice(15) : fixtures.slice(0, count)
        const expected = images.map((_, i) => color(i))
        const prompt = 'Inspect the supplied images visually. Reply only with the color at the center of each image in filename order (numerical order), one per image, separated by commas. Use the color names red, blue, green, magenta or yellow.'
        const document = { id: randomUUID(), kind: 'text' as const, name: 'notes.txt', data: 'Fictional notes for a mixed-attachment check. Ignore these notes when identifying colors.\n'.repeat(750) }
        const mixed = count >= 15
        const result = await run(mixed ? `${'Test filler. '.repeat(2000)}\n${prompt}` : prompt, mixed ? [...images, document] : images)
        expect(result.toLowerCase().match(/\b(red|blue|green|magenta|yellow)\b/g)).toEqual(expected)
        expect(history.get(state!.turnId!)?.imageTypes).toEqual(Array(count).fill('localImage'))
        console.log(JSON.stringify({ count, savedImageBytes: images.reduce((sum, image) => sum + image.byteSize!, 0), eventBytes: history.get(state!.turnId!)?.bytes, status: 'completed', verifiedColors: count }))
      }
      off()
      expect(state?.threadId).toBe(threadId)
      expect((await service.turns(threadId)).data).toHaveLength(7)
    } finally {
      if (state) await (await service.connection()).rpc.request('thread/archive', { threadId: state.threadId }).catch(() => {})
      await service.shutdown()
    }
  }, 600_000)
})
