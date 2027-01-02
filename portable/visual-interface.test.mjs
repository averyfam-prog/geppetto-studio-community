import test from 'node:test';
import assert from 'node:assert/strict';
import {inflateSync} from 'node:zlib';
import {visionCheck} from './mcp.mjs';
import {starterAdvice} from './project.mjs';
import {analyze} from './scene.mjs';
import {settings} from './inspect.mjs';
import {Scene,Mesh,MeshBasicMaterial,PerspectiveCamera,BoxGeometry,SphereGeometry,BackSide} from 'three';
import {flight,chase} from '../assets/controls.js';
import {creature} from '../assets/creature.js';
import {scenery} from '../assets/scenery.js';
import {contract} from './contracts.mjs';

test('vision answers must match the current transport and cannot be reused',()=>{
  const a=visionCheck(),b=visionCheck();
  const png=Buffer.from(a.call().png,'base64');
  const i=png.indexOf('IDAT');
  const raw=inflateSync(png.subarray(i+4,i+4+png.readUInt32BE(i-4)));
  const answer=[0,1,2,3,4].map(x=>{
    const p=50*1501+1+(x*100+50)*3;
    return {'235,20,20':'red','20,50,240':'blue','10,190,35':'green','255,225,0':'yellow'}[raw.subarray(p,p+3).join(',')];
  }).join(' ');
  assert.equal(b.call({answer}).verified,false);
  assert.equal(a.call({answer}).verified,true);
  assert.equal(a.status(),true);
  assert.equal(a.call({answer}).verified,false);
});
test('detect clipped sky, two overlapping focal actors and repaired framing',()=>{
  const scene=new Scene(),camera=new PerspectiveCamera(55,16/9,.05,1000);
  camera.position.z=8;
  const sky=new Mesh(new SphereGeometry(4000),new MeshBasicMaterial({side:BackSide}));
  scene.add(sky);
  function actor(name){
    const a=new Mesh(new BoxGeometry(),new MeshBasicMaterial());
    a.name=name;a.userData.studioFocus=true;scene.add(a);return a;
  }
  actor('player');const other=actor('companion');
  const view=()=>analyze(scene,camera,settings({}));
  const r=view();
  assert.equal(r.coverage.focus,2);
  assert.ok(r.issues.some(i=>i.code==='skyBeyondFar'));
  assert.ok(r.visibility.some(i=>i.code==='focus-overlap'));
  sky.scale.setScalar(.1);other.position.x=3;
  assert.equal(view().issues.length,0);
  assert.equal(view().visibility.length,0);
  other.position.x=7.3;
  assert.equal(view().targets.companion.framed,false);
});
test('starter advice stays advisory and identifies prebuilt alternatives',()=>{
  for(const key of ['world','voyage','race','story','skirmish'])assert.equal(starterAdvice(key,'Studio.start(()=>{})').length,1);
  assert.deepEqual(starterAdvice('world','Studio.start(()=>Assets.world("swiss-alps"))'),[]);
  assert.deepEqual(starterAdvice('voyage','Studio.voyage({})'),[]);
});
test('flight, camera and scenery example patterns execute',()=>{
  const ship={x:0,y:10,z:0,yaw:0,speed:8},camera=new PerspectiveCamera();
  const pilot=flight(),follow=chase(camera);
  pilot.step(ship,new Set(),1/60,{floor:()=>9});
  follow(ship,{dx:-Math.sin(ship.yaw),dz:-Math.cos(ship.yaw)},1/60);
  assert.ok(ship.z<0&&camera.position.z>ship.z&&Number.isFinite(ship.vy));
  const rig=creature({body:'fish',moves:['swim'],tail:1.4});
  const before=rig.joints.tail3.position.x;
  rig.update(60,'swim');
  assert.ok(rig.joints.head.position.z<0&&rig.joints.tail3.position.z>0);
  assert.notEqual(before,rig.joints.tail3.position.x);
  rig.dispose();
  const props=scenery([{kind:'windmill',id:'mill',x:4,y:0,z:-12}]);
  props.update(1);props.dispose();
  for(const id of ['flight','chase','scenery'])assert.ok(contract('Studio.'+id).example.call);
});

test('package, lockfile and installed Studio pins agree',async()=>{
  const {readFileSync}=await import('node:fs');
  const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
  const pin=read('STUDIO_VERSION').trim();
  const lock=JSON.parse(read('package-lock.json'));
  for(const packageVersion of [JSON.parse(read('package.json')).version,lock.version,lock.packages[''].version])
    assert.equal('v'+packageVersion,pin);
});
