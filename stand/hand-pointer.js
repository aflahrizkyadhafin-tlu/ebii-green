export function fingerPoint(landmarks) {
  if(!Array.isArray(landmarks)||landmarks.length!==21||landmarks.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)))return null;
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),tip=landmarks[8],joint=landmarks[6],base=landmarks[5],wrist=landmarks[0];
  if(distance(base,wrist)<.025||distance(tip,wrist)<distance(joint,wrist)*1.1||distance(tip,base)<distance(joint,base)*1.25)return null;
  return tip.x>=0&&tip.x<=1&&tip.y>=0&&tip.y<=1?{x:tip.x,y:tip.y}:null;
}
export function screenPoint(point,width,height){const clamp=n=>Math.max(0,Math.min(1,n));return {x:4+clamp((1-point.x-.15)/.7)*(width-8),y:4+clamp((point.y-.15)/.7)*(height-8)};}
export function dwellStep(previous,target,now){if(!target||target!==previous.target)return {target,since:now,progress:0,fired:false,activate:false};const progress=Math.min(1,Math.max(0,(now-previous.since)/1000));return {...previous,progress,fired:previous.fired||progress===1,activate:progress===1&&!previous.fired};}
export function pinchStep(previous,landmarks,enabled=true){
  const empty={armed:false,closed:false,count:0,activate:false};
  if(!enabled||!Array.isArray(landmarks)||landmarks.length!==21||landmarks.some(p=>!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)))return empty;
  if(landmarks[8].x<0||landmarks[8].x>1||landmarks[8].y<0||landmarks[8].y>1)return empty;
  const d=(a,b)=>Math.hypot(landmarks[a].x-landmarks[b].x,landmarks[a].y-landmarks[b].y),palm=Math.max(d(5,17),d(0,9));if(palm<.025)return empty;
  const ratio=d(4,8)/palm;if(ratio>.42)return {...empty,armed:true};
  const count=ratio<.28?(previous.count??0)+1:0,closed=previous.closed||count>=2;
  return {armed:previous.armed??false,closed,count,activate:closed&&!previous.closed&&Boolean(previous.armed)};
}

