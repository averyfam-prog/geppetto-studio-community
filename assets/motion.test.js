import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three/webgpu';
import {player} from './character.js';

const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' != '+y);
function ticks(p,n,input){
  for(let i=0;i<n;i++)p.step(1/60,input);
}
const wall={x:0,z:-2,w:6,d:.02,top:3};

test('sprint stops at thin wall without tunneling and slides along it',()=>{
  const p=player({run:30,radius:.25,solids:[wall]});
  p.step(.25,{sprint:true,forward:1});
  assert.ok(p.group.position.z>=-1.74&&p.group.position.z<-1.65);
  ticks(p,30,{forward:1,right:1});
  assert.ok(p.group.position.x>.4&&p.group.position.z>=-1.74);
  p.reset();
  near(p.group.position.z,0);
});

test('a jump uses gravity, lands once with a held key, and can be rearmed',()=>{
  const p=player({gravity:8,jumpHeight:1});
  ticks(p,30,{jump:true});
  near(p.group.position.y,1);
  assert.equal(p.state.grounded,false);
  ticks(p,45,{jump:true});
  assert.ok(p.state.grounded);
  near(p.group.position.y,0);
  ticks(p,1,{});
  ticks(p,5,{jump:true});
  assert.ok(p.state.vy>0);
  p.reset();
  near(p.state.vy,0);
});

test('ceiling stops upward motion and requires crouching until entirely clear',()=>{
  const p=player({walk:2,solids:[{...wall,d:1,bottom:1.59}]});
  ticks(p,60,{forward:1});
  assert.ok(p.group.position.z>-1.5);
  ticks(p,40,{forward:1,crouch:true});
  assert.ok(p.group.position.z<-1.5);
  ticks(p,1,{jump:true});
  assert.ok(p.state.grounded&&p.state.crouched);
  ticks(p,85,{forward:1});
  assert.ok(!p.state.crouched&&p.group.position.z<-2.9);
  const q=player({solids:[{...wall,z:0,d:2,bottom:2.1}]});
  ticks(q,7,{jump:true});
  assert.ok(q.group.position.y<=.3+1e-6&&q.state.vy<=0);
});

test('steps, landing on a block and falling off an edge',()=>{
  const p=player({walk:2,solids:[{...wall,d:2,top:.2}]});
  ticks(p,60,{forward:1});
  near(p.group.position.y,.2);
  const q=player({walk:2,solids:[{...wall,d:2,top:.5}]});
  ticks(q,47,{forward:1,jump:true});
  near(q.group.position.y,.5);
  ticks(q,54,{forward:1});
  assert.ok(!q.state.grounded);
  ticks(q,30,{});
  near(q.group.position.y,0);
});

test('slope limit rejects steep uphill travel and feet adapt independently',()=>{
  const steep=player({ground:(x,z)=>-z*2});
  ticks(steep,45,{forward:1});near(steep.group.position.z,0);
  for(const skeleton of ['biped','quadruped']){
    const p=player({character:{skeleton},ground:(x,z)=>.18*x-.19*z});
    ticks(p,90,{forward:1});ticks(p,100,{});
    near(p.group.position.y,-.19*p.group.position.z);
    const feet=Object.entries(p.joints).filter(([id])=>id.endsWith('Foot'));
    const clearances=feet.map(([,foot])=>{
      const v=foot.getWorldPosition(new Vector3());
      return v.y-.18*v.x+.19*v.z;
    });
    for(const c of clearances)near(c,clearances[0]);
  }
});

test('camera retracts from narrow occluders and recovers after orbit',()=>{
  const p=player({solids:[{...wall,z:2}]});
  const camera=new PerspectiveCamera();
  p.follow(camera,1/60);
  assert.ok(camera.position.z<2&&camera.position.z>1.7);
  p.follow(camera,1/60,{orbit:Math.PI});
  assert.ok(camera.position.z<-1.8&&camera.position.z>-3.6);
  p.follow(camera,1/60,{orbit:Math.PI,snap:true});
  near(camera.position.z,-3.6);
  assert.throws(()=>player({solids:[{...wall,z:0}]}),/spawn/);
});

test('camera ducks under an overhead beam without losing full distance',()=>{
  const p=player({solids:[{...wall,z:2,bottom:1.62}]});
  const camera=new PerspectiveCamera();
  p.follow(camera,1/60);
  near(camera.position.z,3.6);
  assert.ok(camera.position.y<1.8);
});

test('both rigs clear the log, climb and pass the gate with recorded inputs',()=>{
  for(const skeleton of ['biped','quadruped']){
    const p=player({character:{skeleton},ground:(x,z)=>Math.max(0,Math.min(1.6,(-z-6)*.3)),
      solids:[{...wall,z:-4,d:.45,top:.49},{...wall,z:-14,d:.68,top:3.67,bottom:3.19}]});
    function run(){
      for(let i=0;i<340;i++)p.step(1/60,{forward:1,sprint:true,jump:i===43,
        crouch:skeleton==='biped'&&i>=200&&i<215});
      return p.group.position.toArray();
    }
    const first=run();
    near(first[1],1.6);
    assert.ok(first[2]<-14.6);
    p.reset();
    assert.deepEqual(run(),first);
  }
});

test('camera widens in motion, frames combat and resets without changing player movement',()=>{
  const p=player(),camera=new PerspectiveCamera(55);
  p.follow(camera,1/60);
  for(let i=0;i<45;i++){
    p.step(1/60,{forward:1,sprint:true});
    p.follow(camera,1/60);
  }
  assert(camera.fov>59&&camera.fov<=60);
  p.step(1/60,{action:{name:'sword',attack:true}});
  p.follow(camera,1/60,{snap:true});
  near(camera.fov,57);
  assert(camera.position.x>0);
  p.follow(camera,1/60,{cinematic:false});
  near(camera.fov,55);
  p.reset();
  p.follow(camera,1/60);
  near(camera.position.z,3.6);
  p.dispose();
});
