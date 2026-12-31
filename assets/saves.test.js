import test from 'node:test';
import assert from 'node:assert/strict';
import {saveSlots} from './saves.js';

test('slots, profiles and games are independent, imports preview and preserve previous data',()=>{
  const map=new Map();
  const storage={getItem:key=>map.get(key),setItem:(key,value)=>map.set(key,value)};
  const validate=x=>{if(!Number.isInteger(x))throw Error('Bad state');return x;};
  const slots=saveSlots({storage,gameId:'test',validate});
  const a=slots('one',1),b=slots('two',1);
  a.save(42);
  const transfer=a.export();
  assert.equal(b.preview(transfer),42);
  assert.throws(()=>b.load(),/Empty/);
  assert.throws(()=>slots('one',2).load(),/Empty/);
  b.save(b.preview(transfer));
  assert.throws(()=>saveSlots({storage,gameId:'other',validate})('one',1).preview(transfer),/another game/);
  assert.throws(()=>saveSlots({storage,gameId:'test',schema:2,validate})('one',1).preview(transfer),/schema/);
  a.save(88);
  assert.throws(()=>a.save(null),/Bad/);
  assert.equal(a.load(),88);
  a.restore();
  assert.equal(a.load(),42);
  assert.equal(a.load(true),88);
  assert.equal(b.load(),42);
});

test('upgrades keep both generations and can still read pre-versioned slots',()=>{
  const map=new Map();
  const storage={getItem:key=>map.get(key),setItem:(key,value)=>map.set(key,value)};
  const slot=schema=>saveSlots({storage,gameId:'trail',schema,validate:Number})('one',1);
  const legacy=JSON.stringify({current:JSON.stringify({format:'gppsave-1',gameId:'trail',schema:1,state:41})});
  map.set('geppetto:trail:one:1',legacy);
  assert.equal(slot(1).load(),41);
  slot(2).save(50);slot(2).save(51);
  assert.equal(slot(1).load(),41);
  slot(1).save(42);
  assert.equal(slot(1).load(true),41);
  assert.equal(slot(2).load(),51);
  assert.equal(slot(2).load(true),50);
  assert.equal(map.get('geppetto:trail:one:1'),legacy);
});

test('a rejected write preserves both checkpoints',()=>{
  let raw,blocked=false;
  const storage={getItem:()=>raw,setItem:(key,value)=>{
    if(blocked)throw Error('Storage unavailable');
    raw=value;
  }};
  const slot=saveSlots({storage,gameId:'harbor',validate:Number})('one',1);
  slot.save(1);slot.save(2);blocked=true;
  assert.throws(()=>slot.save(3),/unavailable/);
  assert.equal(slot.load(),2);assert.equal(slot.load(true),1);
});
