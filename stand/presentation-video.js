export function setupPresentationVideo(isPaused){
  const video=document.getElementById('presentation-video'),panel=video.closest('.presentation-panel'),announcement=document.getElementById('announcement'),caption=document.getElementById('playback-caption');
  let visible=false,pending=false,audioActivationRequired=false;
  const available=()=>visible&&!document.hidden&&!document.querySelector('dialog[open]');
  function audioState(required){audioActivationRequired=required;panel.dataset.audio=required?'activation-required':'enabled';if(!isPaused())caption.textContent=required?'Klik atau sentuh halaman sekali untuk mengaktifkan suara video.':'Suara video aktif.';}
  async function sync(){
    if(!available()||isPaused()){video.pause();return;}
    if(pending||!video.paused)return;
    if(video.error)video.load();
    if(!video.getAttribute('src'))video.src=video.dataset.src;
    pending=true;
    try{
      try{await video.play();}
      catch(error){if(error.name!=='NotAllowedError'||video.muted)throw error;video.muted=true;audioState(true);if(!available()||isPaused())return;await video.play();}
      if(!available()||isPaused())video.pause();
    }
    catch(error){if(error.name!=='AbortError'){panel.dataset.playback=video.error?'error':'blocked';announcement.textContent='Video belum dapat diputar. Pemutaran dicoba lagi saat Anda menggunakan halaman.';}}
    finally{pending=false;}
  }
  video.defaultMuted=false;video.muted=false;video.volume=1;panel.dataset.audio='enabled';
  function activateAudio(event){if(!event.isTrusted)return;if(audioActivationRequired){video.muted=false;audioState(false);}sync();}
  video.addEventListener('playing',()=>{panel.dataset.playback='playing';});
  video.addEventListener('pause',()=>{if(!video.error&&panel.dataset.playback!=='blocked')panel.dataset.playback='paused';});
  video.addEventListener('waiting',()=>{panel.dataset.playback='loading';});
  video.addEventListener('error',()=>{panel.dataset.playback='error';});
  const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();},{threshold:.05});observer.observe(panel);
  document.addEventListener('visibilitychange',sync);
  document.addEventListener('pointerdown',sync,{passive:true});
  document.addEventListener('click',activateAudio);
  document.addEventListener('touchend',activateAudio,{passive:true});
  document.addEventListener('keydown',activateAudio);
  for(const dialog of document.querySelectorAll('dialog'))dialog.addEventListener('toggle',sync);
  window.addEventListener('pagehide',event=>{video.pause();if(!event.persisted)observer.disconnect();});
  window.addEventListener('pageshow',event=>{if(event.persisted)sync();});
  return sync;
}
