import test from 'node:test';
import assert from 'node:assert/strict';
import {actionSet} from './actions.js';
import {systems} from './systems.js';
import {journal} from './journal.js';
import {duelist,navalCombat,projectiles} from './combat.js';
test('an expired dialogue action cannot select its replacement',()=>{
  const actions=actionSet(), parts=systems(1);
  const log=journal(parts,{nodes:{inn:{text:'Choose',choices:[
    {label:'Search',when:{flags:{gone:false}},ending:'Search'},
    {label:'Leave',ending:'Leave'}]}}});
  let shown;
  log.bind(actions,{show:(name,text,choices)=>shown=choices,refresh(){}}).talk('inn');
  actions.queue(shown[0].action);
  log.apply({flags:{gone:true}});
  actions.dispatch(actions.sample(new Set()),1);
  assert.equal(log.state.ending,'');
  assert.equal(shown[0].label,'Leave');
  actions.queue(shown[0].action);
  actions.dispatch(actions.sample(new Set()),2);
  assert.equal(log.state.ending,'Leave');
});
test('a modal drops queued gameplay even after closing',()=>{
  const a=actionSet();let fired=0;
  a.define('fire',{label:'Fire',execute:()=>fired++});
  a.queue('fire');
  for(const paused of [true,false])a.dispatch(a.sample(new Set(),[],paused),1);
  assert.equal(fired,0);
});
test('refuse impossible shots and use the earliest approaching intercept',()=>{
  const p=projectiles();
  for(const vx of [100,20,-20,-100,10]){
    assert.equal(p.fire({origin:{x:0,z:0},target:{x:10,z:0,vx},speed:20}),vx<20);
    if(vx<20)assert.ok(Math.abs(p.shots.at(-1).vx-20)<1e-8);
  }
});

import {archipelago} from './archipelago.js';
import {tiles,surfaces} from './materials.js';
test('a chart shares route endpoints with berths and landmarks',()=>{
  const layout={ports:[{x:0,z:0},{x:20,z:300}],landmarks:[{id:'Rock',x:20,z:175}],routes:[['A','Rock','B']]};
  const chart=archipelago(['A','B'],layout);
  assert.equal(chart.points.get('A'),chart.sites[0].berth);
  assert.equal(chart.points.get('Rock').z,175);
  assert.throws(()=>archipelago(['A','B'],{...layout,routes:[['A','Missing']]}));
});
test('each named finish has distinct seeded relief',()=>{
  const maps=Object.keys(surfaces).map(name=>Buffer.from(tiles(name,{size:64}).normal).toString('base64'));
  assert.equal(new Set(maps).size,maps.length);
});
test('salvos are atomic and save flight, cooldown, sinking and salvage',()=>{
  const ship={id:'home',x:0,z:0,yaw:0,hp:5},parts=systems(2);
  const enemy=parts.entity('enemy',{id:'enemy',x:16,z:0,yaw:1,hp:4});
  const battle=navalCombat({capacity:4});
  parts.track('battle',battle);
  const fire=n=>battle.salvo(ship,[enemy.state],1,n);
  assert.equal(fire(5),false);assert.equal(battle.shots.length,0);
  assert.equal(fire(4),true);
  const saved=JSON.parse(JSON.stringify(parts.snapshot()));
  function run(){
    const events=[];
    for(let i=0;i<300;i++)events.push(...battle.step(1/60,[enemy.state]));
    assert.equal(events.filter(e=>e.type==='loot').length,1);
    assert.equal(battle.wrecks.size,1);
    return events;
  }
  const first=run(),wreck=parts.snapshot();
  parts.restore(saved);assert.equal(fire(1),false);
  assert.deepEqual(run(),first);
  parts.reset();assert.equal(battle.wrecks.size,0);
  parts.restore(wreck);assert.equal(battle.salvage('enemy'),true);
  assert.equal(battle.salvage('enemy'),false);
  assert.deepEqual(battle.step(1,[enemy.state]),[]);
});
test('duel and bound state restore together before observers run',()=>{
  const parts=systems(4),fight=duelist({windup:.2});
  let seen;
  parts.track('duel',fight);
  parts.entity('guard',{port:'Bay'},{bind:s=>seen=[s.port,fight.state.phase]});
  fight.step(.08,{player:{x:1,z:0}});
  const copy=parts.snapshot();parts.reset();parts.restore(copy);
  assert.deepEqual(seen,['Bay','windup']);
  assert.equal(fight.state.remaining,.2-.08);
});

import {player} from './character.js';
import {swordTrail} from './combat.js';
import {harborCrew} from './living.js';
test('a blade trail follows an actual strike and clears at rest',()=>{
  const hero=player(),trail=swordTrail({samples:6});
  let hits=0;
  for(let i=0;i<50;i++){
    hero.step(1/60,{action:{name:'sword',ready:true,attack:i===0}});
    trail.update(hero);
    if(hero.melee.contact){
      hits++;
      assert.ok(trail.group.visible);
      const pos=trail.group.geometry.attributes.position;
      assert.ok(pos.array.every(Number.isFinite));
      assert.equal(trail.group.geometry.drawRange.count,30);
    }
  }
  assert.equal(hits,1);assert.equal(trail.group.visible,false);
  trail.dispose();hero.dispose();
});
test('a crew coordinates deliveries, pauses away from port and responds to danger',()=>{
  const parts=systems(5),events=[];
  const {shift,members}=harborCrew(parts,{port:'Bay',alarm:input=>input.alarm});
  parts.use('observe',{event(api,e){if(['catch','delivery','attack'].includes(e.type))events.push(e.type)}});
  const state={mode:'port',port:'Bay',x:-2,z:18};
  for(let tick=0;tick<2200;tick++)parts.step(1/60,{state},tick);
  assert.deepEqual(events,['catch','delivery']);
  const save=parts.snapshot();state.mode='sea';
  parts.step(1/60,{state},2200);
  assert.deepEqual(parts.snapshot(),save);
  state.mode='port';
  for(let i=0;i<300;i++)parts.step(1/60,{state,alarm:true},2201+i);
  assert.equal(members.guard.state.mode,'attack');assert.ok(events.includes('attack'));
  parts.restore(save);assert.equal(shift.state.alarm,false);assert.deepEqual(parts.snapshot(),save);
});

test('an optional journal upgrades missing state without swallowing schema errors',()=>{
  const parts=systems(5);
  const story=journal(parts,{optionalSave:true});
  story.apply({items:{key:1}});
  parts.restore(undefined);
  assert.deepEqual(story.state.items,{});
  const invalid=parts.snapshot();
  invalid.parts.journal.version++;
  assert.throws(()=>parts.restore(invalid));
  parts.entity('required',{hp:2});
  assert.throws(()=>parts.restore(undefined));
});
