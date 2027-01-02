import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {contract} from './contracts.mjs';
import {root,version} from './config.mjs';
import {creature,creatureSpec} from '../assets/creature.js';
import {characterFile} from '../assets/character-file.js';
import {behaviorAt} from '../assets/pose.js';
import {actionSet} from '../assets/actions.js';
import {systems} from '../assets/systems.js';
import {character} from '../assets/character.js';
import {wildlife} from '../assets/living.js';
import {controls} from '../assets/controls.js';
import {catalog} from '../assets/library.js';
import {publishedTypes} from '../assets/api-types.js';

const data=JSON.parse(readFileSync(join(root,'assets/contracts.json')));
const {contracts,surface}=data;
function checkDrift(snapshot){
  for(const path of Object.keys(contracts)){
    const owner=path.slice(0,path.lastIndexOf('.'));
    if(Object.hasOwn(snapshot.members,owner)){
      assert.ok(snapshot.members[owner].includes(path.slice(owner.length+1)),path);
    }else if(path.startsWith('Studio.')){
      assert.equal(snapshot.surface[path]?.type,'function',path);
    }
  }
  for(const kind of snapshot.contracts['Studio.wildlife'].options.kind.enum){
    const flock=wildlife({kind});
    Function('flock',snapshot.contracts['Studio.wildlife().update'].call)(flock);
    flock.dispose();
  }
  for(const preset of snapshot.contracts['Studio.controls'].options.preset.enum)controls({preset});
  // Only trusted, checked-in synthetic examples. No project or query input.
  for(const path of ['Studio.creature','Studio.creatureSpec','Studio.characterFile','Studio.behaviorAt','Studio.character','Studio.wildlife','Studio.controls','Studio.systems','ctx.actions.define','parts.use','parts.entity']){
    const parts=systems(42),actions=actionSet();
    const result=Function('Studio','ctx','parts','return '+snapshot.contracts[path].call)(
      {character,wildlife,controls,systems,creature,creatureSpec,characterFile,behaviorAt},{actions},parts);
    if(path==='ctx.actions.define'){
      assert.equal(actions.size,1);
      result();
      assert.equal(actions.size,0);
    }else assert.deepEqual(Object.keys(result).sort(),snapshot.members[contracts[path].returns]);
    if(path==='Studio.creature')Function('rig',snapshot.contracts['Studio.creature().update'].call)(result);
    result?.dispose?.();
    parts.dispose();
  }
}

test('inventory matches runtime layers, returned members and versioned API cards',()=>{
  execFileSync(process.execPath,[join(root,'portable/verify_contracts.mjs')]);
  checkDrift(data);
  for(const type of publishedTypes())assert.equal(surface['Studio.THREE.'+type].layer,'base');
  for(const path of contract().cards){
    assert.equal(surface[path].type,'function');
    if(['sockets','transitions','company','assembly','session','setting'].includes(path.slice(7))){
      assert.equal(contract(path).status,'documented');
      assert.equal(contract(path).layer,'world');
      assert.equal(contract(path).call,data.contracts[path].call);
    }else assert.equal(contract(path).status,'guide');
  }
  assert.equal(contract('Studio.THREE.Raycaster').layer,'world');
  assert.equal(contract('Studio.THREE.drive.vehicle').layer,'drive');
  assert.equal(contract('Studio.THREE.DoubleSide').type,'number');
  assert.equal(contract('Studio.wildlife().update').status,'documented');
  assert.equal(contract('Studio.wildlife().dispose').status,'member');
  assert.equal(contract('parts.use').returns,'system');
  assert.equal(contract('Studio.controls.define').replacement,'ctx.actions.define');
  assert.equal(contract('Studio.wildlife').version,version);
  assert.ok(contract('Studio.wildlife').alternatives.custom);
  assert.deepEqual(contract().assets,catalog().map(x=>x.id));
  assert.deepEqual(contract('Assets.make/open-ocean').parameters,catalog().find(x=>x.id==='open-ocean').params);
});

test('detect removed method, enum drift and broken sample',()=>{
  const missing=structuredClone(data);
  delete missing.surface['Studio.controls'];
  assert.throws(()=>checkDrift(missing),/Studio.controls/);
  const missingUpdate=structuredClone(data);
  missingUpdate.members['Studio.wildlife()']=['group','dispose'];
  assert.throws(()=>checkDrift(missingUpdate),/update/);
  const changed=structuredClone(data);
  changed.contracts['Studio.wildlife'].options.kind.enum.push('dragon');
  assert.throws(()=>checkDrift(changed),/Invalid wildlife/);
  const broken=structuredClone(data);
  broken.contracts['ctx.actions.define'].call="ctx.actions.define('jump',{})";
  assert.throws(()=>checkDrift(broken),/unique action/);
});

test('articulated rigs have skeleton-specific styles independent of flock kinds',()=>{
  const opts=contract('Studio.character').options;
  for(const skeleton of opts.skeleton.enum){
    for(const style of opts.style.bySkeleton[skeleton]){
      for(const meshMode of opts.meshMode.enum)character({skeleton,style,meshMode}).dispose();
    }
  }
  assert.throws(()=>character({skeleton:'biped',style:'fox'}),/Style/);
  assert.throws(()=>wildlife({kind:'fox'}),/Invalid wildlife/);
});

test('exact CLI lookup never assumes an unknown extension is invalid',()=>{
  for(const path of ['Studio.wildLife','Studio.wildlife.fly','world.eagle','constructor','__proto__','toString','Assets.make/my-species'])
    assert.equal(contract(path).status,'unverified');
  const result=JSON.parse(execFileSync(process.execPath,[join(root,'portable/studio.mjs'),'contract','ctx.actions.define']));
  assert.deepEqual(result,JSON.parse(JSON.stringify(contract('ctx.actions.define'))));
});
