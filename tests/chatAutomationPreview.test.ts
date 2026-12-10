import { expect, it, vi } from 'vitest'
import { ChatAutomationPreviews } from '../electron/main/ai/chatAutomationPreview'
import type { MacOSScreenCapture } from '../electron/main/screenCapture/macOSScreenCapture'
import type { WindowFrameSink } from '../electron/main/screenCapture/windowFrames'
import { defaultSettings } from '../shared/settings'
import { requestsChatComputer, type ChatPreviewUpdate } from '../shared/chatAutomation'

it('stops window capture when the selected browser tab or conversation changes', async () => {
  vi.useFakeTimers()
  let selected = 'a', tab = 'private'
  const streams: AbortSignal[] = [], updates: ChatPreviewUpdate[] = []
  const capture = {streamWindow:vi.fn(async (_source:unknown,_pid:number,_quality:string,signal:AbortSignal,sink:WindowFrameSink) => {
    streams.push(signal)
    sink.image({display:{id:'window:7:0',name:'Chrome',width:64,height:32},dataURL:'test-frame',width:64,height:32,capturedAt:Date.now()})
    await new Promise<void>(resolve => signal.addEventListener('abort',()=>resolve(),{once:true}))
  })}
  const manager = new ChatAutomationPreviews({capture:capture as unknown as MacOSScreenCapture,
    settings:()=>({...defaultSettings.computerUse,enabled:true,livePreview:true,previewAutoShow:true}),
    allowed:()=>true, selected:()=>selected, publish:event=>updates.push(event),
    browserSelection:async()=>({tab,url:'https://example.com/preview'})})
  try {
    manager.command('a','attach')
    const task = manager.create('a','first')
    task.bind({app:'chrome',pid:901,window:'w',tab:'approved',capture:'window:7:0',url:'https://example.com/'},()=>true)
    task.preview.run('first',()=>task.preview.target({pid:901,captureId:'window:7:0',application:'Google Chrome',background:true},'Inspect',()=>{}))
    await vi.advanceTimersByTimeAsync(900)
    expect(streams).toHaveLength(0)
    tab='approved'
    await vi.advanceTimersByTimeAsync(800)
    expect(streams).toHaveLength(1)
    expect(updates.some(event=>event.frame?.image==='test-frame')).toBe(true)
    selected='b'
    manager.command('b','attach')
    expect(streams[0].aborted).toBe(true)
    expect(updates.some(event=>event.conversationId==='b')).toBe(false)
    selected='a'
    manager.command('a','attach')
    await vi.advanceTimersByTimeAsync(10)
    expect(streams).toHaveLength(2)
    tab='private'
    await vi.advanceTimersByTimeAsync(800)
    expect(streams[1].aborted).toBe(true)
    expect(updates.at(-1)?.frame).toBeNull()
    manager.clear()
    expect(updates.at(-1)?.state).toBe('closed')
  } finally { manager.clear(); vi.useRealTimers() }
})

it('recognizes visual requests and keeps ordinary programming requests out of the preview', () => {
  expect(requestsChatComputer('In the existing Chrome window, search YouTube for relaxing music.',false)).toBe(true)
  expect(requestsChatComputer('Search YouTube in Chrome for relaxing music.',false)).toBe(true)
  expect(requestsChatComputer('Use the youtube_window browser control in this same Chrome tab.',false)).toBe(true)
  expect(requestsChatComputer('Build and test the form in the browser.',true)).toBe(true)
  expect(requestsChatComputer('Please write a test that clicks the browser button.',true)).toBe(false)
  expect(requestsChatComputer('Read the source and summarize the CSS.',true)).toBe(false)
})

it.each([
  'Register a new miniapp "Rewards Hub". Use desktop aautomation and live preview. I already run this project at http://localhost:5173.',
  'Register the release and use browser automation to show its progress.',
  'Use desktop automation to continue creating the mini-app, im already in the version. Check it in my chrome browser, i opened the app',
  'Use desktop automation to continue developing the mini-app from its current version. I already have it open in Chrome. Use that existing tab and show its live preview in this chat as you work.',
  'Please use browser automation to inspect my current tab.',
  'Use background desktop automation to inspect the currently open Calculator window with target_window.',
  'Use the existing Chrome tab.\n1. Check the current version.',
])('routes an explicit existing-browser request to chat computer use: %s', text => {
  expect(requestsChatComputer(text,true)).toBe(true)
  expect(requestsChatComputer(text,false)).toBe(true)
})

it('recognizes a project check in Chrome and leaves instructions about automation as text', () => {
  expect(requestsChatComputer('Test that workflow in Chrome.',true)).toBe(true)
  for (const text of ['How can I use desktop automation to test my app?', 'Do not use desktop automation to test my app.', 'Document the phrase "use desktop automation" in the README.', 'Document this example: "Register it. Use desktop automation and live preview."', 'Register the release. Do not use desktop automation.', 'Build first. Do not use background desktop automation.'])
    expect(requestsChatComputer(text,true)).toBe(false)
})

it.each([
  ['Inspect the attached screenshot of my browser window.', false],
  ['Check Keycloak accounts using the configuration and authorized backend APIs.', false],
  ['Test the Android application on the connected device with ADB.', false],
  ['Review the configuration for https://example.com.', false],
  ['Visually test the web application.', true],
  ['Check the rendered page on the running development server.', true],
  ['Inspect the Calculator window.', true],
  ['Click the next result.', true],
  ['Build the application without using the browser.', false],
])('routes the requested target for %s', (text,expected) => {
  expect(requestsChatComputer(String(text),true,true)).toBe(expected)
})

it.each([
  'Continue what you are working on first, then open Jira and review the ticket.',
  "Check what's currently displayed on my screen.",
  'Run the application and visually verify the changes.',
  'Open Chrome and test the functionality.',
])('recognizes a visual follow-up independently of the original coding request: %s', text => {
  expect(requestsChatComputer(text,false)).toBe(true)
})
