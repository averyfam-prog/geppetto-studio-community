import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Mesh,BoxGeometry,MeshBasicMaterial} from 'three/webgpu';
import {wetRoads} from './reflection.js';
import {quest} from './quest.js';

test('rain ignores actors with material arrays',()=>{
  const scene=new Scene();
  scene.add(new Mesh(new BoxGeometry(),[new MeshBasicMaterial()]));
  assert.doesNotThrow(()=>wetRoads(scene,'high'));
});

test('quest options preserve the player preset and delegate styling',()=>{
  const original=globalThis.window;
  try{
    globalThis.window={Studio:{start:(_,options)=>options}};
    assert.deepEqual(quest(()=>{},{style:'cel'}),{style:'cel',shadows:true,controls:{preset:'player',arrows:true,buttons:[]}});
  }finally{
    if(original===undefined)delete globalThis.window;
    else globalThis.window=original;
  }
});
