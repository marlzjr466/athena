import { createRequire } from 'node:module'

// Resolve the Electron-provided SQLite driver in the main process.
export const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite')
