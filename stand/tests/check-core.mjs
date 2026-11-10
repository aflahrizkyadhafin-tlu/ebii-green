import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three/three.module.js';
import {topics,electrical} from '../topics.js';
import {buildExhibit,disposeModel} from '../models-3d.js';
let checks=0;const check=(value,reason)=>{assert(value,reason);checks++;};
const labels=[];globalThis.document={createElement:type=>{assert.equal(type,'canvas');return {width:0,height:0,getContext:()=>({fillRect(){},fillText(text){labels.push(text);}})};}};
const model=buildExhibit();
check(topics.length===12&&new Set(topics.map(t=>t.id)).size===12,'Twelve distinct guides');
check(model.components.size===11,'All seven sensors and four supporting devices have generated models');
for(const topic of topics){const selected=model.select(topic.id);selected.updateWorldMatrix(true,true);const bounds=new T.Box3().setFromObject(selected),size=bounds.getSize(new T.Vector3());let meshes=0;selected.traverse(o=>{if(o.isMesh)meshes++;});check(meshes>=8,'Actual multi-part mesh model: '+topic.id);check([size.x,size.y,size.z].every(n=>Number.isFinite(n)&&n>.1),'Model has volume and finite bounds: '+topic.id);if(topic.id!=='sistem')check([...model.components.values()].filter(c=>c.object.visible).length===1,'Close-up isolates the requested equipment: '+topic.id);}
model.select('sistem');check([...model.components.values()].every(c=>c.object.visible),'Overview displays all equipment');
const geometries=new Set(),materials=new Set();let triangles=0;
model.root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);});
for(const geometry of geometries){const positions=geometry.getAttribute('position');check(positions&&Array.from(positions.array).every(Number.isFinite),'Geometry contains only finite vertices');triangles+=(geometry.index?.count??positions.count)/3;}
check(triangles>1000&&triangles<200000,'Geometry complexity stays bounded');
check(labels.some(label=>label.includes('Frekuensi')&&label.includes('50'))&&labels.some(label=>label.includes('125,5')),'3D meter includes frequency and cumulative energy');
check(electrical.length===6,'All six electrical quantities are explained');
const rotor=model.components.get('aerator').object.userData.rotors[0],arm=model.components.get('brush').object.userData.brushArm;
model.update(0,0);const before=[rotor.rotation.z,arm.rotation.z];model.update(2,1);check(rotor.rotation.z!==before[0]&&arm.rotation.z!==before[1],'Aerator and brush have actual articulated motion');
model.update(2,1);check(rotor.rotation.z===-5.6,'Motion is deterministic for the same simulation time');
let disposed=0;geometries.forEach(g=>g.addEventListener('dispose',()=>disposed++));disposeModel(model.root);check(disposed===geometries.size,'All unique model geometries are disposed');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),app=readFileSync(new URL('../stand.js',import.meta.url),'utf8'),view=readFileSync(new URL('../scene-3d.js',import.meta.url),'utf8');
check(!/getUserMedia|mediaDevices|HandLandmarker|TensorFlow|<video|camera-panel/.test(html+app+view),'No camera or hand inference is used');
check(html.includes('Browser tidak membedakan telunjuk')&&html.includes('bukan data kolam'),'Touch capability and example data are described honestly');
check(!/api\/|gemini|apiKey|Bearer|fetch\(/i.test(app+view),'No device, bot or external inference API calls');
console.log(JSON.stringify({status:'passed',checks,models:12,unique_geometries:geometries.size,triangles:Math.round(triangles),scope:'volumetric models, component selection, animation, disposal, camera-free frontend'}));
