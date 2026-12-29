// Trusted browser regression. Run in the source checkout with a WebGPU browser.
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {prepareVisual} from './repair-fixtures.mjs';
import {scenario,scenarioCommand} from './scenario.mjs';

const dir=join(mkdtempSync(join(tmpdir(),'studio-visual-')),'marker');
prepareVisual(dir);
const action={keys:['ArrowRight'],ticks:1,inspect:true};
const spec={seed:42,steps:[{...action,expect:[
  {field:'scene.targets.Marker.x',op:'eq',value:2},
  {field:'scene.total',op:'eq',value:0}
]}]};
const before=await scenario(dir,spec);
assert.equal(before.ok,false);
assert.equal(before.last.scene.targets.Marker.gap,1);
assert.deepEqual(before.last.scene.codes,['floating']);
const entry=join(dir,'entry.js');
writeFileSync(entry,readFileSync(entry,'utf8').replace('set(2,1.5,0)','set(2,0.5,0)'));
const after=await scenarioCommand(dir,before.runId);
assert.equal(after.ok,true,JSON.stringify(after.failure));
assert.ok(after.replayCheck.verified);
assert.equal(after.last.scene.targets.Marker.grounded,true);
assert.deepEqual(after.last.scene.changes.map(t=>t.name),['Marker']);
assert.ok(after.last.pixels.changed>0&&after.last.pixels.bounds[0]>550);
const left=await scenario(dir,{seed:42,steps:[{...action,
  pixels:{runId:before.runId,region:[0,0,550,640]},
  expect:[{field:'pixels.changed',op:'eq',value:0}]}]});
assert.equal(left.ok,true,JSON.stringify(left.failure));
assert.equal(left.last.pixels.total,352000);
assert.equal(left.last.pixels.bounds,null);
const repeat=await scenarioCommand(dir,after.runId);
assert.equal(repeat.ok,true);
assert.equal(repeat.replayCheck.verified,false);
assert.equal(repeat.last.pixels.changed,0);
writeFileSync(before.replay,JSON.stringify({steps:[{inspect:true}]}));
await assert.rejects(scenarioCommand(dir,before.runId),/scenario changed/i);
console.log('Visual repair, unchanged region, replay and stale test checks passed',dir);
