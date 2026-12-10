import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ArtifactCards } from '../src/features/chat/ArtifactCards'

const { context } = vi.hoisted(() => ({ context: vi.fn(async (input: { action: string }) => input.action === 'artifact-url'
  ? { ok: true, assetUrl: 'data:image/png;base64,iVBORw0KGgo=' }
  : input.action === 'preview-artifact' ? { ok: true, preview: 'data:image/png;base64,iVBORw0KGgo=' }
    : { ok: true, saved: true }) }))
vi.mock('../src/services/desktop', () => ({ desktop: { chatContext: context } }))

const artifact = {
  id: '00000000-0000-4000-8000-000000000001', name: 'athena.png', mimeType: 'image/png', size: 128,
  createdAt: 1, storageKey: '00000000-0000-4000-8000-000000000001.png', status: 'ready' as const, width: 1024, height: 1536,
}

describe('generated artifact conversation rendering', () => {
  it('loads the real image and shows only action icons beneath the preview', async () => {
    const { container } = render(<ArtifactCards sessionId="00000000-0000-4000-8000-000000000002" artifacts={[artifact]} />)
    await waitFor(() => expect(screen.getByRole('img', { name: 'athena.png' })).toBeVisible())
    const actions = container.querySelector('figcaption')!
    expect(actions.textContent?.trim()).toBe('')
    for (const name of ['Edit', 'Animate image', 'Create GIF', 'Delete file', 'Download athena.png']) {
      expect(within(actions).getByRole('button', { name }).querySelector('svg')).toBeInTheDocument()
    }
    expect(screen.queryByText('athena.png')).toBeNull()
    expect(screen.queryByText(/image\/png|1024×1536/)).toBeNull()
    fireEvent.click(screen.getByRole('img', { name: 'athena.png' }))
    expect(screen.getByRole('dialog', { name: 'athena.png full-size viewer' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeVisible()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(context).toHaveBeenCalledWith({ action: 'artifact-url', sessionId: '00000000-0000-4000-8000-000000000002', id: artifact.id })
  })

  it('keeps videos and files actionable without showing names or other metadata', async () => {
    const sessionId = '00000000-0000-4000-8000-000000000002'
    const video = { ...artifact, id: '00000000-0000-4000-8000-000000000003', name: 'preview.mp4', mimeType: 'video/mp4', duration: 7 }
    const file = { ...artifact, id: '00000000-0000-4000-8000-000000000004', name: 'report.pdf', mimeType: 'application/pdf' }
    const { container } = render(<ArtifactCards sessionId={sessionId} artifacts={[video, file]} />)
    await waitFor(() => expect(container.querySelector('video')).toHaveAttribute('controls'))
    const actions = container.querySelector('figcaption')!
    expect(actions.textContent?.trim()).toBe('')
    expect(within(actions).getByRole('button', { name: 'Save frame' }).querySelector('svg')).toBeInTheDocument()
    expect(within(actions).getByRole('button', { name: 'Extend video' }).querySelector('svg')).toBeInTheDocument()
    const fileCard = screen.getByRole('article', { name: 'report.pdf' })
    expect(fileCard.textContent?.trim()).toBe('')
    fireEvent.click(within(fileCard).getByRole('button', { name: 'Open report.pdf' }))
    expect(context).toHaveBeenCalledWith({ action: 'open-artifact', sessionId, id: file.id })
    fireEvent.click(within(actions).getByRole('button', { name: 'Download preview.mp4' }))
    expect(context).toHaveBeenCalledWith({ action: 'download-artifact', sessionId, id: video.id })
    expect(await screen.findByText('File saved.')).toBeVisible()
  })

  it('does not strand an image in processing when the conversation snapshot rerenders', async () => {
    const view = render(<ArtifactCards sessionId="00000000-0000-4000-8000-000000000002" artifacts={[artifact]} />)
    // Conversation snapshots are recreated while switching sessions and while
    // background executions publish activity. The image request must survive
    // that rerender instead of being treated as an unmounted request.
    view.rerender(<ArtifactCards sessionId="00000000-0000-4000-8000-000000000002" artifacts={[{ ...artifact }]} />)
    await waitFor(() => expect(screen.getByRole('img', { name: 'athena.png' })).toBeVisible())
    expect(screen.queryByText('Processing image…')).toBeNull()
  })
})
