import * as T from './vendor/three/three.module.js';
import {topics,electrical} from './topics.js';

const colors={green:0x20594a,mint:0x9dd7ba,cream:0xe6e7d7,gold:0xedbd77,steel:0xa5bab2,dark:0x102d26,water:0x3e9b8b};
const material=(color,options={})=>new T.MeshStandardMaterial({color,roughness:.4,metalness:.1,...options});
function mesh(parent,geometry,mat,name,position=[0,0,0]) {
  const object=new T.Mesh(geometry,mat);object.name=name;object.position.set(...position);object.castShadow=true;object.receiveShadow=true;parent.add(object);return object;
}
function box(parent,size,mat,name,position) {return mesh(parent,new T.BoxGeometry(...size),mat,name,position);}
function cylinder(parent,radius,height,mat,name,position,segments=24) {return mesh(parent,new T.CylinderGeometry(radius,radius,height,segments),mat,name,position);}
function sphere(parent,radius,mat,name,position) {return mesh(parent,new T.SphereGeometry(radius,20,12),mat,name,position);}
function tube(parent,points,radius,mat,name) {
  return mesh(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),36,radius,8,false),mat,name);
}
function ring(parent,radius,tubeRadius,mat,name,position) {const object=mesh(parent,new T.TorusGeometry(radius,tubeRadius,8,48),mat,name,position);object.rotation.x=Math.PI/2;return object;}
function screen(parent,lines,width,height,position,name) {
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=Math.max(128,Math.round(512*height/width));
  const c=canvas.getContext('2d');c.fillStyle='#102d26';c.fillRect(0,0,512,canvas.height);c.fillStyle='#e6e7d7';c.textBaseline='middle';
  const lineHeight=(canvas.height-32)/lines.length;c.font=Math.floor(Math.min(68,lineHeight*.7))+'px "Plus Jakarta Sans", system-ui, sans-serif';
  lines.forEach((line,index)=>c.fillText(line,28,16+lineHeight*(index+.5),458));
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  return mesh(parent,new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map:texture}),name,position);
}
function support(parent,steel) {
  box(parent,[.8,.08,.65],steel,'Dudukan alat',[0,-.66,0]);
  cylinder(parent,.035,1.2,steel,'Tiang dudukan',[0,-.04,-.17]);
}

