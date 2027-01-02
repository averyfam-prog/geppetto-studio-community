import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three/webgpu';
import {character} from './character.js';
import {creature} from './creature.js';
import {sockets} from './sockets.js';
test('turns, ground, animated attachments, world-preserving swaps and reload',()=>{
 const a=character(),b=creature({body:'quadruped'}),root=new Group(),item=new Group();
 root.add(a.group,b.group,item);a.group.scale.setScalar(1.4);
 const h=sockets({rig:a}),m=sockets({rig:b});
 assert.throws(()=>m.socket('leftHand'),/Unsupported/);
 for(const x of [-3,3]){
  h.spawn({x:0,z:0},{x,z:-3},()=>1.2);
  assert.equal(a.group.position.y,1.2);
  assert(new Vector3(0,0,-1).applyQuaternion(a.group.quaternion).distanceTo(new Vector3(x,0,-3).normalize())<1e-7);
 }
 const save=JSON.parse(JSON.stringify({name:'leftHand',offset:[.1,0,0]}));
 h.attach(save.name,item,save);
 for(let i=0;i<60;i++){
  a.step(1/60,{forward:1});b.update(i,'walk');
  const before=item.getWorldPosition(new Vector3());
  m.attach('saddle',item,{preserve:true});h.detach(item,root);
  assert(before.distanceTo(item.getWorldPosition(new Vector3()))<1e-6);
  h.attach(save.name,item,save);
 }
 const custom=sockets({rig:new Group(),forward:'x'});
 custom.face({x:0,z:-1});assert(Math.abs(custom.pose('base').rotation.y-Math.SQRT1_2)<1e-7);
});