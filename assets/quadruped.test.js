import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three/webgpu';
import {character} from './character.js';
import {sketchTools} from './sketch.js';

const {preset}=sketchTools();
for(const style of ['fox','dog','cat','wolf','horse']){
  test(style+' has a continuous bound surface and four grounded soles',()=>{
    const rig=character({...preset(style),meshMode:'adventure'});
    const mesh=rig.group.getObjectByName('Adventure quadruped');
    const {index,attributes}=mesh.geometry,edges=new Map();
    const n=attributes.position.count;
    for(let i=0;i<index.count;i+=3)for(let j=0;j<3;j++){
      const a=index.array[i+j],b=index.array[i+(j+1)%3];
      assert.notEqual(a,b);
      const id=Math.min(a,b)*n+Math.max(a,b);
      edges.set(id,(edges.get(id)||0)+1);
    }
    assert.ok([...edges.values()].every(count=>count===2));
    assert.equal(n-edges.size+index.count/3,2);
    assert.ok(attributes.color.array.every(Number.isFinite));
    const feet=mesh.skeleton.bones.filter(b=>b.name.endsWith('Foot'));
    assert.equal(feet.length,4);
    const p=new Vector3();
    const soles=feet.map(foot=>{
      const id=mesh.skeleton.bones.indexOf(foot);
      const candidates=[];
      for(let i=0;i<n;i++){
        if(attributes.skinIndex.getX(i)===id&&attributes.skinWeight.getX(i)>.9999)candidates.push(i);
      }
      assert.ok(candidates.length>8);
      return candidates;
    });
    function floor(){
      rig.group.updateMatrixWorld(true);
      return soles.map(indices=>Math.min(...indices.map(i=>mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld).y)));
    }
    assert.ok(floor().every(y=>Math.abs(y)<.002),String(floor()));
    const before=attributes.position.version;
    for(const input of [{forward:.8},{forward:2.1},{forward:5},{right:1},{crouch:true}]){
      for(let i=0;i<48;i++){
        rig.step(1/60,input);
        if(i%8===0)assert.ok(floor().every(y=>Number.isFinite(y)&&y>=-.002));
      }
    }
    assert.equal(attributes.position.version,before);
    rig.reset();
    assert.ok(floor().every(y=>Math.abs(y)<.002));
    rig.dispose();
  });
}
test('animal motion supports drawing extremes and Classic remains available',()=>{
  for(const literal of [0,100])for(const style of ['cat','horse']){
    const spec={...preset(style),meshMode:'adventure',legs:.75,reach:1.4,width:1.3,back:.78,headSize:1.35,
      drawing:{literal,limb:.24,torso:.38,head:1.45,ink:'#433221'},
      details:{longNeck:true,scarf:'#882211',spots:'#413220'}};
    const rig=character(spec);
    rig.step(1/60,{forward:2},{airborne:true});
    rig.group.updateMatrixWorld(true);
    const mesh=rig.group.getObjectByName('Adventure quadruped');
    for(let i=0;i<mesh.geometry.attributes.position.count;i+=37)
      assert.ok(mesh.getVertexPosition(i,new Vector3()).toArray().every(Number.isFinite));
    rig.dispose();
    const old=character({...spec,meshMode:'classic'});
    assert.equal(old.group.getObjectByName('Adventure quadruped'),undefined);
    old.dispose();
  }
});
