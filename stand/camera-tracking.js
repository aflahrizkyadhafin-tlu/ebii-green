export function setupBackgroundCamera({video,onPoint,onClear,onActivity,pinchEnabled}) {
  const status=document.getElementById('camera-status'),toggle=document.getElementById('camera-toggle');
  let stream=null,pointer=null,aborter=null,request=0,wanted=true,allowed=false,attempted=false,pending=false;
  const message=text=>{status.textContent=text;};
  function stop(text){
    ++request;pending=false;aborter?.abort();pointer?.stop();pointer=null;aborter=null;
    stream?.getTracks().forEach(track=>track.stop());stream=null;video.pause();video.srcObject=null;toggle.disabled=false;toggle.textContent='Aktifkan';toggle.setAttribute('aria-label','Aktifkan kamera untuk pelacakan telunjuk');message(text);
  }
  function failed(error,token){
    if(token!==request||error.name==='AbortError')return;wanted=false;
    const text=error.name==='PlaybackBlocked'?'Browser memerlukan satu klik. Pilih Aktifkan untuk memulai kamera.':error.name==='NotAllowedError'?'Izin kamera belum diberikan. Izinkan kamera pada pengaturan situs, lalu Aktifkan.':error.name==='NotFoundError'?'Kamera tidak ditemukan. Sambungkan kamera, lalu Aktifkan.':error.name==='NotReadableError'?'Kamera sedang dipakai aplikasi lain. Tutup aplikasi tersebut, lalu Aktifkan.':'Pelacakan belum dapat dijalankan. Pilih Aktifkan untuk mencoba lagi.';
    stop(text);
  }
  async function start(){
    if(pending||stream||!wanted||document.hidden)return;
    attempted=true;
    if(!isSecureContext||!navigator.mediaDevices?.getUserMedia){wanted=false;stop('Kamera memerlukan HTTPS dan browser yang mendukung. Sentuhan dan mouse tetap tersedia.');return;}
    pending=true;const token=++request;toggle.disabled=false;toggle.textContent='Batalkan';toggle.setAttribute('aria-label','Batalkan aktivasi kamera');message('Menunggu izin kamera · Video tidak ditampilkan.');
    try {
      const camera=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:15,max:24}}});
      if(token!==request||!wanted||document.hidden){camera.getTracks().forEach(track=>track.stop());return;}
      allowed=true;stream=camera;video.srcObject=camera;
      try{await video.play();}catch(error){if(error.name==='NotAllowedError')throw new DOMException('Playback needs activation','PlaybackBlocked');throw error;}
      if(token!==request)return;
      pending=false;toggle.textContent='Matikan';toggle.setAttribute('aria-label','Matikan kamera dan pelacakan telunjuk');
      camera.getVideoTracks()[0].addEventListener('ended',()=>{if(token===request){wanted=false;stop('Kamera terputus. Sambungkan kamera lalu Aktifkan.');}});
      aborter=new AbortController();const signal=aborter.signal,{createHandPointer}=await import('./hand-pointer.js?v=interactive-1');
      if(token!==request)return;
      const next=await createHandPointer(video,{signal,blocked:()=>document.hidden,onStatus:text=>{if(token===request)message(text);},onPoint,onClear,onActivity,pinchEnabled,onFailure:error=>failed(error,token)});
      if(token===request)pointer=next;else next.stop();
    } catch(error){failed(error,token);}
  }
  toggle.disabled=false;toggle.addEventListener('click',()=>{if(wanted&&(pending||stream)){wanted=false;stop('Kamera dimatikan · Sentuhan dan mouse tetap tersedia.');}else{wanted=true;start();}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){if(stream||pending)stop('Kamera berhenti saat tab ditinggalkan.');}else if(wanted&&(allowed||!attempted))start();});
  window.addEventListener('pagehide',()=>stop('Kamera berhenti saat halaman ditutup.'));
  window.addEventListener('pageshow',event=>{if(event.persisted&&wanted&&allowed)start();});
  if(document.hidden)message('Pelacakan menunggu tab aktif.');else start();
  return {stop:()=>{wanted=false;stop('Kamera dimatikan.');}};
}
