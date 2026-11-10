import { topics } from './topics.js';
import { topicArt } from './art.js';
import { STORAGE_KEY, MIN_EXAMPLES, MAX_EXAMPLES, readExamples, chooseMatch, loadFeatureModel, imageVector } from './recognition.js';

const $=id=>document.getElementById(id), root=$('exhibit'), video=$('camera-video');
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
const state={index:0,step:0,elapsed:0,mode:'auto',paused:reduced.matches,stream:null,request:0,cooldown:0,candidate:null,stable:0};
let storage;try {storage=window.localStorage;} catch { /* Camera navigation remains usable when browser storage is blocked. */ }
const examples=readExamples(storage,topics.filter(topic=>topic.id!=='sistem').map(topic=>topic.id));
let frameTimer,modelReady=false,captureBusy=false,handPointer,handAbort;
document.querySelector('.scene-column').append($('camera-panel'));
root.dataset.view='scene';
const cropCanvas=document.createElement('canvas'), cropContext=cropCanvas.getContext('2d',{willReadFrequently:true});cropCanvas.width=224;cropCanvas.height=224;
const duration=18000;

for(const [index,topic] of topics.entries()) {
  if(index===0 || topic.group!==topics[index-1].group) {const heading=document.createElement('p');heading.className='topic-group';heading.textContent=topic.group;$('topic-list').append(heading);}
  const button=document.createElement('button');button.type='button';button.className='topic-button';button.dataset.topic=topic.id;
  const number=document.createElement('span');number.className='topic-number';number.textContent=String(index+1).padStart(2,'0');
  const name=document.createElement('span');name.textContent=topic.name;button.append(number,name);button.addEventListener('click',()=>selectTopic(index,true));$('topic-list').append(button);
  const choice=document.createElement('option');choice.value=String(index);choice.textContent=String(index+1).padStart(2,'0')+' · '+topic.name;$('topic-select').append(choice);
  if(topic.id!=='sistem') {const option=document.createElement('option');option.value=topic.id;option.textContent=topic.name;$('teach-topic').append(option);}
}
function announce(text) {$('announcement').textContent=text;}
function selectTopic(index,manual=false) {
  state.index=(index+topics.length)%topics.length;state.elapsed=0;state.step=-1;
  const topic=topics[state.index];
  for(const button of document.querySelectorAll('[data-topic].topic-button')) button.setAttribute('aria-current',String(button.dataset.topic===topic.id));
  $('topic-count').textContent=String(state.index+1).padStart(2,'0')+' / '+topics.length;
  $('guide-title').textContent=topic.title;$('guide-description').textContent=topic.description;$('guide-detail').textContent=topic.detail;
  $('topic-select').value=String(state.index);$('detail-title').textContent=topic.name;$('detail-description').textContent=topic.description;$('detail-text').textContent=topic.detail;$('detail-cue').textContent=topic.cue;
  $('reading-label').textContent=topic.label;$('reading-value').textContent=topic.value;$('reading-unit').textContent=topic.unit;
  $('scene-category').textContent=topic.group;$('scene-caption').textContent=topic.cue;
  $('scene').dataset.topic=topic.id;$('scene-svg-title').textContent=topic.name+': ilustrasi cara kerja';
  $('scene-svg-description').textContent=topic.description;$('topic-art').innerHTML=topicArt(topic);
  $('lesson-steps').replaceChildren();
  topic.steps.forEach((step,index)=>{const button=document.createElement('button');button.type='button';button.className='step-button';
    const number=document.createElement('span');number.textContent=String(index+1).padStart(2,'0');const text=document.createElement('span');text.textContent=step;
    button.append(number,text);button.addEventListener('click',()=>{state.elapsed=index*duration/topic.steps.length;renderStep();});$('lesson-steps').append(button);});
  renderStep();if(manual) announce('Panduan '+topic.name);
}
function renderStep() {
  const steps=topics[state.index].steps, step=Math.min(steps.length-1,Math.floor(state.elapsed/(duration/steps.length)));
  if(step!==state.step) {state.step=step;$('scene').dataset.step=String(step);[...$('lesson-steps').children].forEach((button,index)=>button.setAttribute('aria-pressed',String(index===step)));}
  $('timeline-progress').style.transform='scaleX('+Math.min(1,state.elapsed/duration)+')';
}
function renderPlayback() {
  root.classList.toggle('paused',state.paused);
  $('play-toggle').setAttribute('aria-pressed',String(state.paused));$('play-toggle').textContent=state.paused?'Lanjutkan panduan ▷':'Jeda panduan Ⅱ';
  $('playback-caption').textContent=state.paused?'Panduan dijeda. Pilih Lanjutkan untuk memutar.':state.mode==='auto'?'Animasi berjalan otomatis. Pilih panduan kapan saja.':state.mode==='motion'?'Arahkan telunjuk ke tombol dan tahan satu detik untuk memilih.':'Tunjukkan alat yang sudah diajarkan ke tengah bingkai.';
}
function togglePause() {
  state.paused=!state.paused;renderPlayback();
  if(state.stream) {if(state.paused) video.pause();else video.play().catch(()=>cameraStatus('Tekan Aktifkan kamera untuk melanjutkan.'));}
}
$('previous').addEventListener('click',()=>selectTopic(state.index-1,true));$('next').addEventListener('click',()=>selectTopic(state.index+1,true));$('play-toggle').addEventListener('click',togglePause);
document.addEventListener('keydown',event=>{
  if(event.altKey || event.ctrlKey || event.metaKey || event.target.closest('button,a,input,select,textarea,dialog')) return;
  if(event.key==='ArrowRight') {event.preventDefault();selectTopic(state.index+1,true);}
  if(event.key==='ArrowLeft') {event.preventDefault();selectTopic(state.index-1,true);}
  if(event.code==='Space') {event.preventDefault();togglePause();}
});
let previousTick=performance.now();
function tick(now) {
  const delta=Math.min(100,now-previousTick);previousTick=now;
  if(!state.paused && !document.hidden && !document.querySelector('dialog[open]')) {
    state.elapsed+=delta;
    if(state.elapsed>=duration) {if(state.mode==='auto') selectTopic(state.index+1);else state.elapsed=0;}
    renderStep();
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

$('fullscreen').addEventListener('click',async()=>{
  try {if(document.fullscreenElement) await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
  catch {announce('Layar penuh tidak tersedia di browser ini. Gunakan menu layar penuh browser.');}
});
document.addEventListener('fullscreenchange',()=>{$('fullscreen').textContent=document.fullscreenElement?'Keluar layar penuh ⛶':'Layar penuh ⛶';});
for(const button of document.querySelectorAll('[data-close]')) button.addEventListener('click',()=>$(button.dataset.close).close());
$('help-open').addEventListener('click',()=>$('help-dialog').showModal());
$('detail-open').addEventListener('click',()=>$('detail-dialog').showModal());
$('topic-select').addEventListener('change',event=>selectTopic(Number(event.target.value),true));
for(const button of document.querySelectorAll('.view-switch [data-view]')) button.addEventListener('click',()=>{
  root.dataset.view=button.dataset.view;document.querySelectorAll('.view-switch [data-view]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
});
for(const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('click',event=>{if(event.target===dialog && event.offsetX<0) dialog.close();});

function cameraStatus(text) {$('camera-status').textContent=text;}
function stopCamera(message='Kamera dimatikan. Pilih Aktifkan kamera untuk memulai.') {
  ++state.request;clearTimeout(frameTimer);state.candidate=null;state.stable=0;
  handAbort?.abort();handPointer?.stop();handPointer=null;handAbort=null;$('hand-status').textContent='Telunjuk menjadi penunjuk layar setelah kamera diaktifkan.';
  state.stream?.getTracks().forEach(track=>track.stop());state.stream=null;video.srcObject=null;
  $('camera-toggle').disabled=false;$('camera-toggle').textContent='Aktifkan kamera';$('teach-open').disabled=true;
  $('camera-preview-label').textContent='Kamera tidak aktif';cameraStatus(message);
}
async function startCamera() {
  if(!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {cameraStatus('Kamera memerlukan HTTPS dan browser yang mendukungnya. Buka https://sivia.web.id/stand.');return;}
  stopCamera();const request=state.request;const mode=state.mode;$('camera-toggle').disabled=true;cameraStatus('Menunggu izin kamera. Pilih Izinkan pada browser Anda.');
  try {
    const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:mode==='recognize'?'environment':'user',width:{ideal:640},height:{ideal:480}}});
    if(request!==state.request || state.mode!==mode || document.hidden) {stream.getTracks().forEach(track=>track.stop());return;}
    state.stream=stream;video.srcObject=stream;await video.play();
    if(request!==state.request) {stream.getTracks().forEach(track=>track.stop());return;}
    $('camera-toggle').textContent='Matikan kamera';$('camera-toggle').disabled=false;$('camera-preview-label').textContent='Kamera aktif · lokal';
    handAbort=new AbortController();const handSignal=handAbort.signal;
    import('./hand-pointer.js?v=20261110-3').then(({createHandPointer})=>{
      if(request!==state.request)return;
      return createHandPointer(video,{signal:handSignal,blocked:()=>state.paused||document.hidden||Boolean(document.querySelector('dialog[open]')),onStatus:text=>{if(request===state.request)$('hand-status').textContent=text;}});
    }).then(pointer=>{if(request===state.request)handPointer=pointer;else pointer?.stop();}).catch(error=>{if(request===state.request&&error.name!=='AbortError')$('hand-status').textContent='Pelacakan telunjuk gagal dimuat. Matikan lalu aktifkan kamera untuk mencoba lagi.';});
    stream.getVideoTracks()[0].addEventListener('ended',()=>{if(request===state.request) stopCamera('Kamera terputus. Sambungkan lalu aktifkan lagi.');});
    if(mode==='recognize') {
      cameraStatus('Menyiapkan pengenal visual pada perangkat ini…');
      try {await loadFeatureModel();modelReady=true;} catch {cameraStatus('Pengenal visual belum berhasil dimuat. Matikan lalu aktifkan kamera untuk mencoba lagi.');return;}
      if(request!==state.request) return;
      $('teach-open').disabled=false;cameraStatus(learnedCount()<2?'Belum ada cukup contoh. Pilih Ajari kamera: minimal dua alat, tiga contoh per alat.':'Arahkan alat ke tengah bingkai. Jika belum yakin, panduan tidak berpindah.');
    } else cameraStatus('Gunakan telunjuk untuk memilih tombol panduan, tahap, atau panah di layar.');
    if(mode==='recognize')processFrame(request);
  } catch(error) {
    if(request!==state.request) return;
    stopCamera(error.name==='NotAllowedError'?'Izin kamera ditolak. Izinkan kamera melalui pengaturan situs, lalu coba lagi.':error.name==='NotFoundError'?'Tidak ada kamera yang ditemukan. Sambungkan kamera lalu coba lagi.':'Kamera tidak dapat dibuka. Tutup aplikasi yang memakai kamera lalu coba lagi.');
  }
}
function selectMode(mode) {
  stopCamera();state.mode=mode;state.elapsed=0;root.dataset.mode=mode;root.classList.toggle('camera-mode',mode!=='auto');
  $('camera-panel').hidden=mode==='auto';$('teach-open').hidden=mode!=='recognize';
  root.dataset.view='scene';document.querySelectorAll('.view-switch [data-view]').forEach(button=>{button.setAttribute('aria-pressed',String(button.dataset.view==='scene'));if(button.dataset.view==='scene')button.textContent=mode==='auto'?'Animasi':'Kamera';});
  document.querySelectorAll('.mode-picker [data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===mode)));
  cameraStatus(mode==='recognize'?'Aktifkan kamera, lalu ajarkan contoh alat yang akan dikenali.':'Aktifkan kamera. Telunjuk menjadi penunjuk pada seluruh layar.');renderPlayback();
}
for(const button of document.querySelectorAll('.mode-picker [data-mode]')) button.addEventListener('click',()=>selectMode(button.dataset.mode));
$('camera-toggle').addEventListener('click',()=>state.stream?stopCamera():startCamera());
function cropFrame() {
  if(video.readyState<2 || !video.videoWidth) return false;
  const preview=video.getBoundingClientRect();if(!preview.width || !preview.height)return false;
  const scale=Math.min(preview.width/video.videoWidth,preview.height/video.videoHeight);
  const side=Math.min(video.videoWidth,video.videoHeight,preview.width*.42/scale);
  cropContext.drawImage(video,(video.videoWidth-side)/2,(video.videoHeight-side)/2,side,side,0,0,224,224);return true;
}
async function processFrame(request) {
  if(request!==state.request || !state.stream) return;
  try {
    if(!state.paused && !document.hidden && !$('help-dialog').open && !$('teach-dialog').open && video.readyState>=2) {
      if(modelReady && learnedCount()>=2 && cropFrame()) {
        const vector=await imageVector(cropCanvas);
        if(request!==state.request) return;
        const match=vector?chooseMatch(vector,examples):null;
        if(match && match===state.candidate) state.stable++;else {state.candidate=match;state.stable=match?1:0;}
        if(match && state.stable>=3) {
          const index=topics.findIndex(topic=>topic.id===match);cameraStatus('Cocok dengan contoh '+topics[index].name+'. Panduan ditampilkan.');
          if(index!==state.index && performance.now()>state.cooldown) {state.cooldown=performance.now()+2500;selectTopic(index,true);}
        } else cameraStatus(match?'Ada kecocokan. Tahan alat pada posisi ini sebentar.':'Belum yakin alatnya. Ubah sudut, gunakan contoh tambahan, atau pilih panduan secara manual.');
      } else if(state.mode==='recognize' && modelReady) cameraStatus('Belum ada cukup contoh. Pilih Ajari kamera: minimal dua alat, tiga contoh per alat.');
    }
  } catch {cameraStatus('Bingkai belum dapat dianalisis. Pastikan kamera aktif dan alat cukup terang.');}
  if(request===state.request) frameTimer=setTimeout(()=>processFrame(request),state.mode==='motion'?140:350);
}
function learnedCount() {return Object.values(examples).filter(vectors=>vectors.length>=MIN_EXAMPLES).length;}
function renderExamples() {
  const id=$('teach-topic').value, count=examples[id]?.length??0;
  $('teach-count').textContent=count+' contoh tersimpan untuk '+topics.find(topic=>topic.id===id).name+'. Minimal '+MIN_EXAMPLES+' contoh dari sudut berbeda.';
  $('capture-example').disabled=!state.stream || !modelReady || video.readyState<2 || captureBusy || count>=MAX_EXAMPLES;$('delete-examples').disabled=!count || captureBusy;
  $('learned-list').replaceChildren();
  for(const topic of topics) if(examples[topic.id]?.length) {const item=document.createElement('span');item.textContent=topic.name+': '+examples[topic.id].length+' contoh';$('learned-list').append(item);}
}
$('teach-open').addEventListener('click',()=>{$('teach-topic').value=topics[state.index].id==='sistem'?'ph':topics[state.index].id;$('teach-preview-slot').append($('camera-preview'));$('teach-dialog').showModal();if(state.stream&&!state.paused) video.play().catch(()=>{});renderExamples();});
$('teach-dialog').addEventListener('close',()=>{$('camera-panel').prepend($('camera-preview'));if(state.stream&&!state.paused) video.play().catch(()=>{});});
video.addEventListener('loadeddata',renderExamples);
$('teach-topic').addEventListener('change',renderExamples);
$('capture-example').addEventListener('click',async()=>{
  if(captureBusy || !state.stream || !cropFrame()) return;
  captureBusy=true;renderExamples();const id=$('teach-topic').value, request=state.request;
  try {
    const vector=await imageVector(cropCanvas);
    if(request!==state.request || !vector) throw new Error('Kamera terhenti sebelum contoh disimpan.');
    if((examples[id]?.length??0)>=MAX_EXAMPLES) return;
    (examples[id]??=[]).push(vector);
    try {window.localStorage.setItem(STORAGE_KEY,JSON.stringify(examples));$('teach-status').textContent='Contoh tersimpan di browser ini. '+learnedCount()+' alat memiliki sedikitnya tiga contoh. Ubah sudut sedikit sebelum menyimpan contoh berikutnya.';}
    catch {$('teach-status').textContent='Penyimpanan browser tidak tersedia. Contoh dapat digunakan untuk sesi ini, tetapi hilang setelah halaman ditutup.';}
  } catch(error) {$('teach-status').textContent=error.message||'Contoh gagal diproses. Coba lagi dengan alat di tengah bingkai.';}
  finally {captureBusy=false;renderExamples();}
});
$('delete-examples').addEventListener('click',()=>{
  const id=$('teach-topic').value;delete examples[id];state.candidate=null;state.stable=0;
  try {window.localStorage.setItem(STORAGE_KEY,JSON.stringify(examples));$('teach-status').textContent='Contoh alat ini sudah dihapus.';}
  catch {$('teach-status').textContent='Contoh sesi ini dihapus, tetapi penyimpanan browser tidak dapat diperbarui.';}
  renderExamples();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden && state.stream) stopCamera('Kamera dimatikan saat halaman ditinggalkan. Aktifkan lagi untuk melanjutkan.');});
window.addEventListener('pagehide',()=>stopCamera());
selectTopic(0);renderPlayback();
