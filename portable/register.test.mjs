import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {syncBuiltinESMExports} from 'node:module';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {init} from './project.mjs';
import {sourceReport} from './source-report.mjs';
function sample(t){
  const parent=fs.mkdtempSync(join(tmpdir(),'Studio selection ')),dir=join(parent,'sample');
  t.after(()=>fs.rmSync(parent,{recursive:true,force:true}));
  init(dir,'world');
  return {dir,put:(name,text)=>fs.writeFileSync(join(dir,name),text),read:()=>fs.readFileSync(join(dir,'studio.json'),'utf8')};
}
test('saved findings locate missing pack entries, ranges, imports and uncertain calls',t=>{
  const {dir,put}=sample(t);
  put('entry.js',"import './part.js';\nAssets.make('harbor-bell',42,{pitch:331});\nAssets.make(id,42);import(path);");
  const findings=sourceReport(dir).findings;
  for(const id of ['GS401','GS402','GS403','GS404','GS405']){
    const f=findings.find(f=>f.id===id);
    assert.ok(f?.verify&&f.end>f.start&&f.repair,id);
  }
  assert.equal(findings.find(f=>f.id==='GS403').expression,'331');
  put('entry.js',"function local(Assets){Assets.make('nope',2)}");
  assert.deepEqual(sourceReport(dir).findings,[]);
});
test('registration follows shared imports, preserves bytes on failure and rejects stale writers',async t=>{
  const {register}=await import('./register.mjs');
  const {dir,put,read}=sample(t),before=read();
  put('entry.js',"import './a.js';import './b.js';");
  for(const name of ['a','b'])put(name+'.js',"import './shared.js'");
  assert.throws(()=>register(dir,{}),/shared/);
  put('shared.js',"import './a.js'");
  assert.throws(()=>register(dir,{}),/yclic/);
  put('shared.js',"Assets.make('harbor-bell',42,{pitch:330});");
  const request={assets:['chalet']},p=register(dir,request);
  assert.deepEqual(p.modules,['a.js','shared.js','b.js']);
  assert.ok(p.assets.includes('harbor-bell'));
  assert.equal(read(),before);
  assert.throws(()=>register(dir,{assets:['chalet','chalet']}),/Duplicate/);
  assert.throws(()=>register(dir,{assets:['unknown']}),/Unknown/);
  const apply=()=>register(dir,{...request,apply:p.revision});
  t.mock.method(fs,'renameSync',()=>{throw Error('interrupted')});
  syncBuiltinESMExports();
  try{assert.throws(apply,/interrupted/);}
  finally{t.mock.restoreAll();syncBuiltinESMExports();}
  assert.equal(read(),before);
  const result=apply();
  assert.equal(JSON.parse(fs.readFileSync(result.backup)).before,before);
  assert.deepEqual(sourceReport(dir).findings,[]);
  assert.equal(register(dir,request).changed,false);
  assert.throws(apply,/Stale/);
  put('studio.json',JSON.stringify({...JSON.parse(read()),mode:'drive'}));
  assert.throws(()=>register(dir,{}),/starter/);
});

test('returned group methods do not imply a global THREE binding',t=>{
  const {dir,put}=sample(t);
  put('entry.js', "const g=Assets.make('alpine-lake',42); g.updateMatrixWorld(true);g.traverse(()=>{});new THREE.Group();");
  const hits=sourceReport(dir).findings.filter(f=>f.id==='GS120');
  assert.deepEqual(hits.map(f=>f.expression),['new THREE.Group()']);
});

test('shipped MathUtils.clamp alias and absent geometry are distinguished',t=>{
  const {dir,put}=sample(t);
  put('entry.js','const T=Studio.THREE, clamp=T.MathUtils.clamp; clamp(3,0,1); new T.NotAGeometry();');
  assert.deepEqual(sourceReport(dir).findings.map(f=>f.path),['Studio.THREE.NotAGeometry']);
});
