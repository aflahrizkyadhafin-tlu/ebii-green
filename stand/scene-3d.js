import * as T from './vendor/three/three.module.js';
import {buildExhibit,disposeModel} from './models-3d.js';

export function createScene(canvas,{onSelect,onInteract,onPart,onStatus}) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setClearColor(0x082b23,0);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.3;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.05,120),model=buildExhibit();scene.add(model.root);
  scene.add(new T.HemisphereLight(0xeaf2e5,0x15372b,2.5));
  const key=new T.DirectionalLight(0xfff0d5,4);key.position.set(4,8,5);key.castShadow=true;key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.1,far:25});key.shadow.normalBias=.025;scene.add(key);
  const fill=new T.DirectionalLight(0xa4dbc4,2);fill.position.set(-5,3,-4);scene.add(fill);
  const raycaster=new T.Raycaster(),ndc=new T.Vector2(),center=new T.Vector3(),size=new T.Vector3(),bounds=new T.Box3();
  const marker=new T.Mesh(new T.SphereGeometry(.04,12,8),new T.MeshBasicMaterial({color:0xedbd77}));marker.name='Titik sentuhan pada permukaan model';marker.visible=false;scene.add(marker);
  let azimuth=.55,elevation=.48,distance=12,fitDistance=12,target=new T.Vector3(0,.6,0),focus=model.root,width=0,height=0,disposed=false,contextLost=false,selected='sistem',frames=0;
  const pointers=new Map();let gesture=null;
  function pose(){camera.position.set(target.x+distance*Math.sin(azimuth)*Math.cos(elevation),target.y+distance*Math.sin(elevation),target.z+distance*Math.cos(azimuth)*Math.cos(elevation));camera.lookAt(target);camera.updateMatrixWorld();}
  function fit(reset=true) {
    bounds.setFromObject(focus);bounds.getSize(size);bounds.getCenter(center);target.copy(center);
    const tangent=Math.tan(T.MathUtils.degToRad(camera.fov/2));fitDistance=Math.max(size.y/2/tangent,size.x/2/(tangent*camera.aspect),size.z/2/tangent)*1.28;
    fitDistance=Math.max(2.7,fitDistance);if(reset)distance=fitDistance;
    distance=T.MathUtils.clamp(distance,fitDistance*.48,fitDistance*2.2);pose();
  }
  function resize() {
    const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
    if(rect.width!==width||rect.height!==height){width=rect.width;height=rect.height;renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();fit();}
  }
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  function pick(x,y,select=false) {
    const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
    ndc.set((x-rect.left)/rect.width*2-1,-(y-rect.top)/rect.height*2+1);raycaster.setFromCamera(ndc,camera);
    const targets=[];for(const {object} of model.components.values())if(object.visible)targets.push(object);
    const hit=raycaster.intersectObjects(targets,true)[0];
    if(!hit){marker.visible=false;return;}
    marker.position.copy(hit.point).addScaledVector(raycaster.ray.direction,-.025);marker.visible=true;
    onPart(hit.object.name);
    let owner=hit.object;while(owner&&!owner.userData.topic)owner=owner.parent;
    if(select&&owner?.userData.topic)onSelect(owner.userData.topic);
    return owner?.userData.topic??null;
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
    const tapped=pointers.size===1&&gesture&&!gesture.moved&&event.type==='pointerup';pointers.delete(event.pointerId);
    if(tapped)pick(event.clientX,event.clientY,true);
    if(canvas.hasPointerCapture(event.pointerId))canvas.releasePointerCapture(event.pointerId);
    if(pointers.size===1){const remaining=[...pointers.values()][0];gesture={start:remaining,last:remaining,moved:true};}else gesture=null;
    marker.visible=false;
  }
  function wheel(event){event.preventDefault();onInteract();distance=T.MathUtils.clamp(distance*Math.exp(T.MathUtils.clamp(event.deltaY,-120,120)*.002),fitDistance*.48,fitDistance*2.2);pose();}
  function keyboard(event){if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','0'].includes(event.key)){event.preventDefault();event.stopPropagation();onInteract();if(event.key==='ArrowLeft')azimuth-=.15;if(event.key==='ArrowRight')azimuth+=.15;if(event.key==='ArrowUp')elevation=Math.min(1.25,elevation+.1);if(event.key==='ArrowDown')elevation=Math.max(-.1,elevation-.1);if(event.key==='+'||event.key==='=')zoom(.85);if(event.key==='-')zoom(1.15);if(event.key==='0')reset();pose();}}
  function reset(){azimuth=.55;elevation=.48;fit();marker.visible=false;}
  function zoom(factor){distance=T.MathUtils.clamp(distance*factor,fitDistance*.48,fitDistance*2.2);pose();}
  function lost(event){event.preventDefault();contextLost=true;canvas.dataset.ready='false';onStatus('Tampilan 3D terhenti. Tunggu pemulihan grafis atau muat ulang halaman.',true);}
  function restored(){contextLost=false;canvas.dataset.ready='true';onStatus('Tampilan 3D pulih. Model dapat digunakan kembali.',false);}
  function leave(){if(!pointers.size)marker.visible=false;}
  const listeners=[['pointerdown',pointerDown],['pointermove',pointerMove],['pointerup',pointerEnd],['pointercancel',pointerEnd],['lostpointercapture',pointerEnd],['pointerleave',leave],['wheel',wheel,{passive:false}],['keydown',keyboard],['webglcontextlost',lost],['webglcontextrestored',restored]];
  for(const [name,handler,options] of listeners)canvas.addEventListener(name,handler,options);
  canvas.dataset.ready='true';canvas.dataset.renderer='Three.js r187';resize();fit();
  return {
    select(id){selected=id;focus=model.select(id);reset();canvas.dataset.model=id;onPart('Pilih bagian model untuk melihat namanya.');},
    draw(time,step){if(disposed||contextLost||!width||!height)return;model.update(time,step);renderer.render(scene,camera);canvas.dataset.frames=String(++frames);},
    reset,zoom,point:pick,clearPointer(){marker.visible=false;},
    dispose(){if(disposed)return;disposed=true;observer.disconnect();for(const [name,handler,options] of listeners)canvas.removeEventListener(name,handler,options);disposeModel(model.root);marker.geometry.dispose();marker.material.dispose();renderer.dispose();renderer.forceContextLoss();},
    snapshot(){return {selected,azimuth,elevation,distance,fitDistance,target:target.toArray(),meshes:renderer.info.render.calls,triangles:renderer.info.render.triangles};}
  };
}
