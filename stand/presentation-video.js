export function setupPresentationVideo(isPaused){
  const video=document.getElementById('presentation-video'),panel=video.closest('.presentation-panel'),announcement=document.getElementById('announcement');
  let visible=false,pending=false;
  const available=()=>visible&&!document.hidden&&!document.querySelector('dialog[open]');
  async function sync(){
    if(!available()||isPaused()){video.pause();return;}
    if(pending||!video.paused)return;
    if(video.error)video.load();
    if(!video.getAttribute('src'))video.src=video.dataset.src;
    pending=true;
    try{await video.play();if(!available()||isPaused())video.pause();}
    catch(error){if(error.name!=='AbortError'){panel.dataset.playback=video.error?'error':'blocked';announcement.textContent='Video belum dapat diputar. Pemutaran dicoba lagi saat Anda menggunakan halaman.';}}
    finally{pending=false;}
  }
  video.muted=true;
  video.addEventListener('playing',()=>{panel.dataset.playback='playing';});
  video.addEventListener('pause',()=>{if(!video.error&&panel.dataset.playback!=='blocked')panel.dataset.playback='paused';});
  video.addEventListener('waiting',()=>{panel.dataset.playback='loading';});
  video.addEventListener('error',()=>{panel.dataset.playback='error';});
  const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();},{threshold:.05});observer.observe(panel);
  document.addEventListener('visibilitychange',sync);
  document.addEventListener('pointerdown',sync,{passive:true});
  document.addEventListener('keydown',sync);
  for(const dialog of document.querySelectorAll('dialog'))dialog.addEventListener('toggle',sync);
  window.addEventListener('pagehide',event=>{video.pause();if(!event.persisted)observer.disconnect();});
  window.addEventListener('pageshow',event=>{if(event.persisted)sync();});
  return sync;
}
