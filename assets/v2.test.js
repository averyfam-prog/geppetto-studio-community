import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three/webgpu';
import {wgslFn,uv,uniform,reflector} from 'three/tsl';
import {bundle,catalog} from './library.js';
import {random} from '../simulation.js';
import {isolateMirror} from './reflection.js';

const studio={THREE:{...T,wgslFn,uv,uniform,reflector,isolateMirror},random};
const assets=Function('Studio',bundle(catalog())+'\nreturn Assets;')(studio);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b);

test('alpine composition builds and steps with validated controls',()=>{
  const source=readFileSync(new URL('examples/tarn.js',import.meta.url),'utf8');
  const scene=new T.Scene(),camera=new T.PerspectiveCamera();
  Function('Studio','Assets',source)({...studio,start:init=>{
    const update=init({scene,camera,seed:42});
    for(const tick of [0,25,145]) update(1/60,{},tick);
  }},assets);
  assert.equal(scene.children.filter(x=>x.isGroup).length,7);
});

test('height sampler agrees with a ray cast on both triangle halves',()=>{
  const g=assets.make('river-valley',42,{resolution:16});
  for(const x of [-2.95,-1.34,0.213,2.99]) for(const z of [-1.9,0.04,1.92]){
    const ray=new T.Raycaster(new T.Vector3(x,5,z),new T.Vector3(0,-1,0));
    near(g.userData.heightAt(x,z),ray.intersectObject(g)[0].point.y);
  }
});

test('vortex velocity follows a particle between wraps',()=>{
  const g=assets.make('vortex-field',9), mat=new T.Matrix4();
  function at(t){
    g.userData.update(t);
    g.children[0].getMatrixAt(0,mat);
    return new T.Vector3().setFromMatrixPosition(mat);
  }
  const v=g.userData.velocityAt(...at(30).toArray());
  assert.ok(at(30.1).sub(at(29.9)).multiplyScalar(300).distanceTo(v)<0.001);
});

test('straight spine spans five units and meadow visits start on a bloom',()=>{
  const spine=assets.make('wave-spine',42,{amplitude:0});
  near(spine.userData.tip.x,2.5);
  const meadow=assets.make('pollinator-meadow',42), mat=new T.Matrix4();
  const first=i=>{
    meadow.children[i].getMatrixAt(0,mat);
    return new T.Vector3().setFromMatrixPosition(mat);
  };
  near(first(3).distanceTo(first(2)),0.144);
});

test('music keeps downbeats fixed while delaying offbeats',()=>{
  const score=swing=>assets.make('glass-ostinato',42,{bpm:120,swing}).userData.score;
  const a=score(0),b=score(0.4);
  b.forEach(({hz,time},i)=>{
    near(hz,a[i].hz);
    near(time-a[i].time,i%2?0.1:0);
  });
  near(a.at(-1).hz,220);
});

test('Bezier midpoint moves half the handle delta and one Fourier term is sine',()=>{
  const y=lift=>assets.make('bezier-lab',42,{lift}).userData.pointAt(0.5).y;
  near(y(2)-y(0),1);
  const f=assets.make('fourier-lab',42,{terms:1}).userData.valueAt;
  near(f(Math.PI/2),0.82);
  near(f(Math.PI),0);
});
