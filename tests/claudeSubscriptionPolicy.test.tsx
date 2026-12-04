import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyAIStatus } from '../shared/ai'

const api = vi.hoisted(() => ({
  getClaudeStatus: vi.fn(),
  testClaudeConnection: vi.fn(),
  activateClaudeAPI: vi.fn(),
  selectClaudeModel: vi.fn(),
  removeClaudeAPIKey: vi.fn(),
}))

vi.mock('../src/services/desktop', () => ({ desktop: api }))

import { ClaudeAPISettings } from '../src/features/settings/ClaudeAPISettings'

describe('Claude subscription eligibility notice', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.getClaudeStatus.mockResolvedValue({ ok: true, status: emptyAIStatus(), message: '' })
  })

  it('distinguishes direct CLI sign-in from Athena’s API-key connection', async () => {
    render(<ClaudeAPISettings />)

    expect(await screen.findByText(/sign in to Claude Code directly with an eligible subscription/i)).toBeInTheDocument()
    expect(screen.getByText(/Anthropic’s terms restrict routing Athena conversations through personal plan credentials/i)).toBeInTheDocument()
    expect(screen.getByLabelText('Anthropic API key')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /sign in with claude|claude subscription/i })).not.toBeInTheDocument()
  })
})
