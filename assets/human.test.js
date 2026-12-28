import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three/webgpu';
import {character} from './character.js';
import {sketchTools} from './sketch.js';

const build=options=>{
  const rig=character({meshMode:'sculpted',...options});
  const mesh=rig.group.getObjectByName('Sculpted body');
  assert.ok(mesh.isSkinnedMesh);
  return {rig,mesh};
};

test('the subdivided explorer has a closed, consistently oriented surface',()=>{
  const {mesh,rig}=build();
  const g=mesh.geometry,edges=new Map(),v=g.attributes.position.count;
  const idx=g.index.array;
  for(let i=0;i<idx.length;i+=3){
    for(let k=0;k<3;k++){
      const a=idx[i+k],b=idx[i+(k+1)%3];
      assert.notEqual(a,b);
      const key=Math.min(a,b)*v+Math.max(a,b);
      const item=edges.get(key)??{count:0,winding:0};
      item.count++;item.winding+=a<b?1:-1;
      edges.set(key,item);
    }
  }
  assert.equal(v-edges.size+idx.length/3,2);
  for(const {count,winding} of edges.values()){
    assert.equal(count,2);
    assert.equal(winding,0);
  }
  assert.ok(g.attributes.normal.array.every(Number.isFinite));
  assert.equal(g.groups.reduce((sum,item)=>sum+item.count,0),idx.length);
  rig.dispose();
});

test('skin weights remain normalized and the GPU rest surface stays fixed during motion',()=>{
  for(const size of [.85,1.15]){
    const {rig,mesh}=build({shoulders:size,hips:size,waist:size,headSize:size<1? .75:1.35,reach:size<1? .55:1.4});
    const {skinWeight,skinIndex,position}=mesh.geometry.attributes;
    for(let i=0;i<position.count;i++){
      let sum=0;
      for(let j=0;j<4;j++){
        sum+=skinWeight.getComponent(i,j);
        assert.ok(skinIndex.getComponent(i,j)<mesh.skeleton.bones.length);
      }
      assert.ok(Math.abs(sum-1)<1e-6);
    }
    function sample(){
      rig.group.updateMatrixWorld(true);
      const points=[];
      for(let i=0;i<position.count;i+=37){
        const p=mesh.applyBoneTransform(i,new Vector3().fromBufferAttribute(position,i));
        points.push(...p.toArray());
      }
      assert.ok(points.every(Number.isFinite));
      return points;
    }
    const rest=sample(),version=position.version;
    for(let i=0;i<60;i++)rig.step(1/60,{forward:2,crouch:i>40});
    assert.notDeepEqual(sample(),rest);
    assert.equal(position.version,version);
    rig.reset();assert.deepEqual(sample(),rest);
    let disposed=false;
    mesh.geometry.addEventListener('dispose',()=>disposed=true);
    rig.dispose();
    assert.ok(disposed);
  }
});

test('anatomy edits preserve identity and select the appropriate mesh',()=>{
  const {edit,preset}=sketchTools();
  const {body}=edit('broader shoulders and a slimmer waist',preset('explorer'));
  assert.equal(body.shoulders,1.1);
  assert.equal(body.waist,.9);
  assert.equal(body.meshMode,'sculpted');
  assert.throws(()=>character({...body,hips:3}));
  for(const style of ['robot','cat']){
    const rig=character({...preset(style),meshMode:'sculpted'});
    assert.equal(rig.group.getObjectByName('Sculpted body'),undefined);
    rig.dispose();
  }
});
test('Adventure uses a separate adult profile and keeps the animated bindings and edits',()=>{
  const normal=build(),rig=character({meshMode:'adventure',details:{hair:'#533022',scarf:'#ad2632',hairLength:3}});
  const body=rig.group.getObjectByName('Adventure body');
  assert.ok(body.isSkinnedMesh);
  assert.equal(body.skeleton.bones.length,normal.mesh.skeleton.bones.length);
  assert.ok(rig.joints.head.scale.x<normal.rig.joints.head.scale.x*.6);
  assert.ok(rig.joints.leftShoulder.position.y>normal.rig.joints.leftShoulder.position.y*1.25);
  assert.ok(rig.group.getObjectByName('Adventure details'));
  const geos=new Set(),disposed=new Set();
  rig.group.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry;
    geos.add(g);
    g.addEventListener('dispose',()=>disposed.add(g));
    for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite));
  });
  for(let i=0;i<90;i++)rig.step(1/60,{forward:3,right:.5,crouch:i>45});
  rig.group.updateMatrixWorld(true);
  for(let i=0;i<body.geometry.attributes.position.count;i+=21){
    const v=body.getVertexPosition(i,new Vector3());
    assert.ok(v.toArray().every(Number.isFinite));
  }
  rig.dispose();normal.rig.dispose();
  assert.equal(geos.size,disposed.size);
  const {edit,preset,details}=sketchTools();
  const hero={...preset('explorer'),meshMode:'adventure'};
  const edited=edit('wider shoulders and a red scarf',hero).body;
  assert.equal(edited.meshMode,'adventure');
  assert.equal(edited.details.scarf,'#c7443c');
  assert.equal(edited.details.backpack,undefined);
  assert.equal(details(edit('remove hair',hero).body.details).bald,true);
});
