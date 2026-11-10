import * as T from './vendor/three/three.module.js';
import {buildExhibit,disposeModel} from './models-3d.js?v=font-1';
import {groupParts} from './parts-3d.js?v=interactive-1';

export function createScene(canvas,{onSelect,onInteract,onPart,onStatus,onHotspots=()=>{},onPartSelect=()=>{}}) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setClearColor(0x082b23,0);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.3;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.05,120),model=buildExhibit();scene.add(model.root);
  const parts=groupParts(model.components),highlight=new T.BoxHelper(new T.Object3D(),0xedbd77);highlight.visible=false;highlight.material.depthTest=false;scene.add(highlight);
  scene.add(new T.HemisphereLight(0xeaf2e5,0x15372b,2.5));
  const key=new T.DirectionalLight(0xfff0d5,4);key.position.set(4,8,5);key.castShadow=true;key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.1,far:25});key.shadow.normalBias=.025;scene.add(key);
  const fill=new T.DirectionalLight(0xa4dbc4,2);fill.position.set(-5,3,-4);scene.add(fill);
  const raycaster=new T.Raycaster(),ndc=new T.Vector2(),center=new T.Vector3(),size=new T.Vector3(),bounds=new T.Box3();
  const marker=new T.Mesh(new T.SphereGeometry(.04,12,8),new T.MeshBasicMaterial({color:0xedbd77}));marker.name='Titik sentuhan pada permukaan model';marker.visible=false;scene.add(marker);
  let azimuth=.55,elevation=.48,distance=12,fitDistance=12,target=new T.Vector3(0,.6,0),focus=model.root,width=0,height=0,disposed=false,contextLost=false,selected='sistem',frames=0;
  const pointers=new Map();let gesture=null,exploded=false,spread=0,selectedPart=null,hotspots=false,experience={},lastTransition=performance.now(),dirty=true,lastTime=-1,lastStep=-1;
  function pose(){dirty=true;camera.position.set(target.x+distance*Math.sin(azimuth)*Math.cos(elevation),target.y+distance*Math.sin(elevation),target.z+distance*Math.cos(azimuth)*Math.cos(elevation));camera.lookAt(target);camera.updateMatrixWorld();}
  function fit(reset=true) {
    bounds.setFromObject(focus);bounds.getSize(size);bounds.getCenter(center);target.copy(center);
    const tangent=Math.tan(T.MathUtils.degToRad(camera.fov/2)),back=new T.Vector3(Math.sin(azimuth)*Math.cos(elevation),Math.sin(elevation),Math.cos(azimuth)*Math.cos(elevation)),right=new T.Vector3(Math.cos(azimuth),0,-Math.sin(azimuth)),up=new T.Vector3().crossVectors(back,right);fitDistance=0;
    for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){const corner=new T.Vector3(x*size.x/2,y*size.y/2,z*size.z/2);fitDistance=Math.max(fitDistance,corner.dot(back)+Math.max(Math.abs(corner.dot(up))/tangent,Math.abs(corner.dot(right))/(tangent*camera.aspect))*1.2);}
    fitDistance=Math.max(2.7,fitDistance);if(reset)distance=fitDistance;
    distance=T.MathUtils.clamp(distance,fitDistance*.48,fitDistance*2.2);pose();
  }
  function resize() {
    const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
    if(rect.width!==width||rect.height!==height){width=rect.width;height=rect.height;renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();fit();}
  }
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  function pick(x,y,select=false) {
    dirty=true;
    const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
    ndc.set((x-rect.left)/rect.width*2-1,-(y-rect.top)/rect.height*2+1);raycaster.setFromCamera(ndc,camera);
    const targets=[];for(const {object} of model.components.values())if(object.visible)targets.push(object);
    const hit=raycaster.intersectObjects(targets,true)[0];
    if(!hit){marker.visible=false;return;}
    marker.position.copy(hit.point).addScaledVector(raycaster.ray.direction,-.025);marker.visible=true;
    onPart(hit.object.name);
    let owner=hit.object,part=hit.object;while(owner&&!owner.userData.topic)owner=owner.parent;while(part&&!part.userData.part)part=part.parent;
    if(select&&owner?.userData.topic){if(selected==='sistem')onSelect(owner.userData.topic);else if(part?.userData.part)focusPart(part.userData.part);}
    return selected==='sistem'?owner?.userData.topic??null:part?'part:'+part.userData.part:null;
  }
  function point(event){return {x:event.clientX,y:event.clientY};}
  function pointerDown(event) {
    if(event.button!==0 && event.pointerType!=='touch')return;
    onInteract();canvas.focus({preventScroll:true});canvas.setPointerCapture(event.pointerId);pointers.set(event.pointerId,point(event));
    const values=[...pointers.values()];gesture=values.length===1?{start:point(event),last:point(event),moved:false}:{span:Math.hypot(values[0].x-values[1].x,values[0].y-values[1].y),moved:true};
    pick(event.clientX,event.clientY);
  }
  function pointerMove(event) {
    if(!pointers.has(event.pointerId)){if(event.pointerType==='mouse')pick(event.clientX,event.clientY);return;}
    pointers.set(event.pointerId,point(event));const values=[...pointers.values()];
    if(values.length>=2) {
      const span=Math.hypot(values[0].x-values[1].x,values[0].y-values[1].y);
      if(gesture?.span>1)distance=T.MathUtils.clamp(distance*gesture.span/Math.max(1,span),fitDistance*.48,fitDistance*2.2);
      gesture={span,moved:true};marker.visible=false;
    } else if(gesture?.last) {
      const dx=event.clientX-gesture.last.x,dy=event.clientY-gesture.last.y;
      if(Math.hypot(event.clientX-gesture.start.x,event.clientY-gesture.start.y)>7)gesture.moved=true;
      azimuth-=dx*.007;elevation=T.MathUtils.clamp(elevation+dy*.005,-.1,1.25);gesture.last=point(event);pick(event.clientX,event.clientY);
    }
    pose();
  }
  function pointerEnd(event) {
    dirty=true;
    const tapped=pointers.size===1&&gesture&&!gesture.moved&&event.type==='pointerup';pointers.delete(event.pointerId);
    if(tapped)pick(event.clientX,event.clientY,true);
    if(canvas.hasPointerCapture(event.pointerId))canvas.releasePointerCapture(event.pointerId);
    if(pointers.size===1){const remaining=[...pointers.values()][0];gesture={start:remaining,last:remaining,moved:true};}else gesture=null;
    marker.visible=false;
  }
  function wheel(event){event.preventDefault();onInteract();distance=T.MathUtils.clamp(distance*Math.exp(T.MathUtils.clamp(event.deltaY,-120,120)*.002),fitDistance*.48,fitDistance*2.2);pose();}
  function keyboard(event){if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','0'].includes(event.key)){event.preventDefault();event.stopPropagation();onInteract();if(event.key==='ArrowLeft')azimuth-=.15;if(event.key==='ArrowRight')azimuth+=.15;if(event.key==='ArrowUp')elevation=Math.min(1.25,elevation+.1);if(event.key==='ArrowDown')elevation=Math.max(-.1,elevation-.1);if(event.key==='+'||event.key==='=')zoom(.85);if(event.key==='-')zoom(1.15);if(event.key==='0')reset();pose();}}
  function reset(){azimuth=.55;elevation=.48;fit();marker.visible=false;}
  function focusPart(id){
    const part=parts.get(selected)?.find(part=>part.id===id);if(!part)return;
    selectedPart=part;focus=part.group;focus.updateWorldMatrix(true,true);reset();highlight.setFromObject(part.group);highlight.visible=true;onPartSelect(part);onPart(part.label);
  }
  function layout(factor){for(const [id,list] of parts)for(const part of list)part.group.position.copy(part.offset).multiplyScalar(id===selected?factor:0);model.root.updateMatrixWorld(true);}
  function setExploded(value){
    exploded=value;selectedPart=null;highlight.visible=false;focus=model.components.get(selected)?.object??model.root;
    layout(value?1:0);reset();if(matchMedia('(prefers-reduced-motion: reduce)').matches)spread=value?1:0;layout(spread);lastTransition=performance.now();
  }
  function zoom(factor){distance=T.MathUtils.clamp(distance*factor,fitDistance*.48,fitDistance*2.2);pose();}
  function lost(event){event.preventDefault();contextLost=true;canvas.dataset.ready='false';onStatus('Tampilan 3D terhenti. Tunggu pemulihan grafis atau muat ulang halaman.',true);}
  function restored(){contextLost=false;dirty=true;canvas.dataset.ready='true';onStatus('Tampilan 3D pulih. Model dapat digunakan kembali.',false);}
  function leave(){if(!pointers.size&&marker.visible){marker.visible=false;dirty=true;}}
  const listeners=[['pointerdown',pointerDown],['pointermove',pointerMove],['pointerup',pointerEnd],['pointercancel',pointerEnd],['lostpointercapture',pointerEnd],['pointerleave',leave],['wheel',wheel,{passive:false}],['keydown',keyboard],['webglcontextlost',lost],['webglcontextrestored',restored]];
  for(const [name,handler,options] of listeners)canvas.addEventListener(name,handler,options);
  canvas.dataset.ready='true';canvas.dataset.renderer='Three.js r187';resize();fit();
  return {
    select(id){selected=id;selectedPart=null;highlight.visible=false;exploded=false;spread=0;layout(0);focus=model.select(id);reset();canvas.dataset.model=id;onPart('Pilih bagian model untuk melihat namanya.');},
    draw(time,step){
      if(disposed||contextLost||!width||!height)return;
      const transitioning=spread!==Number(exploded);if(!dirty&&!transitioning&&time===lastTime&&step===lastStep)return;
      const now=performance.now(),amount=Math.min(1,(now-lastTransition)/450);lastTransition=now;if(transitioning){spread+=Math.sign(Number(exploded)-spread)*Math.min(Math.abs(Number(exploded)-spread),amount);layout(spread);}
      model.update(time,step,{...experience,inspecting:exploded||spread>0||Boolean(selectedPart)});if(selectedPart)highlight.setFromObject(selectedPart.group);
      const rect=canvas.getBoundingClientRect();onHotspots(hotspots?(parts.get(selected)??[]).map((part,index)=>{const p=part.group.localToWorld(part.anchor.clone()).project(camera);return {id:part.id,label:part.label,number:index+1,x:(p.x+1)*rect.width/2,y:(1-p.y)*rect.height/2,visible:p.z>-1&&p.z<1};}):[]);
      renderer.render(scene,camera);dirty=false;lastTime=time;lastStep=step;canvas.dataset.frames=String(++frames);canvas.dataset.exploded=String(exploded);canvas.dataset.part=selectedPart?.id??'';
    },
    parts(){return parts.get(selected)??[];},focusPart,setExploded,setHotspots(value){if(hotspots!==value)dirty=true;hotspots=value;},setExperience(value){if(experience.scenario!==value.scenario||experience.progress!==value.progress)dirty=true;experience=value;},
    clearPart(){selectedPart=null;highlight.visible=false;focus=model.components.get(selected)?.object??model.root;reset();},
    reset,zoom,point:pick,clearPointer(){if(marker.visible){marker.visible=false;dirty=true;}},
    dispose(){if(disposed)return;disposed=true;observer.disconnect();for(const [name,handler,options] of listeners)canvas.removeEventListener(name,handler,options);disposeModel(model.root);highlight.geometry.dispose();highlight.material.dispose();marker.geometry.dispose();marker.material.dispose();renderer.dispose();renderer.forceContextLoss();},
    snapshot(){return {selected,exploded,spread,part:selectedPart?.id??null,azimuth,elevation,distance,fitDistance,target:target.toArray(),meshes:renderer.info.render.calls,triangles:renderer.info.render.triangles};}
  };
}
