import {topics} from './topics.js';
import {setupBackgroundCamera} from './camera-tracking.js?v=hidden-1';
const $=id=>document.getElementById(id),root=$('exhibit'),canvas=$('scene-canvas'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const state={index:0,step:-1,elapsed:0,time:0,mode:'auto',paused:reduced.matches};
const duration=18000;let visual,loading=false,frame,previous=performance.now(),lastDraw=0;
function announce(text){$('announcement').textContent=text;}
for(const [index,topic] of topics.entries()) {
  if(index===0||topic.group!==topics[index-1].group){const heading=document.createElement('p');heading.className='topic-group';heading.textContent=topic.group;$('topic-list').append(heading);}
  const button=document.createElement('button');button.type='button';button.className='topic-button';button.dataset.topic=topic.id;
  const number=document.createElement('span');number.className='topic-number';number.textContent=String(index+1).padStart(2,'0');const name=document.createElement('span');name.textContent=topic.name;button.append(number,name);
  button.addEventListener('click',()=>selectTopic(index,true));$('topic-list').append(button);
  const option=document.createElement('option');option.value=String(index);option.textContent=String(index+1).padStart(2,'0')+' · '+topic.name;$('topic-select').append(option);
}
function selectTopic(index,manual=false) {
  state.index=(index+topics.length)%topics.length;state.elapsed=0;state.step=-1;const topic=topics[state.index];
  document.querySelectorAll('.topic-button').forEach(button=>button.setAttribute('aria-current',String(button.dataset.topic===topic.id)));
  $('topic-count').textContent=String(state.index+1).padStart(2,'0')+' / '+topics.length;$('topic-select').value=String(state.index);
  for(const [id,value] of Object.entries({'guide-title':topic.title,'guide-description':topic.description,'guide-detail':topic.detail,'reading-label':topic.label,'reading-value':topic.value,'reading-unit':topic.unit,'scene-category':topic.group,'scene-caption':topic.cue,'detail-title':topic.name,'detail-description':topic.description,'detail-text':topic.detail,'detail-cue':topic.cue}))$(id).textContent=value;
  $('scene').dataset.topic=topic.id;canvas.setAttribute('aria-label','Model 3D '+topic.name+'. Geser untuk memutar; pinch atau roda mouse untuk zoom.');
  $('lesson-steps').replaceChildren();topic.steps.forEach((text,index)=>{const button=document.createElement('button');button.type='button';button.className='step-button';const number=document.createElement('span');number.textContent=String(index+1).padStart(2,'0');const label=document.createElement('span');label.textContent=text;button.append(number,label);button.addEventListener('click',()=>{state.elapsed=index*duration/topic.steps.length;renderStep();});$('lesson-steps').append(button);});
  visual?.select(topic.id);renderStep();if(manual)announce('Panduan '+topic.name);
}
function renderStep(){const step=Math.min(topics[state.index].steps.length-1,Math.floor(state.elapsed/(duration/3)));if(step!==state.step){state.step=step;$('scene').dataset.step=String(step);[...$('lesson-steps').children].forEach((button,index)=>button.setAttribute('aria-pressed',String(index===step)));}$('timeline-progress').style.transform='scaleX('+Math.min(1,state.elapsed/duration)+')';}
function playback(){root.classList.toggle('paused',state.paused);$('play-toggle').setAttribute('aria-pressed',String(state.paused));$('play-toggle').textContent=state.paused?'Lanjutkan panduan ▷':'Jeda panduan Ⅱ';$('playback-caption').textContent=state.paused?'Animasi dijeda. Model tetap dapat diputar.':state.mode==='auto'?'Animasi dan panduan berjalan otomatis.':'Jelajah 3D: alat pilihan tetap ditampilkan.';}
function mode(value){state.mode=value;document.querySelectorAll('.mode-picker [data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===value)));playback();}
function pause(){state.paused=!state.paused;playback();}
function controls(enabled){for(const id of ['zoom-in','zoom-out','reset-view'])$(id).disabled=!enabled;}
async function start3D(){
  if(loading)return;loading=true;controls(false);$('render-retry').hidden=true;$('render-status').hidden=false;$('render-status').textContent='Menyiapkan model 3D sensor dan alat…';
  try {
    const {createScene}=await import('./scene-3d.js?v=three-hidden-1');visual?.dispose();visual=createScene(canvas,{onSelect:id=>{mode('explore');selectTopic(topics.findIndex(topic=>topic.id===id),true);},onInteract:()=>mode('explore'),onPart:text=>$('part-name').textContent=text,onStatus:(text,show)=>{$('render-status').textContent=text;$('render-status').hidden=!show;controls(!show);}});
    visual.select(topics[state.index].id);$('render-status').hidden=true;controls(true);
  } catch {canvas.dataset.ready='false';$('render-status').textContent='Model 3D belum dapat ditampilkan. Gunakan browser dengan WebGL 2 aktif, lalu coba lagi. Panduan tetap dapat dibaca.';$('render-retry').hidden=false;}
  finally{loading=false;}
}
function tick(now){
  const delta=Math.min(100,now-previous);previous=now;
  if(!document.hidden&&!document.querySelector('dialog[open]')) {
    if(!state.paused){state.elapsed+=delta;state.time+=delta/1000;if(state.elapsed>=duration){if(state.mode==='auto')selectTopic(state.index+1);else state.elapsed=0;}renderStep();}
    if(now-lastDraw>=32&&canvas.getClientRects().length){lastDraw=now;visual?.draw(state.time,state.step);}
  }
  frame=requestAnimationFrame(tick);
}
$('previous').addEventListener('click',()=>selectTopic(state.index-1,true));$('next').addEventListener('click',()=>selectTopic(state.index+1,true));$('play-toggle').addEventListener('click',pause);
$('topic-select').addEventListener('change',event=>selectTopic(Number(event.target.value),true));
document.querySelectorAll('.mode-picker [data-mode]').forEach(button=>button.addEventListener('click',()=>mode(button.dataset.mode)));
document.querySelectorAll('.view-switch [data-view]').forEach(button=>button.addEventListener('click',()=>{root.dataset.view=button.dataset.view;document.querySelectorAll('.view-switch [data-view]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));}));
$('zoom-in').addEventListener('click',()=>{mode('explore');visual?.zoom(.8);});$('zoom-out').addEventListener('click',()=>{mode('explore');visual?.zoom(1.25);});$('reset-view').addEventListener('click',()=>visual?.reset());$('render-retry').addEventListener('click',start3D);
$('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{announce('Layar penuh tidak tersedia. Gunakan menu layar penuh browser.');}});
document.addEventListener('fullscreenchange',()=>{$('fullscreen').textContent=document.fullscreenElement?'Keluar layar penuh ⛶':'Layar penuh ⛶';});
for(const button of document.querySelectorAll('[data-close]'))button.addEventListener('click',()=>$(button.dataset.close).close());
$('help-open').addEventListener('click',()=>$('help-dialog').showModal());$('detail-open').addEventListener('click',()=>$('detail-dialog').showModal());
document.addEventListener('keydown',event=>{if(event.altKey||event.ctrlKey||event.metaKey||event.target.closest('button,a,input,select,textarea,dialog,canvas'))return;if(event.key==='ArrowRight'){event.preventDefault();selectTopic(state.index+1,true);}if(event.key==='ArrowLeft'){event.preventDefault();selectTopic(state.index-1,true);}if(event.code==='Space'){event.preventDefault();pause();}});
const indicator=$('touch-indicator');
document.addEventListener('pointerdown',event=>{indicator.style.left=event.clientX+'px';indicator.style.top=event.clientY+'px';indicator.hidden=false;},{passive:true});
document.addEventListener('pointermove',event=>{if(!indicator.hidden){indicator.style.left=event.clientX+'px';indicator.style.top=event.clientY+'px';}},{passive:true});
for(const event of ['pointerup','pointercancel','visibilitychange'])document.addEventListener(event,()=>{indicator.hidden=true;},{passive:true});
window.addEventListener('pagehide',event=>{cancelAnimationFrame(frame);if(!event.persisted)visual?.dispose();});
window.addEventListener('pageshow',event=>{if(event.persisted){previous=performance.now();frame=requestAnimationFrame(tick);}});
selectTopic(0);playback();start3D();frame=requestAnimationFrame(tick);
setupBackgroundCamera({video:$('tracking-video'),onPoint:(x,y,activate)=>{if(document.elementFromPoint(x,y)===canvas)return visual?.point(x,y,activate);visual?.clearPointer();return null;},onClear:()=>visual?.clearPointer()});
