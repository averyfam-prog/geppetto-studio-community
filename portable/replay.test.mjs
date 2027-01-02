import test from 'node:test';
import assert from 'node:assert/strict';
import {physics} from '../assets/physics.js';
import {distanceXZ,distanceXYZ,checkPose} from '../assets/coordinates.js';
import {compareTrace} from './replay.mjs';
test('typed distances and invalid transform diagnostics identify the first bad axis',()=>{
  assert.equal(distanceXZ({x:0,z:0},{x:3,z:4}),5);
  assert.equal(distanceXYZ({x:0,y:0,z:0},{x:1,y:2,z:2}),3);
  assert.throws(()=>distanceXZ({x:3},{x:0,z:2}),/a.z/);
  assert.throws(()=>checkPose({name:'hook',position:{x:0,y:0,z:NaN}},7),/7.*hook.*position.z/);
  const world=physics(),b=world.add({id:'sled'});
  b.velocity[1]=Infinity;
  assert.throws(()=>world.step(),/sled.*velocity/);
  assert.equal(world.tick,0);
});
test('replay compares state, timing and relevant poses with finite tolerance',()=>{
 const a={ok:true,build:'a',steps:[{observed:{tick:1,seed:2,state:{setting:3},frames:[{x:1}]}}]};
 const b=structuredClone(a);
 b.steps[0].observed.frames[0].x+=1e-7;
 assert.ok(compareTrace(a,b).ok);
 b.steps[0].observed.state.setting=4;
 assert.equal(compareTrace(a,b).ok,false);
 assert.throws(()=>compareTrace(a,b,-1));
});
test('motion faults include the tick, while intentional stillness stays quiet',async()=>{
 const {motionGuard}=await import('../assets/coordinates.js');
 const {Scene,Group}=await import('three');
 const scene=new Scene(),lever=new Group();lever.name='lever';scene.add(lever);
 const run=rule=>motionGuard([{name:'lever',...rule}]);
 const quiet=run({}),stall=run({maxStill:2}),speed=run({maxSpeed:1});
 for(const guard of [quiet,stall,speed])guard(scene,0);
 quiet(scene,200);stall(scene,1);assert.throws(()=>stall(scene,2),/Tick 2.*stalled/);
 lever.position.x=3;assert.throws(()=>speed(scene,1),/speed/);
 lever.position.y=-10;assert.throws(()=>run({floor:-5})(scene,3),/fall/);
 lever.position.z=Infinity;assert.throws(()=>quiet(scene,4),/lever.*position.z/);
 const world=physics({ground:()=>NaN});world.add({id:'body'});
 assert.throws(()=>world.step(),/Invalid physics/);
});
