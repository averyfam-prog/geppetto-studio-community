import test from 'node:test';
import assert from 'node:assert/strict';
import {materialLibrary,tiles,surfaces} from './materials.js';
import {sailingShip,harbor} from './maritime.js';
import {climate} from './climate.js';

test('repeatable material channels and bounded weather',()=>{
  for(const name of Object.keys(surfaces)){
    const opts={seed:99,size:64},data=tiles(name,opts);
    assert.deepEqual(data,tiles(name,opts));
    assert.notDeepEqual(data.albedo,tiles(name,{...opts,seed:42}).albedo);
    assert.equal(data.normal.length,64*64*4);
  }
  assert.throws(()=>tiles('invalid'));
  assert.throws(()=>climate({cloud:-1}));
  assert.ok(climate({preset:'storm-squall'}).rain>0);
});
test('shared maritime maps, local UVs and wind returning to rest',()=>{
  const materials=materialLibrary({size:64});
  assert.equal(materials.get('oak'),materials.get('oak'));
  const ship=sailingShip({materials});
  for(const root of [ship,harbor({materials})])root.traverse(o=>{
    if(o.material?.map)assert.ok(o.geometry.attributes.uv.array.every(Number.isFinite));
  });
  const p=ship.children[0].children[0].geometry.attributes.position.array,rest=p.slice();
  ship.userData.wind(8,1);assert.notDeepEqual(p,rest);
  ship.userData.wind(8,0);assert.deepEqual(p,rest);
  materials.dispose();assert.equal(materials.count,0);
});
