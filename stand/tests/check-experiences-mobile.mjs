import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
const {chromium}=await import('/root/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs');
const base=process.env.STAND_TEST_URL||'http://127.0.0.1:8298',out=process.env.STAND_QA_DIR||'/tmp/sivia-experiences-mobile';mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']}),errors=[];let checks=0;
const check=(value,message)=>{assert(value,message);checks++;};
try{
  const page=await browser.newPage();page.on('pageerror',error=>errors.push(error.message));await page.addInitScript(()=>{navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('Denied','NotAllowedError'));Object.defineProperty(window,'speechSynthesis',{value:undefined});});await page.goto(base+'/stand');await page.waitForFunction(()=>document.querySelector('#scene-canvas').dataset.ready==='true');
  const scene=async()=>{if(await page.locator('.view-switch').isVisible())await page.locator('.view-switch [data-view=scene]').click();},guide=async()=>{if(await page.locator('.view-switch').isVisible())await page.locator('.view-switch [data-view=guide]').click();},feature=async id=>{await scene();await page.locator('#interaction-open').click();await page.locator('#'+id).click();};
  async function fits(label){
    const bad=await page.evaluate(()=>{const out=[],work=document.querySelector('.workspace').getBoundingClientRect();for(const el of document.querySelectorAll('#experience-title,#experience-label,#experience-status,#experience-text,#experience-actions button,#experience-stop')){if(!el.getClientRects().length)continue;const r=el.getBoundingClientRect();if(r.top<work.top-1||r.bottom>work.bottom+1||r.left<0||r.right>innerWidth)out.push(el.id||el.textContent);if(el.tagName==='BUTTON'&&(r.width<43.9||r.height<43.9))out.push('small '+el.textContent);}if(document.documentElement.scrollWidth>innerWidth||document.body.scrollHeight>innerHeight)out.push('document overflow');return out;});check(!bad.length,label+': '+bad.join(', '));
  }
  const sizes=[[320,568],[390,844],[568,320],[844,390],[1366,768],[1920,1080]];
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height});await feature('tour-start');await guide();
    for(let i=0;i<7;i++){await fits('Tour '+i+' at '+width+'x'+height);if(i<6)await page.locator('#next').click();}await page.screenshot({path:out+'/tour-'+width+'x'+height+'.png'});await page.locator('#experience-stop').click();
    await page.locator('.topic-button[data-topic=ph]').evaluate(el=>el.click());await feature('explode-toggle');await guide();await fits('Exploded parts at '+width+'x'+height);await page.locator('#experience-stop').click();
    await feature('part-open');await page.locator('[data-part-choice=tip]').click();await guide();await fits('Part focus at '+width+'x'+height);await page.locator('#experience-stop').click();
    for(const id of ['aerasi','kotor','sinyal']){await feature('scenario-open');await page.locator('[data-scenario-choice='+id+']').click();await guide();await fits('Scenario '+id+' at '+width+'x'+height);check(await page.locator('#experience-label').isVisible(),'Simulation label is visible at '+width+'x'+height);await page.locator('#experience-stop').click();}
  }
  check(errors.length===0,'No unhandled errors: '+errors.join(';'));const report={status:'passed',checks,viewports:sizes,scope:'all tour captions, parts, exploded view, all scenario actions, visible simulation labels, 44px controls, no document overflow',errors};writeFileSync(out+'/verification.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}finally{await browser.close();}
