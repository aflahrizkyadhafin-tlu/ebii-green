import assert from 'node:assert/strict';
import {buildExhibit,disposeModel} from '../models-3d.js';
import {groupParts} from '../parts-3d.js';
import {scenarios,scenarioProgress,tourStops,kioskPhase} from '../experiences.js';
import {pinchStep} from '../hand-pointer.js';
import * as T from '../vendor/three/three.module.js';
let checks=0;const check=(value,message)=>{assert(value,message);checks++;};
globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})};
const model=buildExhibit(),parts=groupParts(model.components);let total=0;
for(const [id,list] of parts){
  check(list.length>=3&&list.length<=6,'Meaningful component groups: '+id);total+=list.length;
  check(model.components.get(id).object.children.every(child=>child.userData.part),'Every model child belongs to an identified group: '+id);
  for(const part of list){check(part.anchor.toArray().every(Number.isFinite),'Finite local hotspot anchor');check(part.group.children.length>0&&part.description.length>40,'Part has geometry and contextual explanation');}
  model.select(id);const initial=new T.Box3().setFromObject(model.components.get(id).object).clone();for(const part of list)part.group.position.copy(part.offset);
  const spread=new T.Box3().setFromObject(model.components.get(id).object);check(!spread.equals(initial),'Exploded offsets actually alter geometry bounds: '+id);
  for(const part of list)part.group.position.set(0,0,0);check(new T.Box3().setFromObject(model.components.get(id).object).equals(initial),'Reassembly exactly restores bounds: '+id);
}
const rotor=model.components.get('aerator').object.userData.rotors[0],arm=model.components.get('brush').object.userData.brushArm;
model.update(1,0);const pose=[rotor.rotation.z,arm.rotation.z];model.update(7,0,{inspecting:true});check(rotor.rotation.z===pose[0]&&arm.rotation.z===pose[1],'Inspecting parts freezes articulated assemblies');
model.update(8,0,{scenario:'aerasi',progress:0});check(!model.base.getObjectByName('Gelembung ilustrasi aerasi').visible&&rotor.rotation.z===0,'Stopped aeration removes bubbles and stops the rotor');
model.update(9,0,{scenario:'aerasi',progress:1});check(model.base.getObjectByName('Gelembung ilustrasi aerasi').visible&&rotor.rotation.z!==0,'Aeration response restores matching animation');
model.select('logger');model.update(10,0,{scenario:'sinyal',progress:0});check(!model.root.getObjectByName('Ilustrasi paket pengukuran').visible&&model.components.get('logger').object.userData.signals.every(s=>!s.visible),'Disconnected scenario stops packet and all signal rings');
model.update(11,0,{scenario:'sinyal',progress:1});check(model.root.getObjectByName('Ilustrasi paket pengukuran').visible&&model.components.get('logger').object.userData.signals.every(s=>s.visible),'Reconnect restores packet and all signal rings');
model.update(11,0,{scenario:'sinyal',progress:0});model.update(11,0);check(model.root.getObjectByName('Ilustrasi paket pengukuran').visible,'Leaving a disconnected scenario restores the ordinary illustration');
const dirt=model.root.getObjectByName('Ilustrasi kotoran pada probe');model.update(12,0,{scenario:'kotor',progress:0});check(dirt.visible,'Dirty sensor has visible dirt');model.update(13,0,{scenario:'kotor',progress:.5});check(dirt.visible&&dirt.scale.x<1,'Cleaning shrinks illustrative dirt');model.update(14,0,{scenario:'kotor',progress:1});check(!dirt.visible&&arm.rotation.z===0,'Completed cleaning hides dirt and stops the brush');
check(scenarios.length===3&&!JSON.stringify(scenarios).includes('quiz'),'Three scenarios and no quiz');
for(const scenario of scenarios){check(scenarioProgress({...scenario,startedAt:null},20)===0,'Scenario does not run before action');check(scenarioProgress({...scenario,startedAt:10},9)===0,'Scenario progress is clamped before its start');check(scenarioProgress({...scenario,startedAt:10},99)===1,'Scenario progress is bounded');}
check(scenarioProgress(null,10)===0&&scenarioProgress({id:'kotor',startedAt:10},11.5)===.5,'Cleaning lasts three simulation seconds');
check(tourStops.length===7&&tourStops.every(stop=>stop.text.length>100&&stop.duration>=16000),'Seven narrated stops have readable duration and captions');
for(const [now,enabled,suspended,expected] of [[59999,true,false,'active'],[60000,true,false,'warning'],[79999,true,false,'warning'],[80000,true,false,'reset'],[90000,false,false,'active'],[90000,true,true,'active']])check(kioskPhase(now,0,enabled,suspended)===expected,'Idle warning boundary or suspension: '+now+'/'+enabled+'/'+suspended);
check(kioskPhase(80000,70000,true,false)==='active','Any later activity extends the full idle period');
const hand=Array.from({length:21},()=>({x:.5,y:.6}));hand[0]={x:.5,y:.85};hand[9]={x:.5,y:.6};hand[5]={x:.4,y:.6};hand[17]={x:.6,y:.6};hand[8]={x:.5,y:.3};hand[4]={x:.75,y:.3};
let pinch=pinchStep({},hand);check(pinch.armed&&!pinch.activate,'Open hand arms pinch without selecting');hand[4]={x:.51,y:.3};pinch=pinchStep(pinch,hand);check(!pinch.activate&&!pinch.closed,'Single noisy closed frame does not click');pinch=pinchStep(pinch,hand);check(pinch.activate&&pinch.closed,'Two closed frames activate once');pinch=pinchStep(pinch,hand);check(!pinch.activate,'Held pinch never repeats');
hand[4]={x:.59,y:.3};pinch=pinchStep(pinch,hand);check(pinch.closed&&!pinch.activate,'Hysteresis avoids flicker between press and release');hand[4]={x:.7,y:.3};pinch=pinchStep(pinch,hand);check(!pinch.closed&&pinch.armed,'Full release rearms pinch');hand[4]={x:.51,y:.3};pinch=pinchStep(pinch,hand);pinch=pinchStep(pinch,hand);check(pinch.activate,'Release permits the next deliberate pinch');
pinch=pinchStep({},hand);pinch=pinchStep(pinch,hand);check(!pinch.activate,'An already pinched hand entering the frame never clicks');
for(const invalid of [null,[],Array(21).fill({x:NaN,y:0}),Array(21).fill({x:0,y:0})])check(!pinchStep({armed:true},invalid).activate,'Invalid landmarks cannot select');check(!pinchStep({armed:true},hand,false).activate,'Disabling pinch preserves dwell-only selection');
hand[8].x=-.1;check(!pinchStep({armed:true,count:1},hand).activate,'A fingertip outside the camera frame cannot pinch-select an edge control');
disposeModel(model.root);console.log(JSON.stringify({status:'passed',checks,part_groups:total,scenarios:3,tour_stops:7,scope:'parts, reassembly, synchronized scenarios, tour content, idle boundaries, pinch validation and hysteresis'}));
