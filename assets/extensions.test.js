import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registry,extensionCatalog} from '../assets/extensions.js';
import {creature,creaturePlans} from '../assets/creature.js';
import {analyze} from '../assets/diagnostics.js';

const def={id:'ridge.flier',kind:'animal',version:1,methods:['soar'],parameters:{size:{type:'number',default:2,min:1,max:5}}};
test('independent project contracts, composition, collisions and custom methods',()=>{
  const a=registry([def]),b=registry([def]);
  const simple=size=>({soar:()=>size});
  a.register(def.id,o=>simple(o.size));
  b.register(def.id,o=>simple(o.size*2));
  assert.equal(a.create(def.id).soar(),2);
  assert.equal(b.create(def.id).soar(),4);
  assert.throws(()=>a.create(def.id,{size:6}),/size/);
  assert.throws(()=>a.register(def.id,simple),/once/);
  assert.throws(()=>extensionCatalog([def,def]),/Duplicate/);
  for(const requires of [{'ridge.missing':1},{'ridge.flier':2},{'ridge.flier':1}])
    assert.throws(()=>extensionCatalog([{...def,requires}]),/requires|Circular/);
  assert.throws(()=>registry([{...def,id:'studio.overwrite'}]),/namespace/);
  const {findings}=analyze({'entry.js':"const x=Studio.extensions.create('ridge.flier');x.soar();x.sour()"},{extensions:[def]});
  assert.equal(findings.length,1);assert.match(findings[0].repair,/soar/);
});
test('body presets and explicit overrides support amphibious, flightless and fictional creatures',()=>{
  for(const body of Object.keys(creaturePlans)){
    const rig=creature({body,species:body});
    for(const move of rig.spec.moves)rig.update(25,move);
    rig.dispose();
  }
  const penguin=creature({species:'penguin',roles:['livestock'],moves:['walk','swim']});
  assert(!penguin.spec.moves.includes('fly'));
  assert.equal(creature({species:'reed',body:'reed',legs:8,wings:4,moves:['drift']}).spec.wings,4);
  assert.throws(()=>creature({legs:-1}),/limbs/);
});
