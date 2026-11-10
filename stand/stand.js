import {topics} from './topics.js';
import {setupBackgroundCamera} from './camera-tracking.js?v=interactive-1';
import {scenarios,scenarioProgress,tourStops,kioskPhase} from './experiences.js?v=interactive-1';
import {setupPresentationVideo} from './presentation-video.js?v=video-full-1';
const $=id=>document.getElementById(id),root=$('exhibit'),canvas=$('scene-canvas'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const state={index:0,step:-1,elapsed:0,time:0,mode:'auto',paused:reduced.matches};
const duration=18000;let visual,loading=false,frame,previous=performance.now(),lastDraw=0,syncVideo;
let experience=null,tour=null,scenario=null,exploded=false,hotspots=false,kiosk=true,lastActivity=performance.now(),speechToken=0,speaking=false,speechWaiting=0;
const speech=window.speechSynthesis;
const singlePanel=matchMedia('(max-width:900px)');
function announce(text){$('announcement').textContent=text;}
for(const [index,topic] of topics.entries()) {
  if(index===0||topic.group!==topics[index-1].group){const heading=document.createElement('p');heading.className='topic-group';heading.textContent=topic.group;$('topic-list').append(heading);}
  const button=document.createElement('button');button.type='button';button.className='topic-button';button.dataset.topic=topic.id;
  const number=document.createElement('span');number.className='topic-number';number.textContent=String(index+1).padStart(2,'0');const name=document.createElement('span');name.textContent=topic.name;button.append(number,name);
  button.addEventListener('click',()=>selectTopic(index,true));$('topic-list').append(button);
}
function selectTopic(index,manual=false,keepExperience=false) {
  if(!keepExperience)stopExperience();
  state.index=(index+topics.length)%topics.length;state.elapsed=0;state.step=-1;const topic=topics[state.index];
  document.querySelectorAll('.topic-button').forEach(button=>button.setAttribute('aria-current',String(button.dataset.topic===topic.id)));
  $('topic-count').textContent=String(state.index+1).padStart(2,'0')+' / '+topics.length;$('topic-picker-value').textContent=topic.name;$('topic-picker').setAttribute('aria-label','Pilih panduan: '+topic.name);
  for(const [id,value] of Object.entries({'guide-title':topic.title,'guide-description':topic.description,'guide-detail':topic.detail,'reading-label':topic.label,'reading-value':topic.value,'reading-unit':topic.unit,'scene-category':topic.group,'scene-caption':topic.cue,'detail-title':topic.name,'detail-description':topic.description,'detail-text':topic.detail,'detail-cue':topic.cue}))$(id).textContent=value;
  $('scene').dataset.topic=topic.id;canvas.setAttribute('aria-label','Model 3D '+topic.name+'. Geser untuk memutar; pinch atau roda mouse untuk zoom.');
  $('lesson-steps').replaceChildren();topic.steps.forEach((text,index)=>{const button=document.createElement('button');button.type='button';button.className='step-button';const number=document.createElement('span');number.textContent=String(index+1).padStart(2,'0');const label=document.createElement('span');label.textContent=text;button.append(number,label);button.addEventListener('click',()=>{state.elapsed=index*duration/topic.steps.length;renderStep();});$('lesson-steps').append(button);});
  visual?.select(topic.id);renderStep();if($('topic-dialog').open)$('topic-dialog').close();if(manual)announce('Panduan '+topic.name);
}
function renderStep(){const step=Math.min(topics[state.index].steps.length-1,Math.floor(state.elapsed/(duration/3)));if(step!==state.step){state.step=step;$('scene').dataset.step=String(step);[...$('lesson-steps').children].forEach((button,index)=>button.setAttribute('aria-pressed',String(index===step)));}$('timeline-progress').style.transform='scaleX('+Math.min(1,state.elapsed/duration)+')';}
function playback(){root.classList.toggle('paused',state.paused);$('play-toggle').setAttribute('aria-pressed',String(state.paused));$('play-toggle').textContent=state.paused?'Lanjutkan tampilan ▷':'Jeda tampilan Ⅱ';$('playback-caption').textContent=state.paused?'Animasi dan video dijeda. Model tetap dapat diputar.':tour?'Tur berpemandu · Panah untuk lewati, Jeda untuk berhenti sementara.':experience?'Jelajahi interaksi atau kembali ke panduan.':state.mode==='auto'?'Animasi dan panduan berjalan otomatis.':'Jelajah 3D: alat pilihan tetap ditampilkan.';syncVideo?.();}
function mode(value){state.mode=value;document.querySelectorAll('.mode-picker [data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===value)));playback();}
function pause(){state.paused=!state.paused;if(tour){if(state.paused){cancelSpeech();$('experience-status').textContent='Tur dan narasi dijeda.';}else narrate();}activity();playback();}
function controls(enabled){for(const id of ['zoom-in','zoom-out','reset-view','part-open','explode-toggle','scenario-open'])$(id).disabled=!enabled;}
async function start3D(){
  if(loading)return;loading=true;controls(false);$('render-retry').hidden=true;$('render-status').hidden=false;$('render-status').textContent='Menyiapkan model 3D sensor dan alat…';
  try {
    await document.fonts.ready;
    const {createScene}=await import('./scene-3d.js?v=video-1');visual?.dispose();visual=createScene(canvas,{onSelect:id=>{mode('explore');selectTopic(topics.findIndex(topic=>topic.id===id),true);},onInteract:()=>mode('explore'),onPart:text=>{if($('part-name').textContent!==text)$('part-name').textContent=text;},onHotspots:renderHotspots,onPartSelect:showPart,onStatus:(text,show)=>{$('render-status').textContent=text;$('render-status').hidden=!show;controls(!show);}});
    visual.select(topics[state.index].id);$('render-status').hidden=true;controls(true);
  } catch {canvas.dataset.ready='false';$('render-status').textContent='Model 3D belum dapat ditampilkan. Gunakan browser dengan WebGL 2 aktif, lalu coba lagi. Panduan tetap dapat dibaca.';$('render-retry').hidden=false;}
  finally{loading=false;}
}
function tick(now){
  const delta=Math.min(100,now-previous);previous=now;
  const videoView=singlePanel.matches&&root.dataset.view==='video';
  if(state.paused||tour||videoView||document.hidden)lastActivity=now;
  const phase=kioskPhase(now,lastActivity,kiosk,state.paused||Boolean(tour)||videoView||document.hidden);
  if(phase==='warning'&&!$('idle-dialog').open){$('idle-dialog').showModal();$('idle-continue').focus();}
  if(phase==='reset')resetExhibit();
  if($('idle-dialog').open)$('idle-seconds').textContent=String(Math.max(0,Math.ceil((80000-(now-lastActivity))/1000)));
  if(!document.hidden&&!videoView&&!document.querySelector('dialog[open]')) {
    if(!state.paused){
      state.time+=delta/1000;
      if(tour){tour.elapsed+=delta;if(speechWaiting&&now-speechWaiting>4000){cancelSpeech();$('experience-status').textContent='Suara belum mulai. Pilih Suara untuk mencoba lagi; teks tetap tersedia.';}if(tour.elapsed>tourStops[tour.index].duration+15000)cancelSpeech();if(tour.elapsed>=tourStops[tour.index].duration&&!speaking&&!speechWaiting)advanceTour(1);if(tour)$('timeline-progress').style.transform='scaleX('+Math.min(1,tour.elapsed/tourStops[tour.index].duration)+')';}
      else if(!experience){state.elapsed+=delta;if(state.elapsed>=duration){if(state.mode==='auto')selectTopic(state.index+1);else state.elapsed=0;}renderStep();}
    }
    if(scenario){const progress=scenarioProgress(scenario,state.time);visual?.setExperience({scenario:scenario.id,progress});$('experience-content').dataset.progress=String(progress);if(progress===1&&!scenario.complete){scenario.complete=true;renderScenario();}}
    if(now-lastDraw>=32&&canvas.getClientRects().length){lastDraw=now;visual?.draw(state.time,state.step);}
  }
  frame=requestAnimationFrame(tick);
}
$('previous').addEventListener('click',()=>tour?advanceTour(-1):selectTopic(state.index-1,true));$('next').addEventListener('click',()=>tour?advanceTour(1):selectTopic(state.index+1,true));$('play-toggle').addEventListener('click',pause);
const topicHome=$('topic-list').parentElement;
$('topic-picker').addEventListener('click',()=>{$('topic-picker-list').append($('topic-list'));$('topic-dialog').showModal();$('topic-picker').setAttribute('aria-expanded','true');$('topic-list').querySelector('[aria-current=true]').focus();});
$('topic-dialog').addEventListener('close',()=>{topicHome.append($('topic-list'));$('topic-picker').setAttribute('aria-expanded','false');});
document.querySelectorAll('.mode-picker [data-mode]').forEach(button=>button.addEventListener('click',()=>{stopExperience();mode(button.dataset.mode);}));
function view(value){root.dataset.view=value;document.querySelectorAll('.view-switch [data-view]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.view===value)));}
document.querySelectorAll('.view-switch [data-view]').forEach(button=>button.addEventListener('click',()=>view(button.dataset.view)));
singlePanel.addEventListener('change',()=>{if(!singlePanel.matches&&root.dataset.view==='video')view('scene');});
$('zoom-in').addEventListener('click',()=>{mode('explore');visual?.zoom(.8);});$('zoom-out').addEventListener('click',()=>{mode('explore');visual?.zoom(1.25);});$('reset-view').addEventListener('click',()=>visual?.reset());$('render-retry').addEventListener('click',start3D);
$('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{announce('Layar penuh tidak tersedia. Gunakan menu layar penuh browser.');}});
document.addEventListener('fullscreenchange',()=>{$('fullscreen').textContent=document.fullscreenElement?'Keluar layar penuh ⛶':'Layar penuh ⛶';});
for(const button of document.querySelectorAll('[data-close]'))button.addEventListener('click',()=>$(button.dataset.close).close());
$('help-open').addEventListener('click',()=>{$('help-dialog').showModal();$('help-content').scrollTop=0;});$('detail-open').addEventListener('click',()=>{$('detail-dialog').showModal();$('detail-content').scrollTop=0;});
function scrollControls(content){for(const button of document.querySelectorAll('[data-scroll="'+content.id+'"]'))button.disabled=Number(button.dataset.direction)<0?content.scrollTop<2:content.scrollTop+content.clientHeight>=content.scrollHeight-2;}
const dialogResize=new ResizeObserver(entries=>entries.forEach(({target})=>scrollControls(target)));
for(const content of document.querySelectorAll('.dialog-content')){dialogResize.observe(content);content.addEventListener('scroll',()=>scrollControls(content),{passive:true});}
for(const button of document.querySelectorAll('[data-scroll]'))button.addEventListener('click',()=>{const content=$(button.dataset.scroll);content.scrollBy({top:Number(button.dataset.direction)*content.clientHeight*.75,behavior:reduced.matches?'auto':'smooth'});});
document.addEventListener('keydown',event=>{if(event.altKey||event.ctrlKey||event.metaKey||event.target.closest('button,a,input,select,textarea,dialog,canvas'))return;if(event.key==='ArrowRight'){event.preventDefault();if(tour)advanceTour(1);else selectTopic(state.index+1,true);}if(event.key==='ArrowLeft'){event.preventDefault();if(tour)advanceTour(-1);else selectTopic(state.index-1,true);}if(event.code==='Space'){event.preventDefault();pause();}});
const indicator=$('touch-indicator');
document.addEventListener('pointerdown',event=>{indicator.style.left=event.clientX+'px';indicator.style.top=event.clientY+'px';indicator.hidden=false;},{passive:true});
document.addEventListener('pointermove',event=>{if(!indicator.hidden){indicator.style.left=event.clientX+'px';indicator.style.top=event.clientY+'px';}},{passive:true});
for(const event of ['pointerup','pointercancel','visibilitychange'])document.addEventListener(event,()=>{indicator.hidden=true;},{passive:true});
window.addEventListener('pagehide',event=>{cancelSpeech();cancelAnimationFrame(frame);if(!event.persisted)visual?.dispose();});
window.addEventListener('pageshow',event=>{if(event.persisted){previous=performance.now();frame=requestAnimationFrame(tick);}});
function activity(event){
  const target=event?.target??(Number.isFinite(event?.x)?document.elementFromPoint(event.x,event.y):null);
  if($('idle-dialog').open&&target?.closest('#idle-dialog'))return;
  lastActivity=performance.now();if($('idle-dialog').open)$('idle-dialog').close();
}
for(const name of ['pointerdown','pointermove','keydown','wheel'])document.addEventListener(name,activity,{passive:true});
document.addEventListener('visibilitychange',()=>{activity();if(document.hidden&&tour){state.paused=true;cancelSpeech();playback();}});
$('idle-dialog').addEventListener('cancel',()=>activity());$('idle-dialog').addEventListener('close',()=>{if(!$('idle-dialog').open)lastActivity=performance.now();});$('idle-continue').addEventListener('click',()=>activity());$('idle-reset').addEventListener('click',resetExhibit);
function resetExhibit(){for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();stopExperience();state.time=0;state.paused=reduced.matches;selectTopic(0);mode('auto');view('scene');activity();announce('Pratinjau kolam awal. Siap untuk pengunjung berikutnya.');}
function cancelSpeech(){speechToken++;speech?.cancel();speaking=false;speechWaiting=0;}
function stopExperience(){
  cancelSpeech();tour=null;scenario=null;experience=null;exploded=false;hotspots=false;
  visual?.setExperience({});visual?.setExploded(false);visual?.setHotspots(false);visual?.clearPart();$('hotspots').replaceChildren();
  $('guide-content').hidden=false;$('experience-content').hidden=true;$('experience-content').removeAttribute('data-scenario');$('experience-content').removeAttribute('data-tour');$('experience-content').removeAttribute('data-progress');
  $('explode-toggle').setAttribute('aria-pressed','false');$('explode-toggle').replaceChildren(document.createTextNode('Uraikan komponen'));playback();
}
function showExperience(label,title,text,status=''){
  $('guide-content').hidden=true;$('experience-content').hidden=false;$('experience-label').textContent=label;$('experience-title').textContent=title;$('experience-text').textContent=text;$('experience-text').scrollTop=0;$('experience-status').textContent=status;$('experience-actions').replaceChildren();playback();
}
function action(label,handler,id){const button=document.createElement('button');button.type='button';button.textContent=label;if(id)button.id=id;button.addEventListener('click',handler);$('experience-actions').append(button);return button;}
function readingControls(){action('↑',()=>$('experience-text').scrollBy({top:-90,behavior:reduced.matches?'auto':'smooth'})).setAttribute('aria-label','Baca teks sebelumnya');action('↓',()=>$('experience-text').scrollBy({top:90,behavior:reduced.matches?'auto':'smooth'})).setAttribute('aria-label','Baca teks berikutnya');}
function showPart(part){
  cancelSpeech();tour=null;scenario=null;visual?.setExperience({});experience='part';hotspots=true;visual?.setHotspots(true);mode('explore');
  showExperience('Bagian alat · Model ilustrasi',part.label,part.description,'Bagian terpilih ditandai bingkai emas.');
  action('Semua bagian',()=>{visual?.clearPart();openParts();});action(exploded?'Susun kembali':'Uraikan',toggleExplosion,'part-explode');readingControls();announce(part.label+'. '+part.description);
}
function renderHotspots(points){
  const layer=$('hotspots'),rect=canvas.getBoundingClientRect(),placed=[];
  if(!hotspots||rect.width<420||rect.height<220){layer.replaceChildren();return;}
  for(const item of points){let button=layer.querySelector('[data-part="'+item.id+'"]');if(!button){button=document.createElement('button');button.type='button';button.dataset.part=item.id;button.textContent=String(item.number);button.setAttribute('aria-label',item.number+'. '+item.label);button.title=item.label;button.addEventListener('click',()=>visual?.focusPart(item.id));layer.append(button);}
    const visible=item.visible&&item.x>=26&&item.x<=rect.width-26&&item.y>=26&&item.y<=rect.height-26&&!placed.some(p=>Math.hypot(p.x-item.x,p.y-item.y)<52);if(button.hidden===visible)button.hidden=!visible;if(visible){const left=item.x+'px',top=item.y+'px';if(button.style.left!==left)button.style.left=left;if(button.style.top!==top)button.style.top=top;placed.push(item);}}
  for(const button of layer.children)if(!points.some(p=>p.id===button.dataset.part))button.remove();
}
function openParts(wantExplosion=false){
  $('interaction-dialog').close();$('parts-title').textContent=state.index===0?'Pilih alat untuk dijelajahi':'Bagian '+topics[state.index].name;$('parts-list').replaceChildren();
  const list=state.index===0?topics.slice(1).map(topic=>({id:topic.id,label:topic.name})):visual?.parts()??[];
  $('parts-note').textContent=state.index===0?'Pilih alat terlebih dahulu.':'Pilih bagian untuk mendekatkan pandangan. Nomor pada model mengikuti urutan daftar. Ukuran dan susunan adalah ilustrasi.';
  list.forEach((part,index)=>{const button=document.createElement('button');button.type='button';button.textContent=(state.index===0?'':(index+1)+'. ')+part.label;button.dataset.partChoice=part.id;button.addEventListener('click',()=>{if(state.index===0){selectTopic(topics.findIndex(t=>t.id===part.id),true);if(wantExplosion)toggleExplosion();else{hotspots=true;visual?.setHotspots(true);}openParts();}else{$('parts-dialog').close();visual?.focusPart(part.id);}});$('parts-list').append(button);});
  if(!$('parts-dialog').open)$('parts-dialog').showModal();$('parts-content').scrollTop=0;mode('explore');hotspots=true;visual?.setHotspots(true);
}
function toggleExplosion(){
  if(state.index===0){openParts(true);return;}cancelSpeech();tour=null;scenario=null;experience='parts';exploded=!exploded;hotspots=true;visual?.setExperience({});visual?.setExploded(exploded);visual?.setHotspots(true);mode('explore');
  $('explode-toggle').setAttribute('aria-pressed',String(exploded));$('explode-toggle').textContent=exploded?'Susun kembali':'Uraikan komponen';
  showExperience('Susunan ilustrasi · Bukan petunjuk pembongkaran',topics[state.index].name,exploded?'Kelompok bagian dipisahkan agar susunannya terlihat. Pilih nomor pada model atau buka daftar bagian.':'Semua kelompok bagian telah kembali ke posisi semula.','Pilih Interaksi untuk mengganti kegiatan.');
  action(exploded?'Susun kembali':'Uraikan',toggleExplosion,'part-explode');action('Daftar bagian',()=>openParts());readingControls();$('interaction-dialog').close();
}
function startScenario(definition){
  stopExperience();selectTopic(topics.findIndex(t=>t.id===definition.topic),false,true);mode('explore');state.paused=false;experience='scenario';scenario={...definition,startedAt:null,complete:false};$('scenario-dialog').close();renderScenario();view('scene');announce('Simulasi '+scenario.title+'. Buka tab Panduan untuk mencoba tindakan.');
}
function renderScenario(){
  if(!scenario)return;showExperience('Simulasi edukasi · Tanpa kontrol alat',scenario.title,scenario.complete?scenario.result:scenario.description,scenario.complete?scenario.finished:scenario.startedAt===null?scenario.initial:'Animasi tindakan sedang berjalan…');
  $('experience-content').dataset.scenario=scenario.id;
  const button=action(scenario.complete?'Ulangi skenario':scenario.action,()=>{if(scenario.complete)startScenario(scenarios.find(s=>s.id===scenario.id));else if(scenario.startedAt===null){scenario.startedAt=state.time;renderScenario();}},'scenario-action');button.disabled=scenario.startedAt!==null&&!scenario.complete;
  readingControls();
}
for(const definition of scenarios){const button=document.createElement('button');button.type='button';button.textContent=definition.title;button.dataset.scenarioChoice=definition.id;button.addEventListener('click',()=>startScenario(definition));$('scenario-list').append(button);}
function narrate(){
  cancelSpeech();if(!tour||!tour.sound||state.paused||document.hidden||document.querySelector('dialog[open]'))return;
  const voice=speech?.getVoices().find(voice=>/^id(?:[-_]|$)/i.test(voice.lang));
  if(!voice){$('experience-status').textContent='Suara Bahasa Indonesia belum tersedia pada perangkat ini. Ikuti teks atau pilih Suara untuk mencoba lagi.';return;}
  const token=speechToken,utterance=new SpeechSynthesisUtterance(tourStops[tour.index].text);utterance.voice=voice;utterance.lang='id-ID';utterance.rate=.95;speechWaiting=performance.now();
  utterance.onstart=()=>{if(token!==speechToken)return;speechWaiting=0;speaking=true;$('experience-status').textContent='Narasi Bahasa Indonesia sedang diputar.';};
  utterance.onend=()=>{if(token!==speechToken)return;speaking=false;speechWaiting=0;$('experience-status').textContent='Narasi selesai. Panah kanan untuk lewati.';};
  utterance.onerror=()=>{if(token!==speechToken)return;speaking=false;speechWaiting=0;$('experience-status').textContent='Suara belum dapat diputar. Pilih Suara atau lanjutkan dengan teks.';};
  speech.speak(utterance);
}
function advanceTour(direction){
  if(!tour)return;cancelSpeech();const index=tour.index+direction;
  if(index>=tourStops.length){stopExperience();mode('explore');announce('Tur selesai. Buka Interaksi untuk menjelajah lebih lanjut.');return;}
  tour.index=Math.max(0,index);tour.elapsed=0;const stop=tourStops[tour.index];selectTopic(topics.findIndex(t=>t.id===stop.topic),false,true);visual?.setExploded(Boolean(stop.explode));exploded=Boolean(stop.explode);hotspots=Boolean(stop.part||stop.explode);visual?.setHotspots(hotspots);
  $('explode-toggle').setAttribute('aria-pressed',String(exploded));$('explode-toggle').textContent=exploded?'Susun kembali':'Uraikan komponen';
  if(stop.part){const saved=tour;visual?.focusPart(stop.part);tour=saved;experience='tour';}else experience='tour';
  showExperience('Tur '+(tour.index+1)+' / '+tourStops.length,stop.title,stop.text,state.paused?'Tur dijeda. Lanjutkan untuk meneruskan.':'Panah kanan untuk lewati pemberhentian.');$('experience-content').dataset.tour=String(tour.index);
  const soundButton=action(tour.sound?'Suara: aktif':'Suara: mati',()=>{tour.sound=!tour.sound;soundButton.textContent=tour.sound?'Suara: aktif':'Suara: mati';soundButton.setAttribute('aria-pressed',String(tour.sound));if(tour.sound)narrate();else{cancelSpeech();$('experience-status').textContent='Narasi dimatikan; teks tetap tampil.';}},'tour-sound');soundButton.setAttribute('aria-pressed',String(tour.sound));readingControls();narrate();playback();
}
$('tour-start').addEventListener('click',()=>{stopExperience();$('interaction-dialog').close();tour={index:-1,elapsed:0,sound:true};experience='tour';state.paused=false;mode('explore');advanceTour(1);});
speech?.addEventListener('voiceschanged',()=>{if(tour&&!speaking&&!speechWaiting)narrate();});
for(const dialog of document.querySelectorAll('dialog'))dialog.addEventListener('toggle',()=>{if(dialog.open&&tour){state.paused=true;cancelSpeech();playback();}});
$('interaction-open').addEventListener('click',()=>{$('interaction-dialog').showModal();$('interaction-content').scrollTop=0;});
$('part-open').addEventListener('click',()=>openParts());$('explode-toggle').addEventListener('click',toggleExplosion);
$('scenario-open').addEventListener('click',()=>{$('interaction-dialog').close();$('scenario-dialog').showModal();$('scenario-content').scrollTop=0;});
$('experience-stop').addEventListener('click',()=>{stopExperience();announce('Kembali ke panduan '+topics[state.index].name);});
$('pinch-toggle').addEventListener('click',()=>{const value=$('pinch-toggle').getAttribute('aria-pressed')!=='true';$('pinch-toggle').setAttribute('aria-pressed',String(value));$('pinch-toggle').textContent='Cubit untuk memilih: '+(value?'aktif':'mati');});
$('kiosk-toggle').addEventListener('click',()=>{kiosk=!kiosk;$('kiosk-toggle').setAttribute('aria-pressed',String(kiosk));$('kiosk-toggle').textContent='Mode pameran: '+(kiosk?'aktif':'mati');activity();});
selectTopic(0);playback();start3D();frame=requestAnimationFrame(tick);
syncVideo=setupPresentationVideo(()=>state.paused);
setupBackgroundCamera({video:$('tracking-video'),onActivity:activity,pinchEnabled:()=>$('pinch-toggle').getAttribute('aria-pressed')==='true',onPoint:(x,y,activate)=>{if(document.elementFromPoint(x,y)===canvas)return visual?.point(x,y,activate);visual?.clearPointer();return null;},onClear:()=>visual?.clearPointer()});
