import type { AuthorizedApplicationsCommand, AuthorizedApplicationsView } from '../../../shared/automation'
import type { Settings } from '../../../shared/settings'
import { ChatError } from '../ai/AIProvider'
import type { InstalledApplication, InstalledApplications } from './installedApplications'

type Preferences = Settings['computerUse']

export function isInstalledAuthorized(preferences: Preferences, app: Pick<InstalledApplication,'key'|'legacyKey'>): boolean {
  const entry = preferences.authorizedApplications.find(item => item.key === app.key)
  return entry?.enabled ?? preferences.trustedInstalled.includes(app.legacyKey)
}

export class AuthorizedApplications {
  constructor(
    private readonly catalog: Pick<InstalledApplications, 'list' | 'verify'>,
    private readonly settings: () => Preferences,
    private readonly save: (preferences: Preferences) => void,
    private readonly mayDiscover: () => boolean,
    private readonly icon: (path: string) => Promise<string | undefined>,
  ) {}

  async run(command: AuthorizedApplicationsCommand): Promise<AuthorizedApplicationsView> {
    let installed: InstalledApplication[] = []
    let discoveryIssue: string | undefined
    const signal = AbortSignal.timeout(10_000)

    // Revoking a saved entry must work even when discovery or Accessibility is unavailable.
    if (command.action === 'enable' || command.action === 'remove') {
      const previous = this.settings()
      if (!previous.authorizedApplications.some(app => app.key === command.key)) throw new ChatError('This application is no longer in the authorized list.')
      const authorizedApplications = command.action === 'remove'
        ? previous.authorizedApplications.filter(app => app.key !== command.key)
        : previous.authorizedApplications.map(app => app.key === command.key ? { ...app, enabled: command.enabled } : app)
      this.save({ ...previous, authorizedApplications })
    }

    if (!this.mayDiscover()) discoveryIssue = 'Enable Application Detection in Privacy to check installed applications.'
    else {
      try { installed = await this.catalog.list(signal, command.action === 'list' || command.action === 'add') }
      catch { discoveryIssue = 'Could not check installed applications. Try refreshing the list.' }
      if (!this.mayDiscover()) { installed = []; discoveryIssue = 'Application Detection is unavailable.' }
    }

    if (command.action === 'add') {
      if (discoveryIssue) throw new ChatError(discoveryIssue)
      const selected = installed.find(app => app.key === command.key)
      if (!selected) throw new ChatError('The selected application is unavailable. Refresh the list and select it again.')
      const app = await this.catalog.verify(selected, signal)
      if (!this.mayDiscover()) throw new ChatError('Application Detection is unavailable.')
      const previous = this.settings()
      if (previous.authorizedApplications.some(saved => saved.key === app.key)) throw new ChatError('This application is already in the authorized list.')
      if (previous.authorizedApplications.length >= 100) throw new ChatError('Remove an application before adding another.')
      this.save({ ...previous, authorizedApplications: [...previous.authorizedApplications, { key: app.key, name: app.name, enabled: true }],
        trustedInstalled: previous.trustedInstalled.filter(key => key !== app.legacyKey) })
    } else if (command.action === 'list' && installed.length) {
      const previous = this.settings()
      const authorizedApplications = [...previous.authorizedApplications]
      const migrated = new Set<string>()
      for (const app of installed) {
        if (!previous.trustedInstalled.includes(app.legacyKey)) continue
        if (!authorizedApplications.some(saved => saved.key === app.key)) {
          if (authorizedApplications.length >= 100) continue
          authorizedApplications.push({ key: app.key, name: app.name, enabled: true })
        }
        migrated.add(app.legacyKey)
      }
      if (migrated.size) this.save({ ...previous, authorizedApplications, trustedInstalled: previous.trustedInstalled.filter(key => !migrated.has(key)) })
    }

    const catalog = new Map(installed.map(app => [app.key, app]))
    const preferences = this.settings()
    const saved = await Promise.all(preferences.authorizedApplications.map(async entry => {
      const app = catalog.get(entry.key)
      const icon = app ? await this.icon(app.path).catch(() => undefined) : undefined
      return { ...entry, available: discoveryIssue ? null : Boolean(app), icon }
    }))
    return { saved, installed: installed.filter(app => !saved.some(entry => entry.key === app.key)).map(({ key, name }) => ({ key, name })), discoveryIssue }
  }
}
