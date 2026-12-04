import { _electron as electron, expect, test } from '@playwright/test'
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { IPC } from '../../shared/ipcChannels'
import type { PreviewFrame } from '../../shared/automationPreview'

test('signed renderer anchors captured pixels and cursor while dragging and navigating',async()=>{
  test.skip(process.platform!=='darwin' || !process.env.ATHENA_VOICE_TEST_BINARY,'Requires a signed desktop build')
  const profile=await realpath(await mkdtemp(join(tmpdir(),'athena-embedded-geometry-')))
  let app:Awaited<ReturnType<typeof electron.launch>>|undefined
  try{
    await writeFile(join(profile,'settings.json'),JSON.stringify({floatingEnabled:false,voiceEnabled:false,webAccess:{automaticStartup:false}}))
    app=await electron.launch({executablePath:resolve(process.env.ATHENA_VOICE_TEST_BINARY!),args:['--user-data-dir='+profile,'--mute-audio']})
    expect(await realpath(await app.evaluate(({app})=>app.getPath('userData')))).toBe(profile)
    await expect.poll(()=>app!.windows().some(w=>w.url().includes('surface=control'))).toBe(true)
    const page=app.windows().find(w=>w.url().includes('surface=control'))!
    await page.getByRole('button',{name:'Voice',exact:true}).waitFor()
    const frame:PreviewFrame={image:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aN1kAAAAASUVORK5CYII=',size:[640,400],bounds:{x:50,y:40,width:320,height:200},cursor:true,highlight:true,
      mark:{bounds:{x:114,y:80,width:64,height:40},phase:'verified',click:true,label:'Play',sequence:1}}
    const publish=(frame:PreviewFrame|null)=>app!.evaluate(({BrowserWindow},{channel,frame})=>{
      BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().includes('surface=control'))!.webContents.send(channel,frame)
    },{channel:IPC.previewFrame,frame})
    await publish(frame)
    const image=page.getByAltText('Live automation target window'),cursor=page.locator('.automation-preview-marks b')
    const rect=async()=>{const b=await image.boundingBox(),c=await cursor.boundingBox();if(!b || !c)throw Error('Missing preview');return {...b,right:b.x+b.width,cx:(c.x-b.x)/b.width,cy:(c.y-b.y)/b.height}}
    await expect(image).toBeVisible()
    const first=await rect(),grip=await page.locator('.preview-resize.corner').boundingBox()
    if(!grip)throw Error('Missing resize handle')
    const x=grip.x+grip.width/2,y=grip.y+grip.height/2
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x-64,y+40,{steps:8});await page.mouse.up()
    const larger=await rect()
    expect(larger.width).toBeGreaterThan(first.width+36)
    expect(larger.width/larger.height).toBeCloseTo(1.6,2)
    expect(larger.right).toBeCloseTo(first.right,1)
    expect(larger.y).toBeCloseTo(first.y,1)
    expect(larger.cx).toBeCloseTo(0.30,2);expect(larger.cy).toBeCloseTo(0.30,2)
    await page.getByRole('button',{name:'Voice',exact:true}).click()
    await expect(image).toBeVisible()
    await page.reload()
    await page.getByRole('button',{name:'Voice',exact:true}).waitFor()
    await publish(frame)
    expect((await rect()).width).toBeCloseTo(larger.width,0)
    await publish(null);await expect(image).toHaveCount(0)
  }finally{await app?.close();await rm(profile,{recursive:true,force:true})}
})