function probe(topic) {
  const root=new T.Group(),steel=material(colors.steel,{metalness:.7,roughness:.23}),black=material(colors.dark),accent=material(topic.type==='nitrogen'?colors.gold:colors.mint);
  cylinder(root,.082,1.12,steel,'Badan probe baja tahan karat',[0,.83,0]);
  cylinder(root,.135,.28,accent,'Kepala sensor',[0,1.52,0]);
  cylinder(root,.1,.14,black,'Penyambung kabel',[0,1.73,0]);
  ring(root,.09,.022,black,'Seal probe',[0,1.36,0]);
  tube(root,[[0,1.8,0],[0,2.05,0],[.3,2.16,0],[.6,2.16,-.1]],.022,black,'Kabel sensor');
  screen(root,[topic.name],.5,.17,[0,1.93,.07],'Label sensor');
  const tip=material(colors.cream,{metalness:.2}),gold=material(colors.gold);
  if(topic.id==='suhu') {
    cylinder(root,.055,.28,steel,'Elemen pengukur suhu',[0,.13,0]);sphere(root,.055,steel,'Ujung suhu',[0,-.01,0]);
  } else if(topic.id==='ph') {
    cylinder(root,.07,.23,material(colors.mint,{transparent:true,opacity:.6,roughness:.1}),'Pelindung elektrode',[0,.18,0]);
    sphere(root,.085,material(colors.cream,{transparent:true,opacity:.75,roughness:.12}),'Bulb elektrode pH',[0,.035,0]);
    cylinder(root,.023,.15,gold,'Elektrode di dalam bulb',[0,.13,0]);
  } else if(topic.id==='do') {
    cylinder(root,.105,.19,black,'Tutup sensor oksigen',[0,.18,0]);cylinder(root,.09,.025,gold,'Permukaan pengukur DO',[0,.072,0]);
  } else if(topic.id==='salinitas') {
    cylinder(root,.105,.1,black,'Dudukan elektrode salinitas',[0,.25,0]);
    for(const x of [-.055,.055])cylinder(root,.023,.26,steel,'Elektrode salinitas',[x,.1,0]);
  } else {
    cylinder(root,.11,.08,black,'Dudukan bagian ukur',[0,.25,0]);
    if(topic.id==='amonia') {
      cylinder(root,.08,.035,gold,'Permukaan ukur amonia',[0,.1,0]);
      for(let i=0;i<6;i++){const a=i*Math.PI/3;cylinder(root,.012,.19,steel,'Pelindung ujung',[Math.cos(a)*.09,.15,Math.sin(a)*.09]);}
    } else {
      for(const x of [-.08,.08])box(root,[.055,.22,.12],steel,'Pelindung area ukur',[x,.12,0]);
      const beam=cylinder(root,.018,.12,material(colors.gold,{transparent:true,opacity:.55}),'Ilustrasi lintasan ukur',[0,.1,0]);beam.rotation.z=Math.PI/2;
    }
    const molecule=new T.Group();molecule.name='Ilustrasi molekul';molecule.position.set(.55,.65,0);root.add(molecule);
    sphere(molecule,.1,gold,'Atom nitrogen',[0,0,0]);
    const count=topic.id==='nitrit'?2:3;
    for(let i=0;i<count;i++) {
      const a=i*Math.PI*2/count,point=[Math.cos(a)*.25,Math.sin(a)*.25,0];
      sphere(molecule,.075,tip,topic.id==='amonia'?'Atom hidrogen':'Atom oksigen',point);
      tube(molecule,[[0,0,0],point],.018,steel,'Ikatan molekul');
    }
    screen(root,[topic.formula],.45,.22,[.55,.23,.03],'Rumus senyawa');
    root.userData.molecule=molecule;
  }
  return root;
}

