import {test} from 'node:test';
import assert from 'node:assert/strict';
import {controls,flight,boat,chase} from './controls.js';
import {clock} from '../simulation.js';
import {Vector3} from 'three';
const dt=1/60;
const keys=(...codes)=>new Set(codes);

test('default arrow equivalents, remapping, opt-out and independent pitch',()=>{
  for(const preset of ['standard','drive','boat']){
    const c=controls({preset});
    for(const [input,action] of [['Left','A'],['Right','D'],['Up','W'],['Down','S']])
      assert(c.read(keys('Arrow'+input)).has('Key'+action));
  }
  const custom=controls({bindings:{go:['Space'],brake:[],left:['KeyD'],right:['KeyA']}});
  assert.deepEqual(custom.read(keys('KeyW','ArrowUp','ArrowDown','KeyS','KeyD','Space')),keys('Space','KeyW','KeyA'));
  assert.deepEqual(custom.read(keys('ArrowUp','KeyW')),keys());
  assert.deepEqual(controls(false).read(keys('ArrowUp')),keys('ArrowUp'));
  const c=controls({preset:'flight'});
  assert.deepEqual(c.read(keys('ArrowDown','KeyW')),keys('ArrowDown','KeyW','KeyQ'));
  assert(c.read(keys('ArrowUp')).has('KeyE'));
  assert.throws(()=>controls({bindings:{bad:[]}}));
});

test('bank builds gradually and reverses with inertia, no lateral teleport',()=>{
  const f=flight(),s={x:0,y:10,z:0,speed:30,yaw:0};
  for(let i=0;i<60;i++){
    const {x,z,bank=0}=s;
    f.step(s,keys('KeyD'),dt);
    assert(Math.abs(s.bank-bank)<.025);
    assert(Math.abs(Math.hypot(s.x-x,s.z-z)-.5)<1e-8);
    if(!i)assert(Math.abs(s.bank)<.005);
  }
  assert(s.x>1&&s.bank<-.35);
  f.step(s,keys('KeyA'),dt);
  assert(s.bank<0);
  for(let i=0;i<90;i++)f.step(s,keys('KeyA'),dt);
  assert(s.bank>.35);
  f.reset(); f.step(s,keys(),dt);
  assert.equal(s.bank,0);
});

test('manual bank wins immediately against an opposite waypoint',()=>{
  for(const dir of [-1,1]){
    const f=flight({assist:1}),s={x:0,y:10,z:0,speed:30,yaw:0};
    for(let i=0;i<30;i++){
      f.step(s,keys(dir>0?'KeyD':'KeyA'),dt,{yaw:dir});
      assert(s.bank*dir<0&&s.x*dir>0);
    }
  }
});

test('manual pitch overrides guidance, respects terrain and replays exactly',()=>{
  function route(replay){
    const f=flight(),c=controls({preset:'flight'}),s={x:0,y:20,z:0,yaw:0,speed:10};
    const sim=clock((dt,k)=>f.step(s,k,dt,{floor:()=>15,height:19}),replay);
    for(let i=0;i<240;i++){
      sim.step(c.read(keys(i<60?'ArrowUp':'ArrowDown')));
      if(i===59)assert(s.y>24&&s.pitch>0);
      assert(s.y>=15);
    }
    assert.equal(s.y,15);
    return {s,trace:sim.trace};
  }
  const a=route();assert.deepEqual(route(a.trace),a);
  const s={x:0,y:1,z:0,yaw:0,speed:10};
  flight({assist:0}).step(s,keys(),dt,{yaw:2,height:5});
  assert.equal(s.yaw,0);assert.equal(s.y,1);
});

test('boat yaw, bow and chase agree through turns, reversal and reset',()=>{
  const b=boat(),camera={position:new Vector3(),lookAt(v){this.aim=v.clone();}};
  const follow=chase(camera);
  let heading=0;
  for(let i=0;i<200;i++){
    const prev=heading;
    heading=b.step(heading,i<100?1:-1,dt);
    const p=b.pose(heading);
    assert(Math.abs(heading-prev)<=dt+.00001);
    if(i===100)assert(p.rate>0);
    const bow=new Vector3(0,0,-1).applyAxisAngle(new Vector3(0,1,0),p.meshYaw);
    assert(bow.distanceTo(new Vector3(p.dx,0,p.dz))<1e-8);
    follow({x:0,z:0},p,dt);
    assert(camera.position.dot(bow)<0&&camera.aim.dot(bow)>0);
  }
  b.reset();follow({x:0,z:0},b.pose(0),dt,true);
  assert.equal(camera.position.z,8);
  assert.equal(b.pose(0).rate,0);
  assert(boat({assist:2}).step(Math.PI-.01,0,dt,{target:-Math.PI+.01})>Math.PI-.01);
});

test('player defaults ignore route targets, explicit demo controllers can follow them',()=>{
  const state=()=>({x:0,y:15,z:0,speed:12,yaw:0});
  const a=state(), b=state(), player=flight(), demo=flight({assist:1});
  const helm=boat(), npc=boat({assist:2});
  let yaw=0, guided=0;
  for(let i=0;i<120;i++){
    const goal={yaw:.6,height:30};
    player.step(a,keys('KeyW'),dt,goal);
    demo.step(b,keys('KeyW'),dt,goal);
    yaw=helm.step(yaw,0,dt,{target:.6});
    guided=npc.step(guided,0,dt,{target:.6});
  }
  assert.equal(a.x,0);assert.equal(a.y,15);assert.equal(yaw,0);
  assert(b.x<0&&b.y>15&&guided>.4);
});
