export function fingerPoint(landmarks) {
  if(!Array.isArray(landmarks) || landmarks.length!==21 || landmarks.some(p=>!p || !Number.isFinite(p.x) || !Number.isFinite(p.y))) return null;
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),tip=landmarks[8],joint=landmarks[6],base=landmarks[5],wrist=landmarks[0];
  if(distance(base,wrist)<.025) return null;
  if(distance(tip,wrist)<distance(joint,wrist)*1.1 || distance(tip,base)<distance(joint,base)*1.25) return null;
  return tip.x>=0 && tip.x<=1 && tip.y>=0 && tip.y<=1 ? {x:tip.x,y:tip.y} : null;
}
export function screenPoint(point,width,height) {
  const clamp=n=>Math.max(0,Math.min(1,n));
  return {x:4+clamp((1-point.x-.15)/.7)*(width-8),y:4+clamp((point.y-.15)/.7)*(height-8)};
}
export function dwellStep(previous,target,now) {
  if(!target || target!==previous.target) return {target,since:now,progress:0,fired:false,activate:false};
  const progress=Math.min(1,Math.max(0,(now-previous.since)/1000));
  return {...previous,progress,fired:previous.fired||progress===1,activate:progress===1&&!previous.fired};
}

export async function createHandPointer(video,{signal,blocked,onStatus}) {
  const canvas=document.getElementById('finger-effects'),context=canvas.getContext('2d'),marker=document.getElementById('finger-marker');
  const worker=new Worker(new URL('./hand-worker.js?v=20261110-3',import.meta.url),{type:'module'});
  let stopped=false,ready=false,busy=false,frame,readyTimer,lastVideoTime=-1,lastFrame=0,point=null,lastSeen=0,trail=[],dwell={target:null},status='';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const notify=text=>{if(text!==status){status=text;onStatus(text);}};
  const resize=()=>{const ratio=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(innerWidth*ratio);canvas.height=Math.round(innerHeight*ratio);context.setTransform(ratio,0,0,ratio,0,0);};
  const clear=()=>{dwell.target?.classList.remove('finger-hover');dwell={target:null};point=null;trail=[];marker.hidden=true;context.clearRect(0,0,innerWidth,innerHeight);canvas.dataset.tracking='false';};
  const stop=()=>{if(stopped)return;stopped=true;clearTimeout(readyTimer);worker.terminate();cancelAnimationFrame(frame);removeEventListener('resize',resize);signal.removeEventListener('abort',abort);clear();};
  let rejectReady;
  const abort=()=>{stop();rejectReady?.(new DOMException('Camera stopped','AbortError'));};
  signal.addEventListener('abort',abort,{once:true});addEventListener('resize',resize);resize();
  const draw=(now)=>{
    context.clearRect(0,0,innerWidth,innerHeight);if(!point)return;
    if(!reduced.matches) for(let i=1;i<trail.length;i++) {context.strokeStyle='rgba(237,189,119,'+(i/trail.length*.7)+')';context.lineWidth=1+i/trail.length*5;context.beginPath();context.moveTo(trail[i-1].x,trail[i-1].y);context.lineTo(trail[i].x,trail[i].y);context.stroke();}
    context.beginPath();context.arc(point.x,point.y,7,0,Math.PI*2);context.fillStyle='#edbd77';context.shadowColor='#edbd77';context.shadowBlur=reduced.matches?0:18;context.fill();context.shadowBlur=0;
    context.beginPath();context.arc(point.x,point.y,18,0,Math.PI*2);context.strokeStyle='#f3f1e5';context.lineWidth=2;context.stroke();
    if(dwell.progress) {context.beginPath();context.arc(point.x,point.y,23,-Math.PI/2,-Math.PI/2+Math.PI*2*dwell.progress);context.strokeStyle='#edbd77';context.lineWidth=4;context.stroke();}
    trail=trail.filter(p=>now-p.time<350);
  };
  const update=landmarks=>{
    if(stopped || blocked()) {clear();return;}
    const tip=fingerPoint(landmarks);if(!tip) {clear();notify('Telunjuk belum terlihat. Luruskan telunjuk di depan kamera.');return;}
    const now=performance.now(),next=screenPoint(tip,innerWidth,innerHeight);
    point=point&&now-lastSeen<250?{x:point.x*.55+next.x*.45,y:point.y*.55+next.y*.45}:next;lastSeen=now;
    canvas.dataset.tracking='true';trail.push({...point,time:now});if(trail.length>16)trail.shift();
    const rect=video.getBoundingClientRect(),scale=Math.min(rect.width/video.videoWidth,rect.height/video.videoHeight);
    marker.style.left=((rect.width-video.videoWidth*scale)/2+(1-tip.x)*video.videoWidth*scale)+'px';marker.style.top=((rect.height-video.videoHeight*scale)/2+tip.y*video.videoHeight*scale)+'px';marker.hidden=rect.width===0;
    const element=document.elementFromPoint(point.x,point.y),target=element?.closest('.topic-button,.step-button,#previous,#next,.view-switch button,#detail-open');
    const button=target&&!target.disabled?target:null;
    if(dwell.target!==button) {dwell.target?.classList.remove('finger-hover');button?.classList.add('finger-hover');}
    dwell=dwellStep(dwell,button,now);
    notify(button?'Tahan telunjuk satu detik untuk memilih tombol.':'Telunjuk terdeteksi. Arahkan titik ke tombol di layar.');
    if(dwell.activate) button.click();
  };
  const loop=now=>{
    if(stopped)return;
    if(blocked())clear();else if(now-lastSeen>350)clear();
    draw(now);
    if(ready&&!busy&&!blocked()&&!video.paused&&video.readyState>=2&&video.currentTime!==lastVideoTime&&now-lastFrame>=65) {
      busy=true;lastVideoTime=video.currentTime;lastFrame=now;
      createImageBitmap(video).then(image=>{if(stopped)image.close();else worker.postMessage({type:'frame',image,timestamp:now},[image]);}).catch(()=>{busy=false;clear();notify('Bingkai kamera belum terbaca. Coba aktifkan kamera kembali.');});
    }
    frame=requestAnimationFrame(loop);
  };
  try {
    if(signal.aborted)throw new DOMException('Camera stopped','AbortError');
    notify('Menyiapkan pelacakan telunjuk pada perangkat ini…');
    await new Promise((resolve,reject)=>{
      rejectReady=reject;
      readyTimer=setTimeout(()=>{reject(new Error('Hand model loading timed out'));stop();notify('Pelacakan telunjuk belum selesai dimuat. Aktifkan kamera kembali untuk mencoba lagi.');},45000);
      worker.onmessage=({data})=>{
        if(stopped)return;
        if(data.type==='ready') {clearTimeout(readyTimer);ready=true;rejectReady=null;notify('Luruskan telunjuk. Titik mengikuti jari ke seluruh layar.');resolve();}
        else if(data.type==='result') {busy=false;update(data.landmarks);}
        else {reject(new Error(data.message||'Hand tracking unavailable'));stop();notify('Pelacakan telunjuk belum tersedia. Pilih panduan dengan sentuhan atau mouse.');}
      };
      worker.onerror=()=>{reject(new Error('Hand tracking unavailable'));stop();notify('Pelacakan telunjuk terhenti. Aktifkan kamera kembali untuk mencoba lagi.');};
      worker.postMessage({type:'init'});
    });
    frame=requestAnimationFrame(loop);return {stop};
  } catch(error) {stop();throw error;}
}
