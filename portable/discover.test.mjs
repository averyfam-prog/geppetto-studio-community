import test from 'node:test';
import assert from 'node:assert/strict';
import {discover,previewAsset} from './discover.mjs';
import {catalog} from '../assets/library.js';
test('catalog IDs win; compact results and optional examples',()=>{
  for(const {id} of catalog()){
    const r=discover(id,{example:true});
    assert.equal(r.results[0].id,id);
    assert.equal(r.results[0].kind,'asset');
    assert.deepEqual(r.example.assets,[id]);
  }
  for(const q of ['sailing and village','water','wood','海'.repeat(300),'gear, bell, fog, boat, sky, drive']){
    const r=discover(q);
    assert.ok(r.results.length<=5&&Buffer.byteLength(JSON.stringify(r))<=6144);
    assert.equal(new Set(r.results.map(i=>i.kind+i.id)).size,r.results.length);
  }
});
test('mechanics, templates and explicit gaps',async()=>{
  for(const [q,id] of [['marine movement','Studio.sail'],['race','race'],['plate','plate'],['Studio.physics','Studio.physics']])
    assert.equal(discover(q).results[0].id,id);
  for(const q of ['wolf rig','stag','workshop machinery','observatory gears','vehicle recovery','custom bell']){
    const r=discover(q);
    assert.ok(r.missing.length);
    assert.ok(!r.results.some(i=>i.kind==='asset'));
  }
  assert.deepEqual(discover('cottage and bell').results.slice(0,2).map(r=>r.id),['chalet','harbor-bell']);
  await assert.rejects(previewAsset('../unknown'),/catalog/);
});
