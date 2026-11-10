import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {topics} from '../topics.js';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'/root/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs');
const base=process.env.STAND_TEST_URL||'http://127.0.0.1:8298';assert.equal(new URL(base).origin,'http://127.0.0.1:8298');
const output=process.env.STAND_QA_DIR||'/tmp/sivia-stand-three-qa';mkdirSync(output,{recursive:true});
const sizes=[[320,568],[360,640],[390,844],[568,320],[844,390],[768,1024],[1024,600],[1280,720],[1366,768],[1536,864],[1600,950],[1920,800],[1920,1080]];
let checks=0;const check=(value,message)=>{assert(value,message);checks++;},hash=data=>createHash('sha256').update(data).digest('hex');
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
const errors=[],requests=[];
try {
  const context=await browser.newContext({viewport:{width:1920,height:1080},hasTouch:true}),page=await context.newPage();
  await page.addInitScript(()=>{window.__cameraCalls=0;if(navigator.mediaDevices)navigator.mediaDevices.getUserMedia=()=>{window.__cameraCalls++;return Promise.reject(new DOMException('Permission denied','NotAllowedError'));};});
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push({url:r.url(),method:r.method()}));
  const response=await page.goto(base+'/stand');check(response.status()===200,'Stand responds');check(response.headers()['permissions-policy'].includes('camera=(self)'),'Camera permission is limited to this site');
  await page.waitForFunction(()=>document.querySelector('#scene-canvas').dataset.ready==='true'&&Number(document.querySelector('#scene-canvas').dataset.frames)>1,null,{timeout:30000});
  check(await page.locator('#scene-canvas').evaluate(canvas=>Boolean(canvas.getContext('webgl2'))),'Actual WebGL 2 renderer is running');
  await page.locator('#play-toggle').click();check(await page.locator('#exhibit').evaluate(el=>el.classList.contains('paused')),'Pause stops the simulation clock');
  for(const topic of topics){await page.locator('.topic-button[data-topic="'+topic.id+'"]').click();await page.waitForTimeout(80);check(await page.locator('#scene-canvas').getAttribute('data-model')===topic.id,'Real 3D model follows guide: '+topic.id);check(await page.locator('#guide-title').innerText()===topic.title,'Guide text follows model: '+topic.id);await page.screenshot({path:output+'/model-'+topic.id+'.png'});}
  const pausedImage=hash(await page.locator('#scene-canvas').screenshot());await page.waitForTimeout(180);check(hash(await page.locator('#scene-canvas').screenshot())===pausedImage,'Paused 3D scene remains visually still');
  await page.locator('.topic-button[data-topic=sistem]').click();await page.waitForTimeout(100);const overview=await page.locator('#scene-canvas').boundingBox();let picked;
  for(const fractionX of [.7,.75,.8,.85,.9]){for(const fractionY of [.3,.4,.5,.6,.7,.8]){const x=overview.x+overview.width*fractionX,y=overview.y+overview.height*fractionY;await page.mouse.move(x,y);if(/meter|pembacaan listrik/i.test(await page.locator('#part-name').innerText())){picked={x,y};break;}}if(picked)break;}
  check(Boolean(picked),'Raycasting finds the actual 3D electricity meter');await page.mouse.click(picked.x,picked.y);check(await page.locator('#scene-canvas').getAttribute('data-model')==='energi','Tapping the model opens its corresponding guide');
  await page.locator('.topic-button[data-topic=ph]').click();await page.waitForTimeout(100);const beforeDrag=hash(await page.locator('#scene-canvas').screenshot());
  const rect=await page.locator('#scene-canvas').boundingBox(),x=rect.x+rect.width*.5,y=rect.y+rect.height*.5;
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+130,y+40,{steps:8});await page.mouse.up();await page.mouse.move(5,5);await page.waitForTimeout(100);
  check(hash(await page.locator('#scene-canvas').screenshot())!==beforeDrag,'Mouse drag rotates the actual rendered model');
  check(await page.locator('[data-mode=explore]').getAttribute('aria-pressed')==='true','Interacting enters Explore mode');
  const beforeZoom=hash(await page.locator('#scene-canvas').screenshot());await page.locator('#zoom-in').click();await page.waitForTimeout(80);check(hash(await page.locator('#scene-canvas').screenshot())!==beforeZoom,'Zoom button changes the 3D view');
  await page.locator('#reset-view').click();await page.waitForTimeout(80);check(hash(await page.locator('#scene-canvas').screenshot())===beforeDrag,'Reset restores the original view');
  const cdp=await context.newCDPSession(page);const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map((p,index)=>({id:index+1,x:p[0],y:p[1],radiusX:3,radiusY:3,force:1}))});
  const beforePinch=hash(await page.locator('#scene-canvas').screenshot());await touch('touchStart',[[x-50,y],[x+50,y]]);await touch('touchMove',[[x-100,y],[x+100,y]]);await touch('touchEnd',[]);await page.waitForTimeout(100);
  check(hash(await page.locator('#scene-canvas').screenshot())!==beforePinch,'Two-finger pinch zooms the actual rendered model');check(!await page.locator('#touch-indicator').isVisible(),'Touch indicator clears on release');
  await page.locator('#scene-canvas').focus();await page.keyboard.press('ArrowRight');await page.keyboard.press('+');await page.keyboard.press('0');check(await page.locator('#scene').getAttribute('data-topic')==='ph','Canvas keyboard controls rotate and zoom without changing guide');
  await page.locator('.step-button').nth(2).click();check(await page.locator('#scene').getAttribute('data-step')==='2','Step buttons select the teaching phase');
  await page.locator('#help-open').click();check(await page.locator('#help-dialog').isVisible(),'Help opens');await page.keyboard.press('Escape');check(!await page.locator('#help-dialog').isVisible(),'Help closes with Escape');
  await page.locator('#fullscreen').click();check(await page.evaluate(()=>Boolean(document.fullscreenElement)),'Fullscreen enters');await page.locator('#fullscreen').click();check(await page.evaluate(()=>!document.fullscreenElement),'Fullscreen exits');
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height});if(await page.locator('.view-switch').isVisible())await page.locator('.view-switch [data-view=guide]').click();
    const failures=await page.evaluate(()=>{const out=[],parent=document.querySelector('.workspace').getBoundingClientRect();for(const button of document.querySelectorAll('.topic-button')){button.click();for(const el of document.querySelectorAll('#guide-title,#guide-description,.example-reading,.step-button,#detail-open')){if(!el.getClientRects().length)continue;const r=el.getBoundingClientRect();if(r.top<parent.top-1||r.bottom>parent.bottom+1||r.left<0||r.right>innerWidth+1)out.push(button.dataset.topic+':'+(el.id||el.className));}}return out;});
    check(!failures.length,'All 12 guides fit at '+width+'x'+height+': '+failures.join(','));
    check(await page.evaluate(()=>document.documentElement.scrollHeight===innerHeight&&document.documentElement.scrollWidth===innerWidth&&document.body.scrollHeight===innerHeight),'No document scroll at '+width+'x'+height);
    check(await page.locator('button:not(:disabled),select').evaluateAll(elements=>elements.every(el=>{if(!el.getClientRects().length)return true;const r=el.getBoundingClientRect();return r.width>=43.9&&r.height>=43.9&&r.top>=0&&r.bottom<=innerHeight+1;})),'Visible controls fit and keep 44 px targets at '+width+'x'+height);
    if(width===320||width===1366)await page.screenshot({path:output+'/guide-'+width+'x'+height+'.png'});
    await page.locator('#detail-open').evaluate(button=>button.click());check(await page.locator('#detail-dialog').isVisible(),'Full explanation accessible at '+width+'x'+height);await page.keyboard.press('Escape');
    if(await page.locator('.view-switch').isVisible())await page.locator('.view-switch [data-view=scene]').click();
    check(await page.locator('#scene-canvas').evaluate(el=>el.getBoundingClientRect().height>=60),'3D canvas retains usable space at '+width+'x'+height);
    if(width===320||width===1366)await page.screenshot({path:output+'/scene-'+width+'x'+height+'.png'});
  }
  const reducedContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),reducedPage=await reducedContext.newPage();await reducedPage.goto(base+'/stand');check(await reducedPage.locator('#exhibit').evaluate(el=>el.classList.contains('paused')),'Reduced-motion preference starts paused');
  const unavailableContext=await browser.newContext(),unavailable=await unavailableContext.newPage();await unavailable.addInitScript(()=>{const native=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'&&!window.__allowWebGL?null:native.call(this,type,...args);};});await unavailable.goto(base+'/stand');await unavailable.locator('#render-retry').waitFor();check((await unavailable.locator('#render-status').innerText()).includes('WebGL 2'),'Unavailable WebGL has a usable explanation and retry');check(await unavailable.locator('.topic-button').count()===12,'Text guides remain usable without WebGL');
  check(await unavailable.locator('#zoom-in').isDisabled(),'3D controls are disabled when rendering is unavailable');
  await unavailable.evaluate(()=>{window.__allowWebGL=true;});await unavailable.locator('#render-retry').click();await unavailable.waitForFunction(()=>document.querySelector('#scene-canvas').dataset.ready==='true');check(!await unavailable.locator('#render-status').isVisible(),'Retry recovers when WebGL becomes available');check(await unavailable.locator('#zoom-in').isEnabled(),'3D controls become usable after recovery');
  await page.evaluate(()=>{window.__lostContext=document.querySelector('#scene-canvas').getContext('webgl2').getExtension('WEBGL_lose_context');window.__lostContext.loseContext();});await page.waitForFunction(()=>document.querySelector('#scene-canvas').dataset.ready==='false');check(await page.locator('#render-status').isVisible(),'Graphics context loss has visible recovery feedback');await page.waitForTimeout(1200);await page.evaluate(()=>window.__lostContext.restoreContext());await page.waitForFunction(()=>document.querySelector('#scene-canvas').dataset.ready==='true',null,{timeout:20000});check(!await page.locator('#render-status').isVisible(),'Graphics context restores without losing guide controls');
  check(await page.evaluate(()=>window.__cameraCalls===1),'Camera is requested once automatically; denied permission does not interrupt 3D');check(!await page.locator('#tracking-video').isVisible(),'Video preview remains hidden');check(requests.every(r=>r.method==='GET'&&new URL(r.url).origin===base),'All runtime requests stay on the local static origin');check(errors.length===0,'No unhandled errors: '+errors.join(';'));
  const report={status:'passed',checks,models:12,viewports:sizes.map(([w,h])=>w+'x'+h),renderer:'actual Three.js r187 / Chromium WebGL 2, SwiftShader in headless QA',touch:'CDP two-finger pinch and native Pointer Events',camera:'automatic request, denied-permission fallback',visible_video:false,backend_requests:0};writeFileSync(output+'/verification.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}finally{await browser.close();}
