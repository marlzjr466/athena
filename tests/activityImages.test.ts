// @vitest-environment node
import { mkdtemp, mkdir, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import type { AgentActivity } from '../shared/agent'
import { activityImageReaders, readViewedImage, rememberActivityImages } from '../electron/main/ai/activityImages'
import { ArtifactService } from '../electron/main/ai/artifactService'

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aMZkAAAAASUVORK5CYII=', 'base64')

it('reads original image bytes only inside the granted project', async () => {
  const root = await mkdtemp(join(await realpath(tmpdir()), 'athena-activity-image-'))
  try {
    const workspace = join(root, 'workspace')
    await mkdir(workspace)
    await writeFile(join(workspace, 'view.png'), png)
    await writeFile(join(workspace, 'secret.png'), png)
    await writeFile(join(root, 'outside.png'), png)
    await symlink(join(root, 'outside.png'), join(workspace, 'alias.png'))
    expect(await readViewedImage('view.png', workspace, [workspace])).toEqual({ bytes: png, mimeType: 'image/png' })
    for (const path of ['missing.png', 'secret.png', 'alias.png', '../outside.png', join(root, 'outside.png')]) {
      expect(await readViewedImage(path, workspace, [workspace])).toBeUndefined()
    }
    expect(await readViewedImage('view.png', workspace, [])).toBeUndefined()
  } finally { await rm(root, { recursive: true, force: true }) }
})

it('serves an approved observation through an expiring memory-only asset', async () => {
  vi.useFakeTimers()
  try {
    const activity: AgentActivity = { id: 'capture', tool: 'capture_screen', label: 'Capture', status: 'complete', startedAt: 1 }
    const data = 'data:image/png;base64,' + png.toString('base64')
    rememberActivityImages(activity, [data, data, 'data:image/jpeg;base64,' + png.toString('base64')])
    const readers = activityImageReaders(activity)
    expect(readers).toHaveLength(1)
    expect(activity).toHaveProperty('hasImagePreview', true)
    expect(JSON.stringify(activity)).not.toContain('base64')
    const assets = new ArtifactService('/unused')
    const token = assets.createObservationToken(readers[0])
    expect(await assets.readAssetToken(token)).toEqual({ bytes: png, mimeType: 'image/png', transient: true })
    await vi.advanceTimersByTimeAsync(120_000)
    expect(await assets.readAssetToken(token)).toBeNull()
    expect(activityImageReaders(activity)).toEqual([])
  } finally { vi.useRealTimers() }
})
