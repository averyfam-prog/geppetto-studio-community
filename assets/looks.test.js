import test from 'node:test';
import assert from 'node:assert/strict';
import {artStyle,sceneStyle} from './looks.js';
import {dressStreet} from './street-art.js';
import {Group} from 'three/webgpu';

const styles=['cinematic','dark-fantasy','cel','sci-fi','retro'];
test('automatic scenes use cinematic while village and explicit looks take priority',()=>{
  assert.equal(artStyle(),undefined);
  for(const id of styles)assert.equal(artStyle(id),id);
  const scene=new Group(),village=new Group();
  scene.add(village);
  assert.equal(sceneStyle(scene),'cinematic');
  assert.equal(sceneStyle(scene,'classic'),'classic');
  village.userData.classicVillage=true;
  assert.equal(sceneStyle(scene),'classic');
  village.userData.storybook=true;
  assert.equal(sceneStyle(scene),'storybook');
  assert.equal(sceneStyle(scene,'cel'),'cel');
  village.visible=false;
  assert.equal(sceneStyle(scene),'cinematic');
  for(const id of ['storybook','constructor','__proto__',true,{}])
    assert.throws(()=>artStyle(id),/Unknown Studio art style/);
});

test('street dressing is repeatable and leaves the street layout unchanged',()=>{
  const street=Object.freeze({seed:7,rows:3,edge:6,half:16,spacing:12,roadWidth:5,head:-24,roadEnd:24});
  function snapshot(style){
    const root=new Group();
    root.userData.street=street;
    dressStreet(root,style,false)?.(2);
    assert.ok(root.children.length);
    return root.children.map(o=>{
      assert.ok(o.isInstancedMesh);
      assert.ok(o.instanceMatrix.array.every(Number.isFinite));
      return o.instanceMatrix.array;
    });
  }
  for(const id of styles)assert.deepEqual(snapshot(id),snapshot(id));
});
