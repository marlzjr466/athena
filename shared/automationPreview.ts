import type { DesktopRect } from './desktopActions'

export interface PreviewFrame {
  image: string
  size: [number, number]
  bounds?: DesktopRect
  mark?: { bounds: DesktopRect; phase: 'planned'|'executing'|'verified'|'failed'; click: boolean; label: string; sequence: number }
  cursor: boolean
  highlight: boolean
}
