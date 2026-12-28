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
