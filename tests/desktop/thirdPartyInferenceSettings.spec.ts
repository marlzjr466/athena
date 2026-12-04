import { expect, test, _electron as electron, type ElectronApplication } from '@playwright/test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { inferenceConnectionSchema } from '../../shared/thirdPartyInference'

test('can select Bearer authentication from the connection editor', async () => {
  const data = await mkdtemp(join(tmpdir(), 'athena-inference-editor-'))
  let app: ElectronApplication | undefined
  try {
    const profile = inferenceConnectionSchema.parse({
      id: '11111111-1111-4111-8111-111111111111', name: 'Test gateway', provider: 'openai-compatible',
      protocol: 'openai-chat-completions', auth: 'api-key', baseUrl: 'https://example.com/v1', createdAt: 1, updatedAt: 1,
    })
    const config = join(data, 'third-party-inference')
    await mkdir(config)
    await writeFile(join(config, 'connections.json'), JSON.stringify({ version: 1, connections: [profile] }))

    app = await electron.launch({ args: ['.'], env: { ...process.env, ATHENA_TEST_DATA: data } })
    await expect.poll(() => app!.windows().some(page => page.url().includes('surface=control'))).toBe(true)
    const page = app.windows().find(page => page.url().includes('surface=control'))!
    await page.getByRole('button', { name: 'AI', exact: true }).click()
    await page.getByRole('button', { name: 'Add Account', exact: true }).click()
    await page.getByRole('button', { name: /Third-Party Inference/ }).click()
    await page.getByRole('button', { name: 'Edit', exact: true }).click()
    const editor = page.getByRole('dialog', { name: 'Edit connection' })

    const authentication = editor.getByRole('combobox', { name: 'Inference authentication' })
    await authentication.hover()
    await page.getByRole('option', { name: 'Bearer token', exact: true }).click({ timeout: 5_000 })
    await expect(authentication).toHaveText('Bearer token')
    await expect(editor.getByLabel('Bearer token', { exact: true })).toBeVisible()
  } finally {
    await app?.close()
    await rm(data, { recursive: true, force: true })
  }
})