function logger() {
  const root=new T.Group(),cream=material(colors.cream),steel=material(colors.steel,{metalness:.7}),black=material(colors.dark);
  support(root,steel);box(root,[.95,1.12,.42],cream,'Rumah logger',[0,1.03,0]);
  box(root,[.84,.9,.035],material(colors.green),'Penutup logger',[0,1.04,.23]);
  screen(root,['EBII LOGGER','Sensor → data','Contoh  −65 dBm'],.7,.51,[0,1.17,.252],'Layar logger');
  for(const x of [-.35,.35])for(const y of [.64,1.43]){const screw=cylinder(root,.028,.035,steel,'Sekrup penutup',[x,y,.26],6);screw.rotation.x=Math.PI/2;}
  for(let i=0;i<5;i++)cylinder(root,.043,.15,black,'Port sensor',[-.3+i*.15,.41,0]);
  cylinder(root,.045,.1,steel,'Dudukan antena',[.32,1.66,0]);cylinder(root,.022,.92,black,'Antena jaringan',[.32,2.16,0]);sphere(root,.024,black,'Ujung antena',[.32,2.62,0]);
  const signals=[];
  for(let i=0;i<3;i++){const object=mesh(root,new T.TorusGeometry(.22+i*.15,.009,6,32,Math.PI*.8),material(colors.gold,{transparent:true,opacity:.6}),'Ilustrasi sinyal',[.32,2.23,0]);object.rotation.z=-Math.PI*.4;signals.push(object);}
  root.userData.signals=signals;return root;
}
function meter() {
  const root=new T.Group(),cream=material(colors.cream),steel=material(colors.steel,{metalness:.7}),black=material(colors.dark);
  support(root,steel);box(root,[1.04,1.3,.43],cream,'Rumah meter listrik',[0,1.0,0]);
  box(root,[.92,1.14,.035],material(colors.green),'Panel meter',[0,1.02,.235]);
  screen(root,electrical.map(([name,value,unit])=>(name==='Meter kumulatif'?'Meter':name)+'  '+value+' '+unit),.8,.84,[0,1.12,.258],'Enam pembacaan listrik');
  for(const x of [-.26,0,.26]){const button=cylinder(root,.05,.055,black,'Tombol meter',[x,.49,.27]);button.rotation.x=Math.PI/2;}
  for(let i=0;i<4;i++){box(root,[.13,.16,.2],cream,'Pelindung terminal',[-.3+i*.2,.29,0]);tube(root,[[-.3+i*.2,.25,0],[-.3+i*.2,.04,.05],[-.42+i*.27,-.22,.02]],.018,black,'Kabel meter');}
  return root;
}
function aerator() {
  const root=new T.Group(),cream=material(colors.cream),steel=material(colors.steel,{metalness:.65}),green=material(colors.green),gold=material(colors.gold);
  for(const z of [-.72,.72]) {
    const float=mesh(root,new T.CapsuleGeometry(.18,1.6,6,16),cream,'Pelampung aerator',[0,.23,z]);float.rotation.z=Math.PI/2;
    box(root,[.9,.065,.12],steel,'Rangka pelampung',[0,.48,z]);
  }
  for(const x of [-.34,.34])box(root,[.08,.12,1.55],steel,'Rangka penghubung',[x,.5,0]);
  box(root,[.53,.4,.45],green,'Motor aerator',[0,.82,0]);
  const motorCap=cylinder(root,.2,.12,steel,'Tutup motor',[.32,.82,0]);motorCap.rotation.z=Math.PI/2;
  const shaft=cylinder(root,.035,1.2,steel,'Poros kincir',[0,.51,0]);shaft.rotation.x=Math.PI/2;
  const rotors=[];
  for(const z of [-.4,.4]) {
    const rotor=new T.Group();rotor.name='Rakitan kincir';rotor.position.set(0,.51,z);root.add(rotor);rotors.push(rotor);
    const hub=cylinder(rotor,.11,.26,steel,'Hub kincir',[0,0,0]);hub.rotation.x=Math.PI/2;
    for(let i=0;i<8;i++){const a=i*Math.PI/4;const arm=box(rotor,[.35,.035,.06],steel,'Lengan kincir',[Math.cos(a)*.22,Math.sin(a)*.22,0]);arm.rotation.z=a;const blade=box(rotor,[.16,.25,.28],gold,'Bilah kincir',[Math.cos(a)*.4,Math.sin(a)*.4,0]);blade.rotation.z=a;}
  }
  tube(root,[[.2,1,0],[.4,1.2,-.1],[.8,1.1,-.3]],.022,material(colors.dark),'Kabel motor');
  root.userData.rotors=rotors;return root;
}
function brush() {
  const root=probe(topics.find(t=>t.id==='ph')),steel=material(colors.steel,{metalness:.65}),green=material(colors.green),gold=material(colors.gold);
  box(root,[.12,1,.14],steel,'Bracket brush',[.36,.95,0]);box(root,[.33,.33,.32],green,'Motor brush',[.36,.47,0]);
  screen(root,['Brush'],.32,.12,[.36,.48,.168],'Label brush');
  const pivot=cylinder(root,.1,.15,steel,'Poros gerak brush',[.36,.46,.22]);pivot.rotation.x=Math.PI/2;
  const arm=new T.Group();arm.name='Rakitan sikat';arm.position.set(.36,.46,.22);root.add(arm);
  tube(arm,[[0,0,0],[-.17,-.18,0],[-.36,-.27,-.14]],.027,steel,'Lengan brush');
  const head=box(arm,[.19,.11,.12],green,'Kepala brush',[-.36,-.27,-.14]);
  for(let x=0;x<5;x++)for(let z=0;z<3;z++)cylinder(arm,.008,.09,gold,'Bulu brush',[-.43+x*.035,-.365,-.19+z*.04],6);
  root.userData.brushArm=arm;root.userData.brushHead=head;return root;
}
function fish() {
  const root=new T.Group(),bodyMaterial=material(colors.mint,{roughness:.65}),dark=material(colors.dark),finMaterial=material(colors.cream,{side:T.DoubleSide});
  const body=sphere(root,1,bodyMaterial,'Badan nila',[0,0,0]);body.scale.set(.39,.17,.12);
  const tail=mesh(root,new T.ConeGeometry(.17,.25,3),finMaterial,'Sirip ekor',[-.41,0,0]);tail.rotation.z=Math.PI/2;tail.scale.z=.35;
  const finShape=new T.Shape();finShape.moveTo(-.21,0);finShape.lineTo(.05,.2);finShape.lineTo(.25,0);finShape.closePath();
  mesh(root,new T.ExtrudeGeometry(finShape,{depth:.018,bevelEnabled:false}),finMaterial,'Sirip punggung',[0,.1,0]);
  for(const z of [-.095,.095])sphere(root,.023,dark,'Mata nila',[.28,.055,z]);
  for(const x of [-.2,-.07,.06]){const stripe=ring(root,.145,.011,material(colors.green),'Pola tubuh nila',[x,0,0]);stripe.rotation.set(0,Math.PI/2,0);stripe.scale.x=.73;}
  root.userData.tail=tail;return root;
}

