import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {response} from '../assets/diagnostics.js';
test('draft review never runs the entry and preserves original positions',()=>{
  const input='~~~js\r\nthrow Error();\r\nStudio.voyage.ship({});\r\nStudio.mountVoyage({});\r\n~~~'.replaceAll('~~~',String.fromCharCode(96).repeat(3));
  const run=spawnSync(process.execPath,['portable/studio.mjs','response'],{input,encoding:'utf8'});
  assert.equal(run.status,0,run.stderr);
  assert.deepEqual(JSON.parse(run.stdout).findings.map(f=>[f.id,f.line]),[['GS113',3],['GS114',4]]);
  assert.ok(response(input+input).reject);
  assert.deepEqual(response('Studio.start(ctx=>Studio.mountVoyage(ctx,{})); function f(Studio){ Studio.voyage.ship({}) }').findings,[]);
});

test('anatomy hints preserve custom bodies and give a local extension path',()=>{
  assert.deepEqual(response("Studio.creature({species:'aurora',body:'cloud',legs:0,wings:8,moves:['drift']})").findings,[]);
  const r=response("Studio.creature({legs:3.2,accessory:'cape'})");
  assert.deepEqual(r.findings.map(x=>x.id),['GS205','GS206']);
  assert.match(r.findings[1].repair,/custom geometry/);
});

test('incomplete replies receive a focused retry instruction',()=>{
  assert.match(response('/* instructions').findings[0].repair,/shorter complete entry/);
  assert.match(response('const model=build(').findings[0].repair,/truncation/);
  assert.match(response('// no code').hint,/only comments/);
});

test('follow unmodified aliases and locate the reversed start, motion and key arguments',()=>{
  const r=response(`var kit=Studio;
kit.mountVoyage(kit.start(ctx=>{
  let actions=ctx.actions;
  actions.define('use',{label:'Use',keyboard:'',execute(){}});
  const rig=kit.creature();
  rig.update(2,{speed:1});
}));`);
  assert.deepEqual(r.findings.map(f=>[f.id,f.line]),[['GS115',2],['GS133',4],['GS207',6]]);
  assert.ok(r.findings[0].expression.startsWith('kit.start('));
  assert.equal(r.findings[1].expression,"''");
  assert.equal(r.findings[2].expression,'{speed:1}');
  assert.ok(r.findings.every(f=>f.example&&f.signature));
});
test('reassigned, shadowed and custom methods remain available',()=>{
  for(const code of [
    'let kit=Studio; kit=local; kit.custom();',
    'var kit=Studio; ({kit}=project); kit.custom();',
    'let kit=Studio; for (kit of providers) kit.custom();',
    'let kit=Studio; function use(kit){kit.custom()}',
    'function make(Studio){var kit=Studio; kit.custom()}',
    'const rig=project.creature(); rig.update(3,{drift:1});',
    "Studio.creature().update(5,'flutter');",
    'var kit=Studio; kit.start(ctx=>kit.mountVoyage(ctx,{}));'
  ])assert.deepEqual(response(code).findings,[],code);
});
