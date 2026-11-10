export function setupPresentationVideo(){
  const video=document.getElementById('presentation-video'),panel=video.closest('.presentation-panel'),toggle=document.getElementById('presentation-toggle'),sound=document.getElementById('presentation-sound'),status=document.getElementById('presentation-status');
  let visible=false,wanted=true,pending=false;
  const available=()=>visible&&!document.hidden&&!document.querySelector('dialog[open]');
  function controls(){toggle.textContent=video.error?'Coba lagi':video.paused?'Putar video':'Jeda video';toggle.setAttribute('aria-pressed',String(!video.paused));sound.textContent=video.muted?'Nyalakan suara':'Matikan suara';sound.setAttribute('aria-pressed',String(!video.muted));}
  async function sync(){
    if(!available()||!wanted){video.pause();controls();return;}
    if(video.error||pending||!video.paused)return;
    if(!video.getAttribute('src'))video.src=video.dataset.src;
    pending=true;
    try{await video.play();if(!available()||!wanted)video.pause();}
    catch(error){if(error.name!=='AbortError'){status.textContent=video.error?'Video belum dapat dimuat. Pilih Coba lagi.':'Browser menahan pemutaran. Pilih Putar video untuk melanjutkan.';panel.dataset.playback=video.error?'error':'blocked';}}
    finally{pending=false;controls();}
  }
  video.muted=true;
  video.addEventListener('playing',()=>{panel.dataset.playback='playing';status.textContent='Berputar berulang · '+(video.muted?'Tanpa suara':'Suara aktif');controls();});
  video.addEventListener('pause',()=>{if(!video.error&&panel.dataset.playback!=='blocked'){panel.dataset.playback='paused';status.textContent=wanted?'Video dijeda saat pemutar tidak aktif.':'Video dijeda.';}controls();});
  video.addEventListener('waiting',()=>{panel.dataset.playback='loading';status.textContent='Memuat video…';});
  video.addEventListener('error',()=>{panel.dataset.playback='error';status.textContent='Video belum dapat dimuat. Pilih Coba lagi.';controls();});
  video.addEventListener('volumechange',()=>{controls();if(!video.paused)status.textContent='Berputar berulang · '+(video.muted?'Tanpa suara':'Suara aktif');});
  toggle.addEventListener('click',()=>{if(video.error){video.load();wanted=true;}else wanted=video.paused;sync();});
  sound.addEventListener('click',()=>{video.muted=!video.muted;if(wanted)sync();});
  const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();},{threshold:.05});observer.observe(panel);
  document.addEventListener('visibilitychange',sync);
  for(const dialog of document.querySelectorAll('dialog'))dialog.addEventListener('toggle',sync);
  window.addEventListener('pagehide',event=>{video.pause();if(!event.persisted)observer.disconnect();});
  window.addEventListener('pageshow',event=>{if(event.persisted)sync();});
}