export function buildExhibit() {
  const root=new T.Group();root.name='Sistem budidaya nila EBII';
  const base=new T.Group();base.name='Kolam dan ikan nila';root.add(base);
  const wall=material(colors.green),rim=material(colors.mint,{metalness:.35}),ground=material(0x123e32,{roughness:.95});
  cylinder(base,3.02,.14,ground,'Landasan kolam',[0,-.82,0],64);
  cylinder(base,2.64,.1,wall,'Dasar kolam',[0,-.69,0],64);
  mesh(base,new T.CylinderGeometry(2.64,2.64,1.3,64,1,true,Math.PI*.28,Math.PI*1.44),material(colors.green,{side:T.DoubleSide}),'Dinding kolam dengan bukaan ilustrasi',[0,.01,0]);
  ring(base,2.64,.065,rim,'Bibir kolam',[0,.66,0]);ring(base,2.64,.045,rim,'Tepi dasar kolam',[0,-.63,0]);
  const water=mesh(base,new T.CylinderGeometry(2.53,2.53,1.12,64),material(colors.water,{transparent:true,opacity:.2,depthWrite:false,side:T.DoubleSide,roughness:.2}),'Air kolam',[0,-.04,0]);water.castShadow=false;water.renderOrder=2;
  const ripples=[];for(const r of [.55,1.25,2.05]){const ringMesh=ring(base,r,.009,material(colors.mint,{transparent:true,opacity:.42,depthWrite:false}),'Riak air',[0,.529,0]);ripples.push(ringMesh);}
  const fishes=[];for(let i=0;i<4;i++){const object=fish();base.add(object);fishes.push(object);}
  const bubbleGeometry=new T.SphereGeometry(.035,8,6),bubbleMaterial=material(colors.cream,{transparent:true,opacity:.55,depthWrite:false});
  const bubbles=new T.InstancedMesh(bubbleGeometry,bubbleMaterial,24);bubbles.name='Gelembung ilustrasi aerasi';base.add(bubbles);const dummy=new T.Object3D();
  const components=new Map(),probeTopics=topics.filter(t=>['temperature','ph','oxygen','salinity','nitrogen'].includes(t.type));
  probeTopics.forEach((topic,index)=>{const object=probe(topic);object.userData.topic=topic.id;object.name=topic.name;root.add(object);components.set(topic.id,{object,home:new T.Vector3(-1.5+index*.5,0,-1.28)});});
  for(const [id,object,position] of [['logger',logger(),[-3.3,0,-.5]],['energi',meter(),[3.3,0,-.5]],['aerator',aerator(),[1.05,0,.65]],['brush',brush(),[-1.25,0,.65]]]) {
    object.userData.topic=id;object.name=topics.find(t=>t.id===id).name;root.add(object);components.set(id,{object,home:new T.Vector3(...position)});
  }
  const packetMaterial=material(colors.gold,{emissive:colors.gold,emissiveIntensity:.25});
  const packet=sphere(root,.055,packetMaterial,'Ilustrasi paket pengukuran',[0,2.1,0]);packet.castShadow=false;
  const dirt=new T.Group();dirt.name='Ilustrasi kotoran pada probe';components.get('brush').object.add(dirt);
  const dirtMaterial=material(0x986335);for(let i=0;i<12;i++){const a=i*2.4;sphere(dirt,.025,dirtMaterial,'Bintik kotoran',[Math.cos(a)*.085,.06+(i%4)*.055,Math.sin(a)*.085]);}dirt.visible=false;
  let active='sistem';
  function select(id) {
    active=components.has(id)?id:'sistem';
    for(const [key,{object,home}] of components){object.visible=active==='sistem'||key===active;object.position.copy(active==='sistem'?home:new T.Vector3(0,0,0));}
    packet.visible=active==='sistem'||['logger',...probeTopics.map(t=>t.id)].includes(active);
    return active==='sistem'?root:components.get(active).object;
  }
  function update(time,step,experience={}) {
    const {scenario,progress=0,inspecting=false}=experience,air=scenario!=='aerasi'||progress>0,link=scenario!=='sinyal'||progress>0;
    base.visible=!inspecting;
    bubbles.visible=air;dirt.visible=scenario==='kotor'&&progress<1;dirt.scale.setScalar(1-progress*.8);
    fishes.forEach((object,index)=>{const a=time*.19+index*Math.PI/2;object.position.set(Math.cos(a)*(1.3+index*.13),-.13+Math.sin(a*1.7)*.08,Math.sin(a)*1.5);object.rotation.y=-a-Math.PI/2;object.userData.tail.rotation.y=Math.sin(time*4+index)*.18;});
    ripples.forEach((object,index)=>{const scale=1+Math.sin(time*.9+index)*.035;object.scale.set(scale,scale,1);});
    for(let i=0;i<24;i++){const t=(time*.16+i/24)%1;dummy.position.set(.95+Math.sin(i*7)*.42,-.51+t*1.08,.55+Math.cos(i*3)*.35);dummy.scale.setScalar(.5+t*.7);dummy.updateMatrix();bubbles.setMatrixAt(i,dummy.matrix);}bubbles.instanceMatrix.needsUpdate=true;
    for(const {object} of components.values()) {
      object.userData.rotors?.forEach(rotor=>{if(!inspecting)rotor.rotation.z=air?-time*2.8:0;});
      if(object.userData.brushArm&&!inspecting)object.userData.brushArm.rotation.z=scenario==='kotor'?(progress>0&&progress<1?Math.sin(progress*Math.PI*8)*.32:0):Math.sin(time*1.4)*.32;
      if(object.userData.molecule&&!inspecting)object.userData.molecule.rotation.y=time*.28;
      object.userData.signals?.forEach((signal,index)=>{signal.visible=link;signal.material.opacity=.2+(Math.sin(time*2-index)+1)*.25;});
    }
    const t=(time*.3)%1;
    packet.position.set(active==='sistem'?-1.5-t*1.8:.6*t,2.16+Math.sin(t*Math.PI)*.15,active==='sistem'?-1.28+t*.78:0);
    packet.material.emissiveIntensity=step===1?.8:.2;
    packet.visible=!inspecting&&link&&(active==='sistem'||active==='logger'||probeTopics.some(topic=>topic.id===active));
  }
  select('sistem');update(0,0);
  return {root,components,select,update,base};
}

export function disposeModel(root) {
  const geometries=new Set(),materials=new Set(),textures=new Set();
  root.traverse(object=>{if(object.geometry)geometries.add(object.geometry);for(const mat of Array.isArray(object.material)?object.material:object.material?[object.material]:[]){materials.add(mat);for(const value of Object.values(mat))if(value?.isTexture)textures.add(value);}});
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
}
