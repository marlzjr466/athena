// @vitest-environment node
import { mkdtemp, mkdir, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { codexVideoLinks, importCodexVideo } from '../electron/main/ai/codexVideos'

it('finds local video links with spaces or URL encoding while skipping samples and remote links', async () => {
  const cwd = await realpath(tmpdir())
  const path = join(cwd, 'Green Waterfalls.mp4')
  const text = [
    `[Download Green Waterfalls.mp4](<${path}>)`,
    '[Download again](Green%20Waterfalls.mp4)',
    '[Remote](https://example.test/video.mp4)',
    '[Remote without scheme](//example.test/video.mp4)',
    '![Poster](poster.mp4)',
    '`[Example](inline.mp4)`',
    '```md', '[Example](fenced.mp4)', '```',
  ].join('\n')
  expect(codexVideoLinks(text, cwd)).toEqual([path])
})

it('imports only bounded, correctly typed video files in an authorized workspace', async () => {
  const root = await mkdtemp(join(await realpath(tmpdir()), 'athena-codex-video-'))
  try {
    const workspace = join(root, 'workspace')
    await mkdir(workspace)
    const exportPath = join(workspace,'Waterfall.mp4')
    const wrongType = join(workspace,'Invalid.mp4')
    const outside = join(root,'Outside.mp4')
    const link = join(workspace,'Alias.mp4')
    const mp4Header = Buffer.from('000000186674797069736f6d0000020069736f6d6d703432','hex')
    await writeFile(exportPath, mp4Header)
    await writeFile(outside, mp4Header)
    await writeFile(wrongType, Buffer.alloc(mp4Header.length))
    await symlink(outside, link, 'file')
    const artifact = {id:'stored',name:'Waterfall.mp4',mimeType:'video/mp4',storageKey:'stored.mp4',createdAt:1,size:mp4Header.length}
    const store = vi.fn(async () => artifact)
    expect(await importCodexVideo(exportPath,[workspace],store)).toEqual(artifact)
    expect(await importCodexVideo(outside,[workspace],store)).toBeUndefined()
    expect(await importCodexVideo(link,[workspace],store)).toBeUndefined()
    expect(await importCodexVideo(wrongType,[workspace],store)).toBeUndefined()
    expect(store).toHaveBeenCalledExactlyOnceWith({name:'Waterfall.mp4',mimeType:'video/mp4',bytes:mp4Header,provider:'codex-subscription'})
  } finally { await rm(root,{recursive:true,force:true}) }
})