export async function createHandPointer(video,{signal,blocked,onStatus,onPoint,onClear,onFailure,onActivity=()=>{},pinchEnabled=()=>true}) {
  const canvas=document.getElementById('finger-effects'),context=canvas.getContext('2d'),worker=new Worker(new URL('./hand-worker.js?v=hidden-1',import.meta.url),{type:'module'}),reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let stopped=false,ready=false,busy=false,frame,timer,rejectReady,lastVideoTime=-1,lastFrame=0,lastSeen=0,point=null,trail=[],dwell={target:null},pinch={},hovered=null,selectedAt=null,status='';
  const notify=text=>{if(status!==text){status=text;onStatus(text);}};
  function clear(preserveSelection=false){const hadPoint=Boolean(point);hovered?.classList.remove('finger-hover');hovered=null;dwell={target:null};point=null;trail=[];if(!preserveSelection){selectedAt=null;pinch={};}canvas.dataset.tracking='false';canvas.dataset.pinch='false';context.clearRect(0,0,innerWidth,innerHeight);if(hadPoint)onClear();}
  function resize(){const ratio=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(innerWidth*ratio);canvas.height=Math.round(innerHeight*ratio);context.setTransform(ratio,0,0,ratio,0,0);clear();}
  function stop(){if(stopped)return;stopped=true;clearTimeout(timer);cancelAnimationFrame(frame);worker.terminate();removeEventListener('resize',resize);signal.removeEventListener('abort',abort);clear();}
  function abort(){stop();rejectReady?.(new DOMException('Camera stopped','AbortError'));}
  function fail(error){if(!ready)rejectReady(error);else onFailure(error);stop();}
  signal.addEventListener('abort',abort,{once:true});addEventListener('resize',resize);resize();
  function update(landmarks){
    if(stopped||blocked()){clear();return;}
    const allowPinch=pinchEnabled();pinch=pinchStep(pinch,landmarks,allowPinch);
    const tip=fingerPoint(landmarks)??(pinch.count||pinch.closed?landmarks?.[8]:null);if(!tip){clear();notify('Kamera aktif · Luruskan telunjuk untuk memilih.');return;}
    const now=performance.now(),next=screenPoint(tip,innerWidth,innerHeight);
    point=point&&(pinch.count||pinch.closed)?point:point&&now-lastSeen<300?{x:point.x*.55+next.x*.45,y:point.y*.55+next.y*.45}:next;lastSeen=now;onActivity(point);canvas.dataset.pinch=String(pinch.closed);
    trail.push({...point,time:now});if(trail.length>14)trail.shift();canvas.dataset.tracking='true';
    if(selectedAt&&!pinch.closed&&Math.hypot(point.x-selectedAt.x,point.y-selectedAt.y)>=28)selectedAt=null;
    const button=document.elementFromPoint(point.x,point.y)?.closest('button');
    const control=button&&!button.disabled&&button.id!=='fullscreen'&&(!selectedAt||pinch.activate)?button:null,modelId=onPoint(point.x,point.y,false),target=selectedAt&&!pinch.activate?null:control??(modelId?'model:'+modelId:null);
    if(hovered!==control){hovered?.classList.remove('finger-hover');control?.classList.add('finger-hover');hovered=control;}
    dwell=pinch.count||pinch.closed?{target:null}:dwellStep(dwell,target,now);notify(pinch.closed?'Cubit terdeteksi · Buka jari sebelum memilih lagi.':selectedAt?(allowPinch?'Kamera aktif · Geser telunjuk atau cubit lagi untuk memilih.':'Kamera aktif · Geser telunjuk untuk memilih lagi.'):target?(allowPinch?'Kamera aktif · Tahan satu detik atau cubit untuk memilih.':'Kamera aktif · Tahan telunjuk satu detik untuk memilih.'):'Kamera aktif · Telunjuk terdeteksi.');
    if(target&&(dwell.activate||pinch.activate)){selectedAt={...point};if(control)control.click();else onPoint(point.x,point.y,true);}
  }
  function draw(now){
    context.clearRect(0,0,innerWidth,innerHeight);if(!point)return;
    if(!reduced.matches)for(let i=1;i<trail.length;i++){context.strokeStyle='rgba(237,189,119,'+(i/trail.length*.6)+')';context.lineWidth=1+i/trail.length*4;context.beginPath();context.moveTo(trail[i-1].x,trail[i-1].y);context.lineTo(trail[i].x,trail[i].y);context.stroke();}
    context.fillStyle='#edbd77';context.beginPath();context.arc(point.x,point.y,6,0,Math.PI*2);context.fill();context.strokeStyle='#f3f1e5';context.lineWidth=2;context.beginPath();context.arc(point.x,point.y,16,0,Math.PI*2);context.stroke();
    if(dwell.progress||pinch.closed){context.strokeStyle=pinch.closed?'#9dd7ba':'#edbd77';context.lineWidth=4;context.beginPath();context.arc(point.x,point.y,21,-Math.PI/2,-Math.PI/2+Math.PI*2*(pinch.closed?1:dwell.progress));context.stroke();}
    trail=trail.filter(p=>now-p.time<350);
  }
  function loop(now){
    if(stopped)return;
    const layer=[...document.querySelectorAll('dialog[open]')].at(-1)??document.body;if(canvas.parentElement!==layer){layer.append(canvas);clear(true);}
    if(blocked()||now-lastSeen>1200)clear();draw(now);
    if(ready&&!busy&&!blocked()&&!video.paused&&video.readyState>=2&&video.currentTime!==lastVideoTime&&now-lastFrame>=90){busy=true;lastVideoTime=video.currentTime;lastFrame=now;createImageBitmap(video).then(image=>{if(stopped)image.close();else worker.postMessage({type:'frame',image,timestamp:now},[image]);}).catch(()=>{busy=false;clear();notify('Kamera aktif · Bingkai belum terbaca. Coba aktifkan kembali.');});}
    frame=requestAnimationFrame(loop);
  }
  try {
    if(signal.aborted)throw new DOMException('Camera stopped','AbortError');notify('Kamera aktif · Menyiapkan pelacakan telunjuk…');
    await new Promise((resolve,reject)=>{rejectReady=reject;timer=setTimeout(()=>fail(new Error('Hand model loading timed out')),45000);worker.onerror=()=>fail(new Error('Hand tracking unavailable'));worker.onmessage=({data})=>{if(stopped)return;if(data.type==='ready'){clearTimeout(timer);ready=true;notify('Kamera aktif · Luruskan telunjuk untuk memilih.');resolve();}else if(data.type==='result'){busy=false;update(data.landmarks);}else fail(new Error(data.message||'Hand tracking unavailable'));};worker.postMessage({type:'init'});});
    frame=requestAnimationFrame(loop);return {stop};
  } catch(error){stop();throw error;}
}
