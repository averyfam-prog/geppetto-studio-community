import {player} from './character.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {village,villager,building,countryside} from './village/index.js';
import {Vector3,Raycaster} from 'three/webgpu';

test('every door admits a walker, side walls and the hearth stop a sprint',()=>{
  for(const seed of [0,42,4294967295]){
    const v=village({seed,rows:5,spacing:13,lane:10,residents:0,landscape:false});
    assert.equal(v.houses.length,11);
    for(const h of v.houses){
      const dx=Math.sin(h.yaw),dz=-Math.cos(h.yaw);
      const p=v.move(h.approach,4*dx,4*dz);
      assert.equal(v.locate(p.x,p.z),h);
      const wall=v.move(p,dx*20,dz*20);
      assert.equal(v.locate(wall.x,wall.z),h);
      const side=v.move(p,-dz*12,dx*12);
      assert.equal(v.locate(side.x,side.z),h);
      const q=v.move(p,-dx*4,-dz*4);
      assert.equal(v.locate(q.x,q.z),null);
      assert.ok(Math.hypot(q.x-h.approach.x,q.z-h.approach.z)<1e-6);
      assert.ok(v.blocked(h.door.x-dz*2,h.door.z+dx*2));
    }
    v.dispose();
  }
});
test('generated door has a real mesh opening and the walls fill both sides',()=>{
  for(const kind of ['hall','bookshop','cottage','inn','smithy']){
    const b=building({kind,door:1.6,width:7,depth:6});
    b.group.updateMatrixWorld(true);
    function hit(x){return new Raycaster(new Vector3(x,1.65,5),new Vector3(0,0,-1),0,2.6).intersectObject(b.group).length;}
    assert.equal(hit(0),0);assert.ok(hit(-2)&&hit(2));b.dispose();
  }
});
test('seeded layouts, articulated walking and resets repeat',()=>{
  const v=village({landscape:false,rows:2,seed:33,residents:6});
  const b=village({landscape:false,rows:2,seed:33,residents:0});
  assert.deepEqual(v.houses.map(h=>h.inside),b.houses.map(h=>h.inside));
  const start=v.people.map(p=>({...p.state}));
  function walk(){
    for(let i=0;i<900;i++)v.step(1/60,v.start);
    return v.people.map(p=>({...p.state}));
  }
  const end=walk();
  for(const [i,p] of end.entries()){
    assert.ok(Math.hypot(p.x-start[i].x,p.z-start[i].z)>2);
    assert.ok(!v.blocked(p.x,p.z));
  }
  v.reset();assert.deepEqual(walk(),end);v.dispose();b.dispose();
});
test('meadow ground matches the drawn terrain and compositions retire cleanly',()=>{
  const v=countryside({trees:5,season:'autumn',clearing:30});
  for(const x of [-67,20,51,93]){
    const hit=new Raycaster(new Vector3(x,180,27),new Vector3(0,-1,0)).intersectObject(v.group.children[0])[0];
    assert.ok(Math.abs(hit.point.y-v.height(x,27))<.001);
  }
  v.dispose();
  assert.throws(()=>village({rows:0}),/rows/);
  assert.throws(()=>building({width:3}),/width/);
  assert.throws(()=>villager({trade:'unknown'}),/trade/);
});

test('storybook retains layout, ground and movement of classic lighting',()=>{
  const a=village({seed:981}),b=village({seed:981,style:'classic'});
  assert(a.group.userData.storybook&&!b.group.userData.storybook);
  assert.throws(()=>village({style:'bad'}));
  assert.deepEqual(a.houses.map(h=>h.door),b.houses.map(h=>h.door));
  for(let i=-80;i<80;i++){
    assert.equal(a.height(i,18),b.height(i,18));
    assert.equal(a.blocked(i,18),b.blocked(i,18));
    assert.deepEqual(a.move(a.start,.2,-.5),b.move(b.start,.2,-.5));
  }
  a.dispose();b.dispose();
});

test('surface cache reuses materials and retires generated maps with the village',()=>{
  const v=village({rows:1,residents:0,trees:0});
  const woods=new Set(),offsets=new Set();
  v.group.traverse(o=>{
    if(o.material?.name==='wood'){
      const a=o.geometry.attributes.surfaceShift;
      assert.equal(a.count,o.count);
      for(let i=0;i<a.count;i++)offsets.add(a.getX(i));
    }
  });
  assert(offsets.size>30);
  v.group.traverse(o=>{if(o.material?.name==='wood')woods.add(o.material);});
  assert.equal(woods.size,1);
  const [wood]=woods;
  assert(wood.normalMap.image.data.some(x=>x!==255));
  assert(wood.map.generateMipmaps);
  assert.notDeepEqual(wood.roughnessMap.image.data,wood.map.image.data);
  let retired=0;
  wood.roughnessMap.addEventListener('dispose',()=>retired++);
  wood.map.addEventListener('dispose',()=>retired++);
  v.dispose();
  assert.equal(retired,2);
});

test('street detail has bounded batches, hysteresis and clear entrances',()=>{
  const v=village({seed:42,rows:3,residents:0,trees:0});
  const border=v.group.getObjectByName('Street borders');
  assert(border.children.length>0&&border.children.length<=20);
  for(const lod of border.children){
    assert(lod.levels[1].hysteresis>0);
    const tuft=lod.levels[0].object;
    assert(tuft.children.length<6);
    for(const mesh of tuft.children)for(let i=0;i<mesh.count;i++){
      const z=mesh.instanceMatrix.array[i*16+14]+lod.position.z;
      for(const h of v.houses)assert(Math.abs(h.door.z-z)>1.5);
    }
  }
  v.dispose();
});

