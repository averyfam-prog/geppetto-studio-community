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
