import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,existsSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {init,build,payloadDigest,editable,exportTested} from './project.mjs';
import {validate} from './author.mjs';
import {resolveGame,gameSchema} from './description.mjs';
import {compile,brief} from './compose.mjs';
import {exchange} from '../assets/voyage.js';

const voyage={schemaVersion:1,template:'voyage',title:'Salt Passage',ports:['Amber Bay','Cape Rose']};
test('sparse descriptions resolve idempotently and compact briefs still compile',()=>{
  const full=resolveGame(voyage);
  assert.equal(full.economy.startingGold,100);
  assert.deepEqual(full.goods,['Tea','Linen']);
  assert.equal(gameSchema('voyage','economy').properties.capacity.default,8);
  for(const template of ['race','voyage','skirmish','story']){
    const sample=JSON.parse(brief(template).split('\n')[1]);
    const resolved=resolveGame({schemaVersion:1,...sample});
    assert.deepEqual(resolveGame(resolved),resolved);
    assert.match(compile(sample).source,/^Studio\./);
  }
  assert.equal(resolveGame({schemaVersion:1,template:'race',title:'Pass'}).laps,1);
  assert.throws(()=>compile(voyage),/goods/);
});
test('reject unsupported versions, unknown paths, duplicate identifiers and invalid overrides',()=>{
  for(const [change,path] of [[{schemaVersion:2},/schemaVersion/],[{ports:undefined},/ports/],
    [{ports:['Bay',' Bay']},/ports/],[{economy:{startingGold:'150'}},/economy.startingGold/],
    [{economy:{capacity:0}},/economy.capacity/],[{ocean:{foem:1}},/ocean.foem.*foam/],
    [{ocean:{foam:3}},/ocean.foam/],[{economy:{startingGold:500}},/goal/]]){
    assert.throws(()=>resolveGame({...voyage,...change}),path);
  }
});
test('edited ledger resets and enforces capacity',()=>{
  const ledger=exchange(voyage.ports,['Tea','Silk'],1,150);
  assert.equal(ledger.gold,150);
  assert(ledger.trade(0,0,1));
  assert(!ledger.trade(0,0,1));
  ledger.reset();
  assert.equal(ledger.gold,150);
  assert.equal(ledger.used(),0);
});
test('invalid edits preserve the last build and source ownership is exclusive',t=>{
  const root=mkdtempSync(join(tmpdir(),'game52-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const dir=join(root,'game'),file=join(dir,'game.json');
  init(dir,'voyage',{description:true});
  assert.deepEqual(JSON.parse(readFileSync(file)),voyage);
  assert(!existsSync(join(dir,'entry.js')));
  assert(validate(dir).valid);
  const result=build(dir);
  const index=join(result.directory,'index.html'),bytes=readFileSync(index);
  assert.equal(result.payloadSHA256,payloadDigest(result.directory));
  assert.deepEqual(JSON.parse(readFileSync(file)),voyage);
  const copy=join(root,'editable');
  editable(dir,copy);
  assert.equal(payloadDigest(build(copy).directory),result.payloadSHA256);
  assert.throws(()=>editable(dir,copy),/EEXIST/);
  const zip=join(root,'tested.zip');
  assert.throws(()=>exportTested(result.directory,zip),/tested.json/);
  writeFileSync(join(result.directory,'..','tested.json'),JSON.stringify({ready:true,payloadSHA256:result.payloadSHA256}));
  assert.equal(exportTested(result.directory,zip).payloadSHA256,result.payloadSHA256);
  writeFileSync(join(result.directory,'scene.js'),'changed');
  assert.throws(()=>exportTested(result.directory,zip+'2'),/differs/);
  writeFileSync(file,JSON.stringify(resolveGame(voyage)));
  assert.equal(build(dir).payloadSHA256,result.payloadSHA256);
  writeFileSync(file,'{');
  assert.match(validate(dir).errors.join(' '),/game.json/);
  assert.throws(()=>build(dir),/game.json/);
  assert.deepEqual(readFileSync(index),bytes);
  writeFileSync(file,JSON.stringify(voyage));
  writeFileSync(join(dir,'entry.js'),'throw Error()');
  assert.throws(()=>build(dir),/entry.js/);
  const legacy=join(root,'legacy');
  init(legacy,'race');
  assert(validate(legacy).valid);
  assert(!existsSync(join(legacy,'game.json')));
  writeFileSync(join(legacy,'game.json'),'{}');
  assert(!validate(legacy).valid);
});

test('bad project identity fails both static validation and build before browser startup',t=>{
  const root=mkdtempSync(join(tmpdir(),'metadata-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const dir=join(root,'project'),config=init(dir,'voyage',{description:true});
  for(const [field,value] of [['gameId','Copper Wind'],['gameId','nul'],['gameVersion','x'],['saveSchemaVersion',0]]){
    writeFileSync(join(dir,'studio.json'),JSON.stringify({...config,[field]:value}));
    assert(validate(dir).errors.some(error=>error.includes(field)));
    assert.throws(()=>build(dir),new RegExp(field));
  }
});

test('variation seeds validate for every description and persist in exported source',t=>{
  const root=mkdtempSync(join(tmpdir(),'seeds-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  for(const template of ['voyage','story','race','skirmish']){
    const dir=join(root,template);
    init(dir,template,{description:true});
    const file=join(dir,'game.json'),game=JSON.parse(readFileSync(file));
    for(const seed of [-1,0.5,4294967296,'42'])assert.throws(()=>resolveGame({...game,seed}),/seed/);
    const seed=template==='voyage'?0:4294967295;
    writeFileSync(file,JSON.stringify({...game,seed}));
    const {directory}=build(dir);
    assert(readFileSync(join(directory,'scene.js'),'utf8').includes('Studio.defaults={...Studio.defaults,seed:'+seed+'}'));
    const copy=dir+'-js';
    editable(dir,copy);
    assert.equal(payloadDigest(build(copy).directory),payloadDigest(directory));
  }
});
