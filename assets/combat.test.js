import test from 'node:test';
import assert from 'node:assert/strict';
import {navalCombat,projectiles,bursts,duelist,combatMarker} from './combat.js';
import {PerspectiveCamera} from 'three/webgpu';
const origin={x:0,y:1,z:0,id:'a',yaw:0,hp:3};
test('swept shots hit the first obstacle, moving targets and water',()=>{
  const pool=projectiles({gravity:0});
  const wall={x:5,y:1,z:0,radius:.05,cover:true},target={x:10,y:1,z:0,hp:3};
  pool.fire({origin,target,speed:900});
  assert.equal(pool.step(1/60,[target,wall])[0].type,'blocked');
  assert.equal(target.hp,3);
  target.vz=1;pool.fire({origin,target,speed:20});
  const events=[];
  for(let i=0;i<45;i++){events.push(...pool.step(1/60,[target]));target.z+=1/60}
  assert.equal(events[0].type,'hit');assert.equal(target.hp,2);
  pool.fire({origin,target:{x:5,z:0},speed:20});
  assert.equal(pool.step(.3)[0].type,'splash');
});
test('broadside arc, reload and one reward regardless of FX budget',()=>{
  function run(capacity){
    const fx=capacity?bursts({capacity}):null;
    const battle=navalCombat(),target={x:9,z:0,y:1,hp:1,id:'b'};
    assert(!battle.fire(origin,[target],-1));assert(battle.fire(origin,[target]));assert(!battle.fire(origin,[target]));
    const events=[];
    for(let i=0;i<300;i++){
      const ev=battle.step(1/60,[origin,target]);events.push(...ev);
      for(const e of ev)fx?.emit('splinters',e);
      fx?.step(1/60);
    }
    assert.equal(target.sunk,1);assert.equal(events.filter(e=>e.type==='loot').length,1);
    if(fx){assert.equal(fx.group.count,0);fx.dispose()}
    return events;
  }
  assert.deepEqual(run(4),run(0));assert.deepEqual(run(128),run(0));
});
test('telegraph, guard window, contact, reward and retry',()=>{
  const d=duelist({hits:1,windup:.05}),player={x:1,z:0},mark=combatMarker({max:1});
  d.step(.02,{player});mark.update(d.state,new PerspectiveCamera());assert(mark.group.children[0].visible);
  d.step(.04,{player,guard:true});assert.equal(d.state.event,'block');
  d.step(.02,{player,contact:true});assert.equal(d.state.event,'loot');
  d.step(.02,{player,contact:true});assert.equal(d.state.event,'');
  d.reset();assert.equal(d.state.hp,1);mark.dispose();
});
test('effect pools stay bounded under repeated volleys',()=>{
  const pool=bursts({capacity:200});
  for(let i=0;i<60;i++){
    for(const type of ['flash','smoke','splinters','sparks','dust','fire','magic','splash','slash','debris'])pool.emit(type,origin);
    pool.step(1/60);assert(pool.group.count<=200);
  }
  pool.step(3);assert.equal(pool.group.count,0);pool.dispose();
});

import {feedback,shotView} from './combat.js';
test('feedback preserves captions with audio off and deduplicates only explicit event identities',()=>{
  const played=[],captions=[],particles=bursts({capacity:20});
  const sound={fx:(...args)=>played.push(args),spatial:(ear,pos,options)=>({...options,pan:Math.sign(pos.x-ear.x)})};
  const cues=feedback({sound,particles,caption:name=>captions.push(name),listener:()=>origin});
  const e={type:'splash',eventId:'shot-1',x:2,z:3};
  assert(cues.emit(e,5));assert(!cues.emit(e,5));particles.step(.01);
  assert.equal(played[0][1].pan,1);
  assert.equal(particles.group.count,16);
  const before=particles.group.instanceMatrix.array.slice();
  cues.reset();cues.emit(e,5);particles.step(.01);
  assert.deepEqual(played[0],played[1]);
  assert.deepEqual(before,particles.group.instanceMatrix.array);
  feedback({caption:t=>captions.push(t)}).emit({type:'warning'});
  assert.deepEqual(captions,['splash','splash','warning']);
  particles.dispose();
});
test('expired shots cannot hit beyond their lifetime and visual capacity does not drop game shots',()=>{
  const pool=projectiles({gravity:0}),view=shotView({capacity:1});
  const target={x:20,y:1,z:0,hp:3};
  for(let i=0;i<2;i++)pool.fire({origin,target,life:.05,speed:30});
  view.update(pool.shots);assert.equal(view.group.count,1);assert.equal(pool.shots.length,2);
  assert.deepEqual(pool.step(1,[target]),[]);assert.equal(target.hp,3);
  view.update(pool.shots);assert.equal(view.group.count,0);view.dispose();
});
