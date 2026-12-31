import test from 'node:test';
import assert from 'node:assert/strict';
import {systems} from './systems.js';
import {saveSlots} from './saves.js';
import {journal,interactions} from './journal.js';
import {resident,wildlife} from './living.js';
import {duelist,navalCombat} from './combat.js';

test('a branching journal survives combat, failure, save and rollback without duplicate loot',()=>{
  const parts=systems(42);
  const j=journal(parts,{nodes:{inn:[
    {when:{flags:{free:true}},text:'Free port'},
    {when:{needs:{key:1}},text:'Follow the chart'},
    {text:'Choose',choices:[
      {label:'Search',items:{key:1},objectives:{chart:'open'},once:'found'},
      {label:'Leave',ending:'Home'}]}]},
    rules:{reward:{when:{needs:{key:1},flags:{duel:true}},once:'liberated',items:{coin:5},
      flags:{free:true},objectives:{chart:'done'},standing:{crew:2},note:'Port opened',ending:'Safe passage'}}});
  const state=new Map(),storage={getItem:k=>state.get(k),setItem:(k,v)=>state.set(k,v)};
  const slot=saveSlots({gameId:'fixture',validate:parts.validate,storage})('one',1);
  j.choose('inn',1);assert.equal(j.state.ending,'Home');parts.reset();
  assert.equal(j.choose('inn',0),true);assert.equal(j.read('inn').text,'Follow the chart');
  assert.equal(j.apply({items:{key:-2}}),false);
  slot.save(parts.snapshot());
  const d=duelist({windup:.04,hits:1,health:1}),player={x:1,z:0};
  d.step(.05,{player});assert.equal(d.state.phase,'lost');parts.restore(slot.load());d.reset();
  d.step(.05,{player,guard:true});d.step(.01,{player,contact:true});
  assert.equal(d.state.event,'loot');j.apply({flags:{duel:true}});
  const battle=navalCombat(),ship={id:'a',x:0,z:0,y:1,hp:2,yaw:0},enemy={id:'b',x:8,z:0,y:1,hp:1};
  battle.fire(ship,[enemy]);
  for(let i=0;i<260;i++){
    for(const event of battle.step(1/60,[enemy]))if(event.type==='loot')parts.emit('reward');
    parts.step(1/60,{},i);
  }
  slot.save(parts.snapshot());parts.reset();parts.restore(slot.load());
  assert.equal(j.read('inn').text,'Free port');assert.equal(j.state.standing.crew,2);
  parts.emit('reward');parts.step(1/60,{},261);assert.equal(j.state.items.coin,5);
  slot.restore();parts.restore(slot.load());assert.equal(j.read('inn').text,'Follow the chart');
  storage.setItem=()=>{throw Error('interrupted')};
  assert.throws(()=>slot.save(parts.snapshot()),/interrupted/);
  assert.deepEqual(slot.load(),parts.snapshot());
});

test('deterministic resident recovery, hostility, wildlife and interaction range',()=>{
  const world=systems(77),worker=resident(world,'worker',{routine:'wander',hostile:p=>p.enemy});
  const step=(p={x:6,z:0})=>world.step(1/60,p,1);
  step();const first=world.snapshot();step();const second=world.snapshot();
  world.restore(first);step();assert.deepEqual(world.snapshot(),second);
  step({x:0,z:0,enemy:true});assert.equal(worker.state.mode,'attack');
  const sites=interactions();let count=0;
  const remove=sites.add('well',{x:0,z:0,activate(){count++}});
  assert(!sites.activate({x:5,z:0}));assert(sites.activate(worker.state));remove();
  assert(!sites.activate(worker.state));assert.equal(count,1);
  for(const kind of ['seabirds','fish','insects','rabbits']){
    const flock=wildlife({kind,count:4});flock.update(100);
    assert(flock.group.instanceMatrix.array.every(Number.isFinite));flock.dispose();
  }
});
