import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,BoxGeometry,PerspectiveCamera,Mesh,MeshStandardMaterial,MeshBasicMaterial,
  InstancedMesh,Group,Matrix4,AmbientLight} from 'three';
import {analyze} from './scene.mjs';
import {settings,argumentsFor,summarize} from './inspect.mjs';
import {connection} from './mcp.mjs';

function fixture(){
  const scene=new Scene(),camera=new PerspectiveCamera(60,1,.1,100);
  camera.position.z=8;
  function box(name,x=0,y=0,z=0){
    const node=new Mesh(new BoxGeometry(1,1,1),new MeshBasicMaterial());
    node.name=name;
    node.position.set(x,y,z);
    scene.add(node);
    return node;
  }
  const inspect=(cfg,vs)=>analyze(scene,camera,settings(cfg),vs);
  return {box,scene,camera,inspect};
}
const codes=r=>r.issues.map(x=>x.code);
test('explicit project scope, option precedence and finite inputs',()=>{
  assert(!connection('.').mcpServers.geppetto.args.includes('--inspect'));
  assert(connection('.',true).mcpServers.geppetto.args.includes('--inspect'));
  assert.equal(settings({ticks:9},argumentsFor(['--ticks','0'])).ticks,0);
  for(const cfg of [{ticks:-1},{limit:51},{seed:NaN},{groundY:0,terrain:'Hill'},{paths:[{}]},
    {objects:[{name:'x'},{name:'x'}]},{budget:1}])assert.throws(()=>settings(cfg));
  assert.throws(()=>argumentsFor(['--ticks','-5']));
  assert.throws(()=>argumentsFor(['--other']));
});
test('material, lighting, layer, hidden ancestor and frustum checks',()=>{
  const {box,scene,inspect}=fixture();
  const a=box('target',50),b=box('other');
  b.material=new MeshStandardMaterial();
  const hidden=new Group();
  hidden.visible=false;
  hidden.add(box('nested'));
  scene.add(hidden);
  const cfg={objects:[{name:'target',focus:true},{name:'nested',focus:true}]};
  const r=inspect(cfg);
  assert.equal(r.counts.meshes,2);
  assert.equal(r.counts.inFrustum,1);
  assert.deepEqual(codes(r),['noLighting','outsideFrame','noVisibleBounds']);
  scene.add(new AmbientLight());
  a.position.x=0;
  a.material.opacity=1.1;
  b.layers.set(3);
  assert.deepEqual(codes(inspect({})),['invalidOpacity']);
  a.material.opacity=0;
  assert.deepEqual(codes(inspect({})),['checkMaterial','emptyView']);
});
test('world bounds, mesh ground, variable tolerances and truncation',()=>{
  const {box,inspect,scene}=fixture();
  const parent=new Group();
  parent.position.y=1.25;
  parent.add(box('tower'));
  scene.add(parent);
  box('base',.75,1.25);
  box('ground',0,-.5).scale.x=8;
  const cfg={terrain:'ground',objects:[{name:'tower',solid:true,grounded:true},{name:'base',solid:true}]};
  const r=inspect(cfg);
  assert.deepEqual(codes(r),['floating','boundsOverlap']);
  assert.equal(r.issues[0].gap,.75);
  assert.equal(r.issues[1].depth,.25);
  assert.deepEqual(r,inspect(cfg));
  assert.equal(summarize(r,1).omitted,1);
  assert.deepEqual(codes(inspect({...cfg,groundTolerance:.75,overlapTolerance:.25})),[]);
  assert(codes(inspect({...cfg,terrain:'missing'})).includes('noGroundSample'));
  assert(codes(inspect({...cfg,terrain:undefined,groundY:2})).includes('buried'));
});
test('estimates account for instancing and camera clearance',()=>{
  const {scene,box,inspect}=fixture();
  const m=new InstancedMesh(new BoxGeometry(),new MeshBasicMaterial(),3);
  for(let i=0;i<3;i++)m.setMatrixAt(i,new Matrix4().makeTranslation(i,0,0));
  scene.add(m);box('wall',0,0,8);
  const r=inspect({objects:[{name:'wall',solid:true}],budgets:{triangles:45}});
  assert.equal(r.counts.triangles,48);
  assert.deepEqual(codes(r),['cameraInsideBounds','overBudget']);
});
test('bounded routes allow detours, detect thin barriers and report missing coverage',()=>{
  const {box,inspect}=fixture();
  const m=box('wall');
  m.scale.set(.02,1,6);
  const run=(opts={})=>inspect({objects:[{name:'wall',solid:true}],
    paths:[{id:'gate',from:[-2,0],to:[2,0],...opts}]});
  assert.deepEqual(codes(run()),[]);
  assert.deepEqual(codes(run({padding:1})),['noGridRoute']);
  assert.deepEqual(codes(run({to:[0,0]})),['endBlocked']);
  assert.deepEqual(codes(run({step:.05})),['gridLimit']);
  box('wall');
  assert.deepEqual(codes(run()),['ambiguousName','incompleteObstacles']);
});
test('generator footprint and doorway checks are independent of room interiors',()=>{
  const {inspect,scene}=fixture();
  const group=new Group();scene.add(group);
  const house={kind:'test',id:1,group:new Group(),door:{x:0,z:1},approach:{x:0,z:3},inside:{x:0,z:0,w:2,d:2}};
  const village={group,height:()=>0,houses:[house],blocked:(x,z,r)=>r>.4&&z<1};
  group.add(house.group);
  house.group.position.y=1;
  assert.deepEqual(codes(inspect({doorRadius:.5},[village])),['emptyView','floating','doorBlocked']);
});
