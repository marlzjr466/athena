export const appearanceModes = ['light', 'dark', 'starry'] as const
export type AppearanceMode = typeof appearanceModes[number]

export const defaultAppearance: AppearanceMode = 'dark'

// Match the renderer background before Electron paints its first frame.
export const appearanceBackgrounds: Record<AppearanceMode, string> = {
  light: '#ecf3f8',
  dark: '#080c13',
  starry: '#040404',
}

export function resolveAppearance(value: string | null | undefined): AppearanceMode {
  return appearanceModes.find((mode) => mode === value) ?? defaultAppearance
}