test('weather and chimney trails rewind without changing navigation',()=>{
  assert.throws(()=>village({weather:'bad'}));
  const v=village({rows:1,residents:0,weather:'rain'});
  function frame(){
    for(let i=0;i<50;i++)v.step(1/60,v.start);
    return ['Hearth smoke','Swifts'].map(n=>v.group.getObjectByName(n).instanceMatrix.array.slice());
  }
  const a=frame();
  assert.notDeepEqual(frame(),a);
  v.reset();
  assert.deepEqual(frame(),a);
  v.dispose();
});

test('player controller enters and leaves every doorway and stops at walls and map edge',()=>{
  const v=village({rows:2,lane:16,spacing:15,trees:200,residents:0});
  const p=player({...v.playerOptions(),walk:2});
  for(const h of v.houses){
    p.reset();
    p.group.position.set(h.approach.x,.04,h.approach.z);
    p.group.rotation.y=-h.yaw;
    for(let i=0;i<100;i++)p.step(1/60,{forward:1});
    assert.equal(v.locate(p.group.position.x,p.group.position.z)?.id,h.id);
    for(let i=0;i<100;i++)p.step(1/60,{forward:-1});
    assert.equal(v.locate(p.group.position.x,p.group.position.z),null);
    p.group.position.x+=Math.cos(h.yaw)*2;
    p.group.position.z+=Math.sin(h.yaw)*2;
    for(let i=0;i<100;i++)p.step(1/60,{forward:1});
    assert.equal(v.locate(p.group.position.x,p.group.position.z),null);
  }
  p.reset();
  p.group.position.set(0,v.height(0,v.radius-1)+.04,v.radius-1);
  for(let i=0;i<90;i++)p.step(1/60,{forward:-1});
  assert(p.group.position.z<=v.radius-.28);
  p.dispose();v.dispose();
});

test('snow covers gentle terrain without moving the ground or obstacles',()=>{
  const options={rows:1,residents:0,trees:25};
  const dry=village(options),wet=village({...options,weather:'snow'});
  const find=(v,name)=>{
    let mesh;
    v.group.traverse(o=>{if(o.material?.name===name)mesh=o;});
    return mesh.geometry.attributes;
  };
  const a=find(dry,'grass'),b=find(wet,'snow');
  assert.deepEqual(a.position.array,b.position.array);
  const center=a.position.count/2;
  assert(b.color.getZ(center)>a.color.getZ(center));
  assert.notDeepEqual(a.color.array,b.color.array);
  assert.deepEqual(dry.playerOptions().solids,wet.playerOptions().solids);
  dry.dispose();wet.dispose();
});

test('stone relief uses one shared beveled mesh with independent height data',()=>{
  const v=village({rows:1,residents:0,trees:0});
  const paving=[];
  v.group.traverse(o=>{if(o.material?.name==='paving')paving.push(o);});
  assert.equal(paving.length,1);
  const [road]=paving;
  assert(road.count>300&&road.material.positionNode);
  assert(road.geometry.attributes.normal.getY(24)>.98);
  assert(road.geometry.index.array.every(i=>i<25));
  assert(new Set(road.material.roughnessMap.image.data.filter((_,i)=>i%4===2)).size>40);
  v.dispose();
});

test('hearth light and embers follow the room and rewind with moving shadows',()=>{
  const v=village({rows:1,trees:0,residents:2,architecture:{hall:{furnished:false}}});
  const [h,,empty]=v.houses;
  const lamp=v.group.getObjectByName('Hearth glow');
  assert(!empty.group.getObjectByName('Fire bed'));
  const sheets=[];
  v.group.traverse(o=>{if(o.name==='Hearth flame')sheets.push(o);});
  assert.equal(sheets.length,4);
  assert.equal(new Set(sheets.map(s=>s.material)).size,1);
  assert.equal(new Set(sheets.map(s=>s.geometry.attributes.firePhase.getX(0))).size,4);
  function frame(){
    for(let i=0;i<32;i++)v.step(1/60,h.inside);
    return [lamp.intensity,h.group.getObjectByName('Rising embers').instanceMatrix.array.slice(),
      v.group.getObjectByName('Foot contact').instanceMatrix.array.slice()];
  }
  const first=frame();
  assert(lamp.intensity>2&&v.locate(lamp.position.x,lamp.position.z)===h);
  assert.notDeepEqual(first,frame());
  v.reset();assert.equal(lamp.intensity,0);
  assert.deepEqual(first,frame());
  v.dispose();
});

test('detailed forest shares crowns and preserves classic tree obstacles',()=>{
  const a=village({rows:1,residents:0}),b=village({rows:1,residents:0,style:'classic'});
  assert.deepEqual(a.playerOptions().solids,b.playerOptions().solids);
  assert(a.group.getObjectByName('Spruces').count>0);
  assert(!b.group.getObjectByName('Spruces'));
  a.dispose();b.dispose();
});

test('wet reflections only mark the exposed street and leave movement intact',()=>{
  const opts={rows:1,residents:0,trees:0};
  const wet=village({...opts,weather:'rain'}),dry=village(opts);
  const marked=v=>{
    const list=[];
    v.group.traverse(o=>{if(o.material?.userData.wetStreet)list.push(o.material.name);});
    return list;
  };
  assert.deepEqual(marked(wet),['paving']);
  assert.deepEqual(marked(dry),[]);
  assert.deepEqual(wet.playerOptions().solids,dry.playerOptions().solids);
  wet.dispose();dry.dispose();
});
