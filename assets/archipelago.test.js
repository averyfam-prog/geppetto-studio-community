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
