import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'/root/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs');
const base='http://127.0.0.1:8298',output=process.env.STAND_QA_DIR||'/tmp/sivia-stand-finger-qa';
const fixture=process.env.HAND_FIXTURE_PATH||'/tmp/sivia-hand-fixture.jpg';readFileSync(fixture);mkdirSync(output,{recursive:true});
const sizes=[[320,568],[360,640],[390,844],[568,320],[844,390],[768,1024],[1024,600],[1280,720],[1366,768],[1536,864],[1600,950],[1920,800],[1920,1080]];
let checks=0;const check=(value,message)=>{assert(value,message);checks++;};
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});
const errors=[];
try {
  const context=await browser.newContext({viewport:{width:1920,height:1080}}),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/stand');await page.locator('#play-toggle').click();
  for(const [width,height] of sizes) {
    await page.setViewportSize({width,height});
    if(await page.locator('.view-switch').isVisible())await page.locator('.view-switch [data-view=guide]').click();
    const failures=await page.evaluate(()=>{
      const failures=[],parent=document.querySelector('.workspace').getBoundingClientRect();
      for(const button of document.querySelectorAll('.topic-button')) {
        button.click();
        for(const el of document.querySelectorAll('#guide-title,#guide-description,.example-reading,.step-button,#detail-open')) {
          if(!el.getClientRects().length)continue;const r=el.getBoundingClientRect();
          if(r.bottom>parent.bottom+1||r.top<parent.top-1||r.right>innerWidth+1||r.left<0)failures.push(button.dataset.topic+':'+(el.id||el.className));
        }
      }
      return failures;
    });
    check(!failures.length,'All 12 guides remain inside the workspace at '+width+'x'+height+': '+failures.join(','));
    check(await page.evaluate(()=>document.documentElement.scrollHeight===innerHeight && document.documentElement.scrollWidth===innerWidth && document.body.scrollHeight===innerHeight),'No document scroll at '+width+'x'+height);
    check(await page.locator('button:not(:disabled),select').evaluateAll(elements=>elements.every(el=>{if(!el.getClientRects().length)return true;const r=el.getBoundingClientRect();return r.width>=43.9&&r.height>=43.9&&r.bottom<=innerHeight+1&&r.top>=0;})),'Visible controls fit and keep 44 px targets at '+width+'x'+height);
    if(width===320||width===1366||width===1920&&height===1080)await page.screenshot({path:output+'/guide-'+width+'x'+height+'.png'});
    await page.locator('#detail-open').evaluate(button=>button.click());check(await page.locator('#detail-dialog').isVisible(),'Full explanation accessible at '+width+'x'+height);await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'Gerakan kamera',exact:true}).click();
    check(await page.locator('#camera-toggle').evaluate(el=>{const r=el.getBoundingClientRect(),workspace=document.querySelector('.workspace').getBoundingClientRect();return r.top>=workspace.top&&r.bottom<=workspace.bottom+1;}),'Camera controls fit at '+width+'x'+height);
    check(await page.locator('#camera-preview').evaluate(el=>el.getBoundingClientRect().height>=60),'Camera preview keeps usable space at '+width+'x'+height);
    await page.getByRole('button',{name:'Animasi otomatis',exact:true}).click();
  }
  await page.setViewportSize({width:1366,height:768});
  await page.route('**/hand-fixture.jpg',route=>route.fulfill({path:fixture,contentType:'image/jpeg'}));
  const detected=await page.evaluate(()=>new Promise(async(resolve,reject)=>{
    const image=new Image();image.src='/hand-fixture.jpg';await image.decode();const worker=new Worker('/stand/hand-worker.js',{type:'module'});
    const timeout=setTimeout(()=>{worker.terminate();reject(new Error('Hand model timed out'));},20000);
    worker.onmessage=async({data})=>{if(data.type==='ready'){const bitmap=await createImageBitmap(image);worker.postMessage({type:'frame',image:bitmap,timestamp:performance.now()},[bitmap]);}else{clearTimeout(timeout);worker.terminate();resolve(data);}};
    worker.onerror=event=>{clearTimeout(timeout);worker.terminate();reject(new Error(event.message));};worker.postMessage({type:'init'});
  }));
  check(detected.type==='result'&&detected.landmarks?.length===21,'Actual local MediaPipe model detects 21 landmarks in the official hand photograph');
  if(await page.locator('#exhibit').evaluate(el=>el.classList.contains('paused')))await page.locator('#play-toggle').click();
  await page.getByRole('button',{name:'Gerakan kamera',exact:true}).click();await page.locator('#camera-toggle').click();
  await page.waitForFunction(()=>document.querySelector('#hand-status').textContent.includes('belum terlihat'),null,{timeout:20000});
  check(true,'A camera without a visible hand keeps the pointer hidden');
  await page.evaluate(async()=>{
    const image=new Image();image.src='/hand-fixture.jpg';await image.decode();const canvas=document.createElement('canvas');canvas.width=720;canvas.height=720;
    const draw=()=>{const c=canvas.getContext('2d');c.fillStyle='white';c.fillRect(0,0,720,720);c.drawImage(image,0,170);};draw();
    window.__fixtureStream=canvas.captureStream(15);window.__fixtureTimer=setInterval(draw,70);const video=document.querySelector('#camera-video');video.srcObject=window.__fixtureStream;await video.play();
  });
  await page.waitForFunction(()=>document.querySelector('#finger-effects').dataset.tracking==='true',null,{timeout:15000});
  check(await page.locator('#finger-marker').isVisible(),'Actual camera-frame inference draws a marker on the index fingertip');
  check(await page.locator('#finger-effects').evaluate(el=>{const data=el.getContext('2d').getImageData(0,0,el.width,el.height).data;return data.some((value,index)=>index%4===3&&value>0); }),'Actual hand detection paints the screen overlay');
  await page.screenshot({path:output+'/actual-hand-effects.png'});
  await page.getByRole('button',{name:'Animasi otomatis',exact:true}).click();
  check(await page.locator('#finger-effects').getAttribute('data-tracking')==='false','Leaving camera mode removes fingertip effects');
  await page.evaluate(()=>{clearInterval(window.__fixtureTimer);window.__fixtureStream.getTracks().forEach(track=>track.stop());});

  const mockContext=await browser.newContext({viewport:{width:1366,height:768}}),mock=await mockContext.newPage();mock.on('pageerror',e=>errors.push(e.message));
  await mock.addInitScript(()=>{window.__terminatedWorkers=0;const NativeWorker=Worker;window.Worker=class extends NativeWorker{terminate(){window.__terminatedWorkers++;super.terminate();}};});
  await mock.goto(base+'/stand');
  const tip=await mock.locator('#next').evaluate(el=>{const r=el.getBoundingClientRect();return {x:1-(.15+.7*((r.x+r.width/2)-4)/(innerWidth-8)),y:.15+.7*((r.y+r.height/2)-4)/(innerHeight-8)};});
  const hand=Array.from({length:21},()=>({x:tip.x,y:tip.y-.14}));hand[0]={x:tip.x,y:tip.y-.25};hand[6]={x:tip.x,y:tip.y-.075};hand[8]=tip;
  await mock.route('**/hand-worker.js?*',route=>route.fulfill({contentType:'application/javascript',body:'let frames=0;self.onmessage=({data})=>{if(data.type==="init")postMessage({type:"ready"});else{data.image.close();postMessage({type:"result",landmarks:++frames<=45?'+JSON.stringify(hand)+':null});}};'}));
  await mock.getByRole('button',{name:'Gerakan kamera',exact:true}).click();await mock.locator('#camera-toggle').click();
  await mock.waitForFunction(()=>document.querySelector('#scene').dataset.topic==='suhu',null,{timeout:10000});check(true,'Stable fingertip dwell selects the actual Next button');
  await mock.waitForTimeout(1700);check(await mock.locator('#scene').getAttribute('data-topic')==='suhu','Holding a button does not trigger repeated navigation');
  await mock.waitForFunction(()=>document.querySelector('#finger-effects').dataset.tracking==='false',null,{timeout:10000});check(await mock.locator('.finger-hover').count()===0,'Losing the hand clears selection and effects');
  await mock.getByRole('button',{name:'Animasi otomatis',exact:true}).click();check(await mock.evaluate(()=>window.__terminatedWorkers===1),'Camera exit terminates the inference worker');
  const pendingContext=await browser.newContext({viewport:{width:1366,height:768}}),pending=await pendingContext.newPage();pending.on('pageerror',e=>errors.push(e.message));
  await pending.addInitScript(()=>{window.__terminatedWorkers=0;const NativeWorker=Worker;window.Worker=class extends NativeWorker{terminate(){window.__terminatedWorkers++;super.terminate();}};});
  await pending.route('**/hand-worker.js?*',route=>route.fulfill({contentType:'application/javascript',body:'self.onmessage=()=>{};'}));
  await pending.goto(base+'/stand');await pending.getByRole('button',{name:'Gerakan kamera',exact:true}).click();await pending.locator('#camera-toggle').click();
  await pending.waitForFunction(()=>document.querySelector('#hand-status').textContent.includes('Menyiapkan'));
  await pending.getByRole('button',{name:'Animasi otomatis',exact:true}).click();check(await pending.evaluate(()=>window.__terminatedWorkers===1),'Switching away while the hand model loads cancels its worker');
  await pending.clock.install();await pending.getByRole('button',{name:'Gerakan kamera',exact:true}).click();await pending.locator('#camera-toggle').click();
  await pending.waitForFunction(()=>document.querySelector('#hand-status').textContent.includes('Menyiapkan'));await pending.clock.fastForward(46000);
  await pending.waitForFunction(()=>document.querySelector('#hand-status').textContent.includes('gagal dimuat'));
  check(await pending.evaluate(()=>window.__terminatedWorkers===2),'A stalled hand model times out and releases its worker');
  await pending.locator('#camera-toggle').click();check(await pending.locator('#camera-video').evaluate(video=>video.srcObject===null),'Camera remains stoppable after hand model loading fails');
  check(errors.length===0,'No unhandled application errors: '+errors.join(';'));
  const report={status:'passed',checks,viewports:sizes.map(([w,h])=>w+'x'+h),real_model:'local MediaPipe Tasks Vision 1.2.2, 21 landmarks, official hand photograph',pointer_interaction:'controlled landmark worker fixture for dwell and hand loss',physical_camera_accuracy:'not measured'};
  writeFileSync(output+'/finger-verification.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
} finally {await browser.close();}
