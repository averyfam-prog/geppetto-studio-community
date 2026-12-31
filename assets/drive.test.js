import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera,Vector3} from 'three/webgpu';
import {motor,chase,controls} from './drive/motion.js';
import {pulses,acquire} from './drive/pulses.js';
import {circuit} from './drive/circuit.js';
import {vehicle} from './drive/vehicle.js';
import {venue} from './drive/venue.js';
import {guide} from './context-guide.js';
import {worldWarnings} from './entry-check.js';

const flat={height:()=>0};
test('warn about the missing global from the first field trial',()=>{
  assert.match(worldWarnings('new THREE.Mesh(new THREE.SphereGeometry())')[0],/const THREE=Studio.THREE/);
  for(const src of ['const THREE=Studio.THREE;new THREE.Mesh()','new Studio.THREE.Mesh()',
    'const {THREE}=Studio;new THREE.Mesh()', '// new THREE.Mesh()'])assert.deepEqual(worldWarnings(src),[]);
});
const close=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' != '+b);

for(const layout of ['ridge','switchback','sprint',[[0,0],[0,-70],[70,-70],[70,0]]]){
  test('arc length, lateral pose, seam, ordered laps '+layout,()=>{
    const t=circuit(layout),r=t.progress();
    const pose=t.at(0);
    close(t.at(t.length).x,pose.x);
    close(t.at(-2).z,t.at(t.length-2).z);
    for(let i=0;i<2*t.length+2;i++){
      const p=t.at(i),q=t.nearest(p.x,p.z);
      close(q.distance,0);
      const b=t.at(i,3);
      close(t.nearest(b.x,b.z).offset,3,.03);
      r.update(p);
    }
    assert.equal(r.laps,2);
    r.reset();
    for(let i=0;i<t.length+2;i++)r.update(t.at(-i));
    assert.equal(r.laps,0);
    for(let i=0;i<t.length+2;i++)r.update(t.at(i,9));
    assert.equal(r.laps,0);
    r.reset();
    r.update(r.gates[1]);
    assert.equal(r.next,1);
  });
}
test('presets respect speed and reverse, reset and reproduce a turn',()=>{
  for(const kind of ['coupe','buggy','truck']){
    const m=motor(kind,flat);
    function run(){
      for(let i=0;i<600;i++)m.step({gas:1});
      assert.ok(m.state.speed<=42&&m.state.speed>24);
      for(let i=0;i<30;i++)m.step({turn:1,gas:1});
      assert.ok(m.state.yaw>0&&m.state.side<0);
      for(let i=0;i<300;i++)m.step({gas:-1});
      assert.ok(m.state.speed<0);
      return {...m.state};
    }
    const first=run();m.reset();assert.deepEqual(run(),first);
  }
  assert.deepEqual(controls(new Set(['KeyD','KeyW','ShiftRight','Space'])),{turn:1,gas:1,slide:true,fire:true});
});
test('surface slope, boundary and obstacles affect pose and speed',()=>{
  const m=motor('truck',{height:(x,z)=>.12*x-.2*z,boundary:{x:0,z:0,radius:25},obstacles:[{x:0,z:-13,radius:1.1}]});
  close(m.state.roll,Math.atan(.12));close(m.state.pitch,Math.atan(.2));
  let max=0;
  for(let i=0;i<160;i++)max=Math.max(max,m.step({gas:1}).impact);
  assert.ok(max>5&&m.state.z>=-11);
  m.reset({x:0,z:0,yaw:Math.PI});
  for(let i=0;i<200;i++)assert.ok(m.step({gas:1}).z<=25.001);
});
test('tyre grip differs on grass and during drift',()=>{
  function run(off,slide){
    const car=motor('coupe',{...flat,track:{nearest:()=>({onRoad:!off})}});
    for(let i=0;i<300;i++)car.step({gas:1});
    for(let i=0;i<30;i++)car.step({gas:1,turn:1,slide});
    return car.state;
  }
  const road=run(false,false);
  assert.ok(run(true,false).speed<road.speed*.55);
  assert.ok(Math.abs(run(false,true).side)>Math.abs(road.side));
});
test('swept pulses choose first active target in either order, respect cover and recycle',()=>{
  const origin={x:0,y:1,z:0},dir={x:0,y:0,z:-1};
  const a={...origin,z:-1,radius:.1},b={...a,z:-4};
  const p=pulses({capacity:1,speed:450,range:6});
  assert.ok(p.fire(origin,dir));
  assert.equal(p.step([b,a])[0].target,a);
  assert.equal(p.active,0);assert.equal(p.fire(origin,dir),false);
  for(let i=0;i<15;i++)p.step([]);
  a.active=false;p.fire(origin,dir);
  assert.equal(p.step([a,b])[0].target,b);
  p.reset();p.fire(origin,dir);assert.deepEqual(p.step([{...b,z:-7}]),[]);
  assert.equal(p.active,0);p.dispose();
  const blocked=pulses({speed:450,height:(x,z)=>z<-2?2:0});
  blocked.fire(origin,dir);assert.deepEqual(blocked.step([b]),[]);
  assert.equal(blocked.active,0);blocked.dispose();
});
test('animated chassis, aim in world coordinates and chase camera',()=>{
  const scene=new Scene(),camera=new PerspectiveCamera(),s={height:(x,z)=>x*.13+z*.04};
  const car=vehicle('buggy',s);scene.add(car.group);
  const follow=chase(camera,s);
  for(let i=0;i<45;i++)follow(car.step({gas:1,turn:.6}));
  const t=new Vector3(13,4,-12);
  car.aim(t);
  const {origin,direction}=car.muzzle();
  close(direction.dot(t.clone().sub(origin).normalize()),1);
  assert.ok(camera.position.y>s.height(camera.position.x,camera.position.z));
  assert.ok(car.state.spin&&car.state.roll&&car.state.steer);
  car.dispose();assert.equal(scene.children.length,0);
});
test('venue geometry agrees with height samples and cleanup restores fog',()=>{
  for(const layout of ['field','sprint']){
    const scene=new Scene(),v=venue(scene,42,{layout});
    const pos=v.group.children[0].geometry.attributes.position;
    for(let i=0;i<pos.count;i+=113)close(v.height(pos.getX(i),pos.getZ(i)),pos.getY(i),.0001);
    assert.equal(!!v.track,layout!=='field');
    v.dispose();assert.equal(scene.children.length,0);assert.equal(scene.fog,null);
  }
});
test('small retrieval covers each drive task',()=>{
  for(const [q,term] of [['drive','D.vehicle'],['race','track.progress'],['shooting','shots.step']]){
    const text=guide([q]);assert.ok(text.includes(term)&&text.length<=1800);
  }
});
test('pace completes every preset circuit using only gas and steering',()=>{
  for(const layout of ['ridge','switchback','sprint']){
    const track=circuit(layout);
    for(const kind of ['truck','buggy','coupe']){
      const m=motor(kind,{...flat,track,start:track.at(0)}),race=track.progress();
      for(let i=0;i<3600&&!race.laps;i++){
        race.update(m.step(track.pace(m.state)));
        assert.ok(!m.state.offRoad);
      }
      assert.equal(race.laps,1);
      assert.equal(race.crossings,8);
      race.rebase(track.at(0));
      assert.equal(race.crossings,8);
      race.reset();
      assert.equal(race.crossings,0);
    }
  }
});
test('aim ignores inactive, buried, behind and distant targets',()=>{
  const v={x:0,y:0,z:0,yaw:0},goal={x:1,y:1,z:-12};
  const targets=[{...goal,z:5},{...goal,active:false,x:0},{...goal,z:-500},goal];
  assert.equal(acquire(v,targets),goal);
  assert.equal(acquire(v,targets,{height:()=>5}),null);
  assert.equal(acquire(v,targets,{angle:.01}),null);
});
test('dust and skids have bounded storage and restart cleanly',()=>{
  for(const road of [flat,{...flat,track:{nearest:()=>({onRoad:true})}}]){
    const c=vehicle('buggy',road);
    for(let i=0;i<450;i++)c.step({gas:1,slide:true,turn:.3});
    const batches=c.group.children.filter(m=>m.isInstancedMesh);
    assert.equal(batches.length,2);
    assert.ok(batches.some(m=>m.count>0));
    assert.ok(batches.every(m=>m.count<=m.instanceMatrix.count));
    c.reset();assert.ok(batches.every(m=>m.count===0));c.dispose();
  }
});

import {raceSignals} from './drive/race.js';
test('race feedback follows actual events once and releases its motor on restart',()=>{
  const events=[],loops=[],v={speed:12,side:4,impact:4};
  const signals=raceSignals({sound:{loop:(id,n)=>loops.push(n)},emit:type=>events.push(type)});
  signals.update(v,1,null,0);signals.update(v,1,null,1);
  signals.update(v,2,'victory',2);signals.update(v,2,'victory',3);
  assert.deepEqual(events,['checkpoint','skid','impact','checkpoint','victory']);
  assert.equal(loops.at(-1),0);
  signals.reset();signals.update(v,1,null,0);
  assert.equal(events.length,8);assert(loops.at(-1)>0);
  signals.reset();assert.equal(loops.at(-1),0);
});
