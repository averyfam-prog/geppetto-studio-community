import test from 'node:test';
import assert from 'node:assert/strict';
import {worldWarnings} from './entry-check.js';

test('catch observed world and voyage mistakes without evaluating project code',()=>{
  const errors=worldWarnings('Studio.start(ctx=>Studio.voyage({setup({parts,ledger}){parts.add({});ledger.gold+=1;}}))');
  for(const message of ['owns its loop','parts.use','read-only'])assert(errors.some(s=>s.includes(message)));
  assert.equal(worldWarnings('Studio.voyage({setup({ledger}){if(ledger.gold===1)return;}})').length,0);
  assert.equal(worldWarnings('// parts.get(id)\n"Math.random()"; new Studio.THREE.Mesh()').length,0);
  assert.equal(worldWarnings('new Studio.Mesh();new Studio.THREE.Scene(); Math.random()').length,3);
});

test('destructured public APIs distinguish control presets, actions and flocks',()=>{
  const bad=worldWarnings("const { THREE, controls, wildlife:flock }=Studio; controls.define('use',{}); flock({kind:'bird'});new THREE.Mesh()");
  assert.equal(bad.length,2);
  assert(bad.some(x=>x.includes('ctx.actions.define')));
  assert(bad.some(x=>x.includes('seabirds')));
  assert.deepEqual(worldWarnings("const {THREE, wildlife}=Studio; wildlife({kind:'fish'}); ctx.actions.define('use',opts); new THREE.Mesh()"),[]);
  assert.deepEqual(worldWarnings("// Studio.wildlife({kind:'bird'})"),[]);
});
