import test from 'node:test';
import assert from 'node:assert/strict';
import {materialLibrary,tiles,surfaces} from './materials.js';
import {sailingShip,harbor} from './maritime.js';
import {Scene,PerspectiveCamera} from 'three/webgpu';
import {environment,climate} from './climate.js';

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

test('inland weather omits surf and leaving one region releases only its own voices',()=>{
  const ctx={scene:new Scene(),camera:new PerspectiveCamera(),seed:42},voices=new Map();
  const mixer={loop(id,n,{key}){if(n)voices.set(key,id);else voices.delete(key)}};
  const hill=environment(ctx),port=environment({...ctx,scene:new Scene()},{coastal:true});
  hill.step(30,mixer);
  assert.deepEqual([...voices.values()],['wind']);
  port.step(30,mixer);
  assert.deepEqual([...voices.values()],['wind','wind','surf']);
  port.dispose();assert.deepEqual([...voices.values()],['wind']);
  hill.dispose();assert.equal(voices.size,0);
});

test('inland lighting options are isolated, repeatable and bounded',()=>{
  for(const preset of ['alpine-dawn','forest-clearing','rainy-city']){
    const day=climate({preset,hour:12}),night=climate({preset,hour:0});
    assert.notEqual(day.zenith,night.zenith);
    assert.equal(day.sun,1);assert.equal(night.sun,0);
    assert.deepEqual(climate({preset,hour:24}),night);
    assert.deepEqual(climate({preset,hour:12}),day);
  }
  for(const bad of [{hour:25},{hour:-1},{light:1},{grade:2},{scatter:NaN},{constructor:1}])
    assert.throws(()=>climate(bad));
});
