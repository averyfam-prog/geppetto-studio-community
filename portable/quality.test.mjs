import {quality} from './quality.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {analyze} from './scene.mjs';
import {settings} from './inspect.mjs';
import * as T from 'three';
test('advisory exposure, silhouette and detail measurements clear after repair',()=>{
  const pixels=new Uint8Array(160*90*4);
  const scene={targets:{hero:{framed:true,screen:[.5,.5],heightFraction:.2}},counts:{triangles:10}};
  const codes=()=>quality(pixels,160,90,scene).warnings.map(w=>w.code);
  assert(codes().includes('very-dark'));pixels.fill(255);
  assert(codes().includes('washed-out'));assert(codes().includes('low-local-contrast'));
  for(let x=0;x<80;x++)for(let y=0;y<90;y++)pixels.fill(30,4*(x+y*160),4*(x+y*160+1));
  assert.deepEqual(codes(),[]);
  assert.equal(quality(pixels,160,90,scene,{counts:{triangles:40}}).warnings[0].code,'geometry-jump');
});
test('focus diagnostics sample a declared blocker',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.1,100);
  camera.position.z=10;
  const hero=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());hero.name='hero';hero.scale.setScalar(.05);
  const rock=hero.clone();rock.position.z=5;rock.name='rock';rock.scale.setScalar(2);
  scene.add(hero,rock);
  const run=()=>analyze(scene,camera,settings({objects:[{name:'hero',focus:true},{name:'rock',solid:true}]})).visibility.map(w=>w.code);
  assert.deepEqual(run(),['tiny-focus','possible-occlusion']);rock.position.x=4;hero.scale.setScalar(1);assert.deepEqual(run(),[]);
});

test('view cost warnings use measured CPU and preserve intentional exceptions',()=>{
  const cfg=settings({maxSubmitMs:5,exceptions:[{code:'very-dark',reason:'Night scene'}]});
  assert.equal(cfg.timing,true);
  const run=medianSubmitMs=>quality(new Uint8Array(400),10,10,{timing:{medianSubmitMs}},null,cfg);
  assert.equal(run(9).warnings.at(-1).code,'expensive-view');
  assert.equal(run(4).warnings.some(w=>w.code==='expensive-view'),false);
  assert.equal(run(9).accepted[0].reason,'Night scene');
});
