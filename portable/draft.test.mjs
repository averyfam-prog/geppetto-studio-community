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
