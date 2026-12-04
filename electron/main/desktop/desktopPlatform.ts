import type { AccessibilityActionResult, AccessibilityInspection, AppIdentifier, DesktopActionResult, DesktopRect } from '../../../shared/desktopActions'
import type { BrowserApp } from './desktopContext'
import { ChatError } from '../ai/AIProvider'

/** Issued by native identity checks that run before any input is dispatched. */
export class StaleAccessibilityObservation extends ChatError {}

export interface NativePageRequest {
  action:'inspect'|'open-file-picker'|'video-results'|'media-controls'|'media-click'|'click'|'set-text'|'set-search-text'|'prepare-search'|'submit-search'|'scroll'|'background-bind'|'background-inspect'|'background-set-text'|'background-search-button'|'background-submit-search'|'background-results'|'background-suggestions'|'background-video'|'background-player'|'background-play'|'background-pause'|'background-volume'|'background-adjust-volume'
  label?:string
  text?:string
  token?:string
}
export interface NativePageResult extends AccessibilityActionResult {
  inputIssued?:boolean
  pageReference?:string
  pageURL?:string
  pageBounds?:DesktopRect
  windowToken?:string
  elements?:Array<AccessibilityInspection['elements'][number] & {searchFieldId?:string;searchValueStamp?:string;linkURL?:string}>
}

export interface DesktopPlatform {
  browserPage?(app:BrowserApp, request:NativePageRequest, signal:AbortSignal):Promise<NativePageResult>
  installedAction?(target:import('./installedApplications').InstalledApplication,operation:import('./installedApplications').InstalledOperation,label:string,signal:AbortSignal,text?:string):Promise<{ok:boolean;message:string;windowToken?:string;elements?:AccessibilityInspection['elements']}>
  openApplication(app: AppIdentifier, signal: AbortSignal): Promise<DesktopActionResult>
  focusApplication(app: AppIdentifier, signal: AbortSignal): Promise<DesktopActionResult>
  openURL(url: string, signal: AbortSignal): Promise<DesktopActionResult>
  showNotification(title: string, body: string, signal: AbortSignal): Promise<DesktopActionResult>
  openWorkspace?(path: string, app: 'vscode' | 'finder', signal: AbortSignal): Promise<DesktopActionResult>
  inspectAccessibility?(app: AppIdentifier, signal: AbortSignal): Promise<AccessibilityInspection>
  clickAccessibleElement?(app: AppIdentifier, label: string, signal: AbortSignal, token?: string): Promise<AccessibilityActionResult>
  setAccessibleText?(app: AppIdentifier, label: string, text: string, signal: AbortSignal, token?: string): Promise<AccessibilityActionResult>
  pressShortcut?(app: AppIdentifier, shortcut: string, signal: AbortSignal, token?: string): Promise<AccessibilityActionResult>
  manageWindow?(app:AppIdentifier, operation:import('../../../shared/desktopActions').WindowOperation, point:string, signal:AbortSignal):Promise<AccessibilityActionResult>
  scrollAccessible?(app: AppIdentifier, label: string, direction: 'up' | 'down', signal: AbortSignal, token?: string): Promise<AccessibilityActionResult>
  runningApplications?(signal: AbortSignal): Promise<Array<import('./installedApplications').RunningApplication & {active:boolean}>>
  forgetInstalledObservation?(key: string): void
  dispose(): void
}
