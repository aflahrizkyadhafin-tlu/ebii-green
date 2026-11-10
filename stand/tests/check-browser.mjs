import assert from 'node:assert/strict';
import { mkdirSync,writeFileSync } from 'node:fs';
import { topics } from '../topics.js';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'/root/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs');
const base=process.env.STAND_TEST_URL||'http://127.0.0.1:8298';
assert(new URL(base).hostname==='127.0.0.1' && new URL(base).port==='8298','Camera/model checks require the isolated local stand.');
const output=process.env.STAND_QA_DIR||'/tmp/sivia-stand-qa';mkdirSync(output,{recursive:true});
let checks=0;const check=(value,reason)=>{assert(value,reason);checks++;};
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});
const errors=[],requests=[];
try {
  const context=await browser.newContext({viewport:{width:1920,height:1080}}),page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));page.on('request',request=>requests.push({url:request.url(),method:request.method()}));
  const response=await page.goto(base+'/stand');check(response.status()===200,'Canonical no-slash stand route responds');
  await page.locator('.topic-button[aria-current=true]').waitFor();await page.waitForTimeout(1200);
  check((await page.title()).includes('Stand Interaktif EBII'),'Stand has its own title');
  check(await page.evaluate(()=>document.documentElement.scrollHeight===1080 && document.documentElement.scrollWidth===1920),'1920 by 1080 exhibition fills exactly one screen');
  check(!requests.some(request=>request.url.includes('vendor/')),'Animation mode does not load camera ML resources');
  for(const selector of ['.topic-button[aria-current=true]','.mode-picker button[aria-pressed=true]']) {
    const button=page.locator(selector);await button.hover();await page.waitForTimeout(220);
    const contrast=await button.evaluate(el=>{
      const style=getComputedStyle(el),luminance=color=>{const c=color.match(/[\d.]+/g).slice(0,3).map(Number).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;};
      const a=luminance(style.color),b=luminance(style.backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    });
    check(contrast>=4.5,'Selected control text remains readable while hovered: '+selector);
  }
  await page.mouse.move(0,0);
  await page.screenshot({path:output+'/stand-1920.png',fullPage:true});
  await page.getByRole('button',{name:'Jeda panduan',exact:false}).click();
  check(await page.locator('#exhibit').evaluate(el=>el.classList.contains('paused')),'Pause controls continuous animations');
  for(const topic of topics) {
    await page.locator('.topic-button[data-topic="'+topic.id+'"]').click();
    check((await page.locator('#guide-title').innerText())===topic.title,'Guide heading updates: '+topic.id);
    check((await page.locator('#scene').getAttribute('data-topic'))===topic.id && (await page.locator('#topic-art').innerHTML()).length>300,'Artwork updates: '+topic.id);
    check(await page.evaluate(()=>!document.querySelector('.sensor-group')||getComputedStyle(document.querySelector('.sensor-group')).opacity==='1'),'Paused guide remains fully visible: '+topic.id);
  }
  await page.locator('.topic-button[data-topic="ph"]').click();
  await page.locator('.step-button').nth(2).click();check(await page.locator('#scene').getAttribute('data-step')==='2','Lesson buttons control the animated stage');
  await page.getByRole('button',{name:'Panduan berikutnya',exact:true}).click();check(await page.locator('#scene').getAttribute('data-topic')==='do','Next guide works');
  await page.getByRole('button',{name:'Panduan sebelumnya',exact:true}).click();check(await page.locator('#scene').getAttribute('data-topic')==='ph','Previous guide works');
  await page.locator('body').click({position:{x:10,y:10}});await page.keyboard.press('ArrowRight');check(await page.locator('#scene').getAttribute('data-topic')==='do','Keyboard navigation works');
  await page.getByRole('button',{name:'Cara menggunakan',exact:false}).click();check(await page.locator('#help-dialog').isVisible(),'Usage guide opens');await page.keyboard.press('Escape');check(!await page.locator('#help-dialog').isVisible(),'Usage dialog closes with Escape');
  await page.getByRole('button',{name:'Layar penuh',exact:false}).click();check(await page.evaluate(()=>Boolean(document.fullscreenElement)),'Fullscreen enters on request');await page.getByRole('button',{name:'Keluar layar penuh',exact:false}).click();check(await page.evaluate(()=>!document.fullscreenElement),'Fullscreen exits');
  for(const [width,height] of [[320,844],[390,844],[768,1024],[1024,768],[1280,800],[1920,1080]]) {
    await page.setViewportSize({width,height});
    check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Responsive width has no horizontal overflow: '+width);
    const failures=await page.locator('button:not([disabled])').evaluateAll(elements=>elements.filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&(r.width<43.9||r.height<43.9);}).map(el=>el.id||el.textContent));
    check(!failures.length,'Controls retain a usable target size: '+width+' '+failures.join(','));
    if(width===390) await page.screenshot({path:output+'/stand-mobile.png',fullPage:true});
  }
  await page.setViewportSize({width:1920,height:1080});
  await page.locator('.topic-button[data-topic="ph"]').click();await page.screenshot({path:output+'/stand-ph-1920.png',fullPage:true});
  if(await page.locator('#exhibit').evaluate(el=>el.classList.contains('paused'))) await page.getByRole('button',{name:'Lanjutkan panduan',exact:false}).click();
  const autoplay=await browser.newContext({viewport:{width:1920,height:1080}}),autoPage=await autoplay.newPage();await autoPage.goto(base+'/stand');
  const autoCheck=autoPage.waitForFunction(()=>document.querySelector('#scene').dataset.topic==='suhu',null,{timeout:23000}).then(()=>true,error=>error);

  await page.getByRole('button',{name:'Gerakan kamera',exact:true}).click();await page.getByRole('button',{name:'Aktifkan kamera',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#camera-video').srcObject?.active && document.querySelector('#camera-toggle').textContent==='Matikan kamera');
  check(/Gerakkan|Gerakan/.test(await page.locator('#camera-status').innerText()),'Motion mode starts a real browser camera stream');
  await page.evaluate(()=>{window.__track=document.querySelector('#camera-video').srcObject.getVideoTracks()[0];});
  await page.getByRole('button',{name:'Animasi otomatis',exact:true}).click();check(await page.evaluate(()=>window.__track.readyState==='ended'),'Changing to animation stops camera tracks');
  await page.getByRole('button',{name:'Kenali alat',exact:true}).click();await page.getByRole('button',{name:'Aktifkan kamera',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('#teach-open').disabled,null,{timeout:45000});
  check((await page.locator('#camera-status').innerText()).includes('Belum ada cukup contoh'),'Untrained recognition explains required examples without guessing');
  await page.getByRole('button',{name:'Ajari kamera',exact:true}).click();
  await page.evaluate(async()=>{
    const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;const ctx=canvas.getContext('2d');
    window.__fixtureCanvas=canvas;window.__paintFixture=(type)=>{ctx.fillStyle='#e5e1cf';ctx.fillRect(0,0,640,480);if(type==='probe'){ctx.fillStyle='#1b5667';ctx.fillRect(290,140,60,42);ctx.fillStyle='#5c6361';ctx.fillRect(305,182,30,160);ctx.fillStyle='#f0c260';ctx.fillRect(307,321,26,25);}else{ctx.fillStyle='#111c19';ctx.fillRect(220,150,200,180);ctx.fillStyle='#acd8b7';ctx.fillRect(237,172,166,67);ctx.fillStyle='#111c19';ctx.font='35px Arial';ctx.fillText('220 V',250,218);ctx.fillStyle='#909186';ctx.fillRect(240,270,160,30);}};
    window.__paintFixture('probe');window.__fixtureStream=canvas.captureStream(10);const video=document.querySelector('#camera-video');video.srcObject=window.__fixtureStream;await video.play();
  });
  const train=async(id,type)=>{await page.locator('#teach-topic').selectOption(id);await page.evaluate(type=>window.__paintFixture(type),type);await page.waitForTimeout(200);for(let i=1;i<=3;i++){await page.getByRole('button',{name:'Simpan contoh',exact:true}).click();await page.waitForFunction(({id,count})=>JSON.parse(localStorage.getItem('sivia.stand.examples.mobilenet025.v1')||'{}')[id]?.length===count,{id,count:i});}};
  await train('ph','probe');await train('energi','meter');
  check((await page.locator('#teach-status').innerText()).includes('2 alat'),'Real local CNN embeddings are captured for two equipment classes');
  await page.getByRole('button',{name:'Tutup pengajaran kamera',exact:true}).click();
  await page.locator('.topic-button[data-topic="do"]').click();await page.evaluate(()=>window.__paintFixture('probe'));
  await page.waitForFunction(()=>document.querySelector('#scene').dataset.topic==='ph',null,{timeout:15000});
  check((await page.locator('#camera-status').innerText()).includes('Cocok dengan contoh'),'Camera recognition opens a guide after stable actual embedding matches');
  await page.getByRole('button',{name:'Ajari kamera',exact:true}).click();
  const tensorMemory=await page.evaluate(async()=>{const {imageVector}=await import('/stand/recognition.js');const before=tf.memory().numTensors;for(let i=0;i<12;i++)await imageVector(window.__fixtureCanvas);return {before,after:tf.memory().numTensors};});
  check(tensorMemory.after===tensorMemory.before,'Repeated image inference disposes temporary tensors');
  await page.locator('#teach-topic').selectOption('energi');await page.getByRole('button',{name:'Hapus contoh alat ini',exact:true}).click();
  check((await page.locator('#teach-count').innerText()).startsWith('0 contoh'),'Deleting one class removes only that class');
  check(await page.evaluate(()=>JSON.parse(localStorage.getItem('sivia.stand.examples.mobilenet025.v1')).ph.length===3),'Other learned classes are preserved');
  await page.keyboard.press('Escape');await page.waitForFunction(()=>document.querySelector('#camera-status').textContent.includes('cukup contoh'));check(true,'Removing a learned class returns recognition to its untrained state');await page.screenshot({path:output+'/stand-camera-1920.png',fullPage:true});
  await page.getByRole('button',{name:'Matikan kamera',exact:true}).click();check(await page.locator('#camera-video').evaluate(video=>video.srcObject===null),'Camera stop clears the preview stream');
  await page.evaluate(()=>window.__fixtureStream.getTracks().forEach(track=>track.stop()));
  await page.reload();check(await page.evaluate(()=>JSON.parse(localStorage.getItem('sivia.stand.examples.mobilenet025.v1')).ph.length===3),'Learned visual examples survive a reload locally');
  const reducedContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),reducedPage=await reducedContext.newPage();await reducedPage.goto(base+'/stand');
  check(await reducedPage.locator('#exhibit').evaluate(el=>el.classList.contains('paused')),'Reduced-motion preference starts the page paused');
  check(await reducedPage.locator('.water-ripples').evaluate(el=>getComputedStyle(el).animationName)==='none','Reduced-motion preference removes decorative animation');
  const deniedContext=await browser.newContext(),denied=await deniedContext.newPage();await denied.addInitScript(()=>{navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('Denied','NotAllowedError'));});await denied.goto(base+'/stand');await denied.getByRole('button',{name:'Gerakan kamera',exact:true}).click();await denied.getByRole('button',{name:'Aktifkan kamera',exact:true}).click();
  await denied.waitForFunction(()=>document.querySelector('#camera-status').textContent.includes('ditolak'));check(true,'Camera permission denial has a usable recovery message');
  const blockedContext=await browser.newContext(),blocked=await blockedContext.newPage();await blocked.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Blocked','SecurityError');}}));await blocked.goto(base+'/stand');check(await blocked.locator('.topic-button').count()===12,'Blocked storage does not break animation or manual selection');
  check((await autoCheck)===true,'Autoplay advances to the next guide without interaction');
  check(requests.every(request=>request.method==='GET' && new URL(request.url).origin===base),'Camera analysis and training make no uploads or third-party requests');
  check(errors.length===0,'Application and model load have no unhandled browser errors: '+errors.join(';'));
  const result={status:'passed',checks,viewports:[320,390,768,1024,1280,1920],camera:'Chromium synthetic device and canvas fixtures',model:'real local MobileNet embeddings',physical_sensor_accuracy:'not measured',backend_requests:0};
  writeFileSync(output+'/verification.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
} finally {await browser.close();}
