import test from 'node:test';
import assert from 'node:assert/strict';
import {Mesh,Group} from 'three/webgpu';
import {room} from './room.js';

test('cutaway stays on the shadow camera, transitions and restores nested meshes',()=>{
  const roof=new Group(),m=new Mesh(),sun=room.sun();
  m.layers.enable(2);roof.add(m);
  const r=room({roof,power:10,outside:0});
  const p={x:0,y:1,z:0};
  assert.equal(r.step(.1,p),true);
  assert.ok(m.castShadow&&m.layers.test(sun.shadow.camera.layers)&&!m.layers.isEnabled(0));
  assert.ok(r.light.intensity>0&&r.light.intensity<10);
  assert.equal(r.step(.1,{...p,y:5}),false);
  assert.equal(m.layers.mask,5);
  r.step(.1,p);r.dispose();sun.dispose();
  assert.equal(m.castShadow,false);assert.equal(m.layers.mask,5);
});
test('wall absorption handles parallel rays, crossings and inside pairs',()=>{
  const r=room({wall:.5}),p={x:0,y:1,z:0},a={...p,x:-9},b={...p,x:9};
  assert.equal(r.occlusion(p,p),0);
  assert.equal(r.occlusion(a,p),.5);
  assert.equal(r.occlusion(a,b),.75);
  assert.equal(r.occlusion({...a,y:8},{...b,y:8}),0);
  assert.throws(()=>room.sun({resolution:17}),/resolution/);
  r.dispose();
});
