import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three/webgpu';
import {archipelago,regions} from './archipelago.js';
import {scenery,propKinds} from './scenery.js';
import {harbor} from './maritime.js';
test('persistent coordinates, berths, sight thresholds and lower distant triangle count',()=>{
  const chart=archipelago(['A','B']);
  for(const s of chart.sites){
    const q=s.world(7,17),p=s.local(q.x,q.z);
    assert(Math.hypot(p.x-7,p.z-17)<1e-9);
    assert(!chart.blocked(s.berth.x,s.berth.z));
    assert(chart.blocked(s.x,s.z));
  }
  const camera=new T.PerspectiveCamera(90,1,.1,2000),scene=new T.Scene();
  const manager=regions(scene,chart.sites,()=>new T.Group(),{enter:.25,exit:.2,radius:25});
  for(const [z,visible] of [[110,false],[90,true],[120,true],[130,false]]){
    camera.position.z=z;manager.update(camera);assert.equal(manager.groups[0].near.visible,visible);
  }
  manager.dispose();assert.equal(scene.children.length,0);
  const vertices=g=>g.children.reduce((total,m)=>total+m.geometry.attributes.position.count,0);
  assert(vertices(harbor({distant:true}))<vertices(harbor())*.5);
});
test('instanced families have stable sockets, bounded batches and finite transforms',()=>{
  const list=propKinds.map((kind,x)=>({kind,x,solid:true}));
  const a=scenery(list),b=scenery(list);a.update(80);b.update(80);
  assert.deepEqual(a.sockets,b.sockets);assert.equal(a.solids.length,list.length);
  assert(a.group.children.length<=5);
  a.group.children.forEach((m,i)=>{
    assert(m.instanceMatrix.array.every(Number.isFinite));
    assert.deepEqual(m.instanceMatrix.array,b.group.children[i].instanceMatrix.array);
  });
  a.dispose();b.dispose();
});

import {materialLibrary} from './materials.js';
test('rotated solids, optional surface maps and a cheaper palm silhouette',()=>{
  const materials=materialLibrary({size:64});
  const list=[{kind:'dock',yaw:Math.PI/2,x:10,solid:true},{kind:'palm'}];
  const rich=scenery(list,{materials}),simple=scenery(list,{light:true});
  assert(rich.solids[0].x>12&&rich.solids[0].w>6);
  assert(rich.group.children.some(m=>m.material.map===materials.get('oak').map));
  const count=s=>s.group.children.reduce((n,m)=>n+m.count,0);
  assert(count(simple)<count(rich));
  const mesh=rich.group.children.find(m=>m.material.map===materials.get('leaves').map);
  rich.update(8,0);const rest=mesh.instanceMatrix.array.slice();
  rich.update(9,.8);assert.notDeepEqual(rest,mesh.instanceMatrix.array);
  rich.update(10,0);assert.deepEqual(rest,mesh.instanceMatrix.array);
  rich.dispose();simple.dispose();materials.dispose();
});

test('region fades reverse smoothly and never edit a shared source material',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(90,1,.1,1000);
  const mat=new T.MeshBasicMaterial(),box=new T.BoxGeometry();
  const regionsView=regions(scene,archipelago(['A','B']).sites,()=>new T.Mesh(box,mat),{blendTicks:4});
  const first=regionsView.groups[0];
  camera.position.z=200;regionsView.update(camera);
  assert.equal(first.near.visible,false);
  camera.position.z=100;regionsView.update(camera);
  assert(first.near.visible&&first.far.visible);
  assert.notEqual(first.near.material,mat);
  assert.equal(first.near.material.opacity+first.far.material.opacity,1);
  assert.equal(mat.opacity,1);
  camera.position.z=200;regionsView.update(camera);
  assert.equal(first.near.visible,false);
  assert.equal(first.far.material,mat);
  for(let i=0;i<4;i++)regionsView.update(camera,'A');
  assert.equal(first.near.material,mat);
  assert.equal(first.far.visible,false);
  regionsView.dispose();mat.dispose();box.dispose();
});
