import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Scene,PerspectiveCamera,Group,MeshBasicMaterial,Raycaster,DoubleSide} from 'three/webgpu';
import {world,worldPlan} from './world/index.js';
import {makeLand,presets} from './world/land.js';
import {ground} from './world/tiles.js';

for(const id of Object.keys(presets)){
  test(id+' neighboring edges and barycentric height match the actual triangles',()=>{
    const land=makeLand(id,42);
    const material=new MeshBasicMaterial({side:DoubleSide});
    const m=ground(land,-1,-1,material), n=ground(land,0,-1,material);
    const a=m.geometry.attributes,b=n.geometry.attributes;
    for(let i=0;i<=20;i++){
      for(const field of ['position','color']){
        assert.deepEqual(new Vector3().fromBufferAttribute(a[field],i*21+20),new Vector3().fromBufferAttribute(b[field],i*21));
      }
    }
    const ray=new Raycaster();
    for(let i=0;i<24;i++){
      const x=-land.tile*((i+0.4)/25),z=-land.tile*((i*13%24+0.6)/25);
      ray.set(new Vector3(x,500,z),new Vector3(0,-1,0));
      const [hit]=ray.intersectObject(m);
      assert.ok(hit&&Math.abs(hit.point.y-land.groundAt(x,z))<0.0001);
    }
  });
  test(id+' recreates scenery independently of discovery order',()=>{
    const a=makeLand(id,167),b=makeLand(id,167);
    const first=a.trees(0,0);
    assert.ok(first.length>0);
    for(let i=0;i<6;i++) b.trees(i-2,2-i);
    assert.deepEqual(first,b.trees(0,0));
    assert.notDeepEqual(first,makeLand(id,168).trees(0,0));
    for(const tree of first){
      const {height,trail}=a.sample(tree.x,tree.z);
      assert.equal(tree.y,height);
      assert.ok(height>0&&trail>=2.8);
    }
  });
  test(id+' preserves a traversable route and dry landmark sites across 100 seeds',()=>{
    for(let i=0;i<100;i++){
      const land=makeLand(id,i);
      for(let j=-1;j<11;j++){
        const point=land.landmark(j);
        assert.ok(point.y>0,'submerged '+JSON.stringify({id,i,point}));
        for(let k=0;k<10;k++){
          const s=(j+k/10)*land.tile;
          const q=land.riverAt(s);
          assert.ok(Math.abs(Math.hypot(q.dx,q.dz)-1)<1e-6);
          assert.ok(land.groundAt(q.x,q.z)<0);
          if(id==='old-forest') assert.ok(land.routeAt(s).y>0);
        }
      }
    }
  });
}
function mockWater(){
  const g=new Group();
  for(const key of ['fit','configure','update','follow']) g.userData[key]=()=>{};
  return g;
}
test('world lifecycle keeps a bounded working set and releases retired buffers',()=>{
  const g=world(mockWater,'river-country',0,{radius:3}),w=g.userData;
  const scene=new Scene(),camera=new PerspectiveCamera();
  w.mount(scene,camera);
  const start=structuredClone(w.stats);
  assert.equal(start.active,49);
  const anchor=w.groundAt(14,22);
  let gone=0,meshesGone=0;
  g.traverse(o=>{
    o.geometry?.addEventListener('dispose',()=>gone++);
    if(o.name.startsWith('Ground ')) o.addEventListener('dispose',()=>meshesGone++);
  });
  for(let i=0;i<12;i++){
    w.update(i,{x:w.tile*i+1,y:10,z:0});
    assert.equal(w.stats.active,49);
    assert.equal(w.stats.near,9);
  }
  assert.ok(gone>=49);
  assert.equal(meshesGone,49);
  w.update(0,w.start);
  assert.equal(w.stats.built-w.stats.retired,49);
  assert.equal(w.stats.trees,start.trees);
  assert.equal(w.groundAt(14,22),anchor);
  w.dispose();w.dispose();
  assert.equal(w.stats.active,0);
  assert.equal(scene.fog,null);
  assert.equal(scene.children.length,0);
  assert.throws(()=>w.update(0,w.start));
});
test('reject malformed presets and options before building',()=>{
  for(const bad of [{mood:'storm'}, {radius:3.2}, {density:-1}, {trees:123}, {clouds:NaN}]){
    assert.throws(()=>world(mockWater,'swiss-alps',42,bad));
  }
  assert.throws(()=>makeLand('unknown',0));
  assert.throws(()=>makeLand('old-forest',-1));
});

test('profile detects intervening crests on sloping legs and reversed paths',()=>{
  const l=makeLand('swiss-alps',42);
  for(let i=-5;i<6;i++){
    const a={x:-120,y:90,z:i*31},b={x:455,y:146,z:-235+i*11};
    const p=l.profile(a,b);
    assert.ok(p.at>=0&&p.at<=1);
    assert.ok(Math.abs(l.profile(b,a).minClearance-p.minClearance)<1e-8);
    const dense=Array.from({length:3001},(_,k)=>{
      const t=k/3000;
      return a.y+(b.y-a.y)*t-Math.max(0,l.groundAt(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t));
    });
    const gap=Math.min(...dense);
    assert.ok(gap>=p.minClearance-1e-6 && gap-p.minClearance<0.75);
  }
  assert.equal(l.profile({x:0,z:0,y:1},{x:0,z:0,y:5}).minClearance,1);
  assert.throws(()=>l.profile({x:1,z:0},{x:1e7,z:0}));
});

test('reserved circles suppress plants without rerolling their neighbors',()=>{
  const a=makeLand('old-forest',42),b=makeLand('old-forest',42,{clearings:[[12,12,7]]});
  assert.deepEqual(a.trees(0,0).filter(t=>Math.hypot(t.x-12,t.z-12)>=7.55),b.trees(0,0));
  assert.equal(a.groundAt(12,12),b.groundAt(12,12));
});

test('planning queries and pier approaches match the game after reserving a clearing',()=>{
  const id='river-country',plan=worldPlan(id,57);
  const w=world(mockWater,id,57,{clearings:[[12,4,5]],radius:3}).userData;
  assert.deepEqual(plan.start,w.start);
  assert.deepEqual(plan.sites(-4,12),w.sites(-4,12));
  assert.throws(()=>plan.sites(1,257));
  for(let j=-40;j<40;j++){
    const p=plan.landing(j);
    assert.deepEqual(p,w.landing(j));
    assert.ok(w.groundAt(p.x,p.z)<0);
    assert.ok((p.edge-p.x)*p.side>0);
    assert.ok((p.bankX-p.edge)*p.side>0);
  }
  w.dispose();
});

test('tributaries connect to the visible channel and end in a flooded basin',()=>{
  for(const id of Object.keys(presets)){
    assert.equal(makeLand(id,42,{tributaries:false}).tributaryAt(0),null);
    for(let seed=0;seed<100;seed++){
      const l=makeLand(id,seed);
      for(let i=-2;i<4;i++){
        const mouth=l.tributaryAt(i);
        const mid=l.riverAt(mouth.s);
        for(let j=0;j<=40;j++){
          const p=l.tributaryAt(i,j/40);
          assert.ok(l.groundAt(p.x,p.z)<0);
          assert.ok(l.groundAt(mid.x+(mouth.x-mid.x)*j/40,mouth.z)<0);
        }
      }
    }
  }
});

test('trunks span signed tile boundaries without retaining external changes',()=>{
  const options={clearings:[[3,3,1]]};
  const p=worldPlan('old-forest',7,options);
  const t=p.treesNear(0,0,p.tile);
  assert.ok(t.length>60);
  assert.equal(t.filter(q=>q.x<0).length>0,true);
  assert.ok(t.every((q,i)=>q.trunkRadius>0&&(!i||q.distance>=t[i-1].distance)));
  const first={...t[0]};
  t[0].x=0;
  options.clearings[0][2]=99999;
  options.landmarks=false;
  for(let i=0;i<35;i++) p.treesNear(i*32,0,1);
  assert.deepEqual(p.treesNear(0,0,p.tile)[0],first);
  assert.equal(p.treesNear(first.x,first.z,0)[0].distance,0);
  assert.throws(()=>p.treesNear(0,0,100));
  assert.throws(()=>p.treesNear(1e30,0,1));
});

test('the horizon joins all four detailed borders and survives rolling cache wrap',()=>{
  const g=world(mockWater,'swiss-alps',17,{radius:3,horizon:4});
  const w=g.userData;
  assert.equal(w.viewDistance,7*w.tile);
  const geo=g.getObjectByName('Distant terrain').geometry;
  let freed=0;
  geo.addEventListener('dispose',()=>freed++);
  const attrs=geo.attributes;
  const vertex=(a,i)=>['position','normal','color'].flatMap(f=>new Vector3().fromBufferAttribute(a[f],i).toArray());
  const key=v=>v[0]+'|'+v[2];
  let initial;
  for(const [u,v] of [[-5,3],[99,-95],[-7,-7],[-5,3]]){
    w.update(0,{x:(u+0.2)*w.tile,y:90,z:(v+0.3)*w.tile});
    const edge=new Map();
    for(let i=0;i<attrs.position.count;i++){
      const a=vertex(attrs,i);
      assert.ok(a.every(Number.isFinite));
      edge.set(key(a),a);
    }
    let count=0;
    g.traverse(m=>{
      if(!m.name.startsWith('Ground ')) return;
      for(let j=0;j<=20;j++) for(const i of [j,j+420,21*j,21*j+20]){
        const b=vertex(m.geometry.attributes,i);
        if(!edge.has(key(b))) continue;
        count++;
        assert.deepEqual(edge.get(key(b)),b);
      }
    });
    assert.ok(count>=4*7*20);
    if(u===-5){
      if(initial) assert.deepEqual(edge,initial);
      initial=edge;
    }
  }
  w.dispose();
  assert.equal(freed,1);
});

test('predicted diagonal traversal and direct travel show the same objects',()=>{
  const g=world(mockWater,'old-forest',34,{radius:3});
  const w=g.userData;
  const snapshot=()=>{
    const data=[];
    g.getObjectByName('World tiles').traverse(m=>{
      if(!m.geometry) return;
      const a=m.geometry.attributes.position;
      data.push([m.name,m.count,a.count,a.getX(0),a.getY(a.count-1),
        m.instanceMatrix?.array[12],m.instanceMatrix?.array[14]].join('/'));
    });
    return data.sort();
  };
  for(let i=0;i<360;i++){
    w.update(i,{x:-7-i/4,y:3,z:-7.1-i/4});
    assert.ok(w.stats.pending<=96);
  }
  assert.ok(w.stats.hits>20);
  const continuous=snapshot();
  w.update(0,{x:731,y:3,z:347});
  w.update(1,{x:-96.75,y:3,z:-96.85});
  assert.deepEqual(snapshot(),continuous);
  w.dispose();
  assert.equal(w.stats.pending,0);
});

test('footprints remain inside vegetation setbacks on tight bends',()=>{
  for(const id of ['river-country','swiss-alps','old-forest']) for(const seed of [0,24,42,3234432]){
    const land=makeLand(id,seed);
    for(let i=-3;i<=7;i++) for(const p of land.structures(i)){
      for(const a of [-1,1]) for(const b of [-1,1])
        assert.ok(land.reserved(p.x+p.rx*a,p.z+p.rz*b));
      if(p.kind==='pier') assert.ok(land.groundAt(p.x,p.z)<0);
      else assert.ok(p.y>0);
    }
  }
});

test('local projection, signed offset and horizontal travel across bends',()=>{
  for(const id of Object.keys(presets)){
    const plan=worldPlan(id,42);
    for(let i=-6;i<=6;i++){
      const p=plan.routeAt(i*plan.tile);
      const side=i%2?-1:1;
      const q=plan.nearestRoute(p.x-p.dz*side,p.z+p.dx*side);
      assert.ok(Math.abs(q.offset-side)<0.001);
      assert.ok(Math.abs(q.s-p.s)<0.002);
      const end=plan.advance(p.s,plan.tile*2);
      assert.ok(Math.abs(plan.advance(end.s,-plan.tile*2).s-p.s)<0.008);
      let a=p,len=0;
      for(let j=1;j<=200;j++){
        const b=plan.routeAt(p.s+(end.s-p.s)*j/200);
        len+=Math.hypot(b.x-a.x,b.z-a.z);
        a=b;
      }
      assert.ok(Math.abs(len-plan.tile*2)<0.025);
    }
    assert.throws(()=>plan.advance(0,Infinity));
    assert.throws(()=>plan.nearestRoute(0,NaN));
  }
});

test('trunk sweeps detect tunneling and allow retreat or escape from overlap',()=>{
  const plan=worldPlan('old-forest',42);
  const t=plan.treesNear(0,0,30).find(p=>plan.treesNear(p.x,p.z,3).length===1);
  assert.ok(t);
  const a={x:t.x-1.5,z:t.z},b={x:t.x+1.5,z:t.z};
  const hit=plan.sweepTrees(a,b,0.25);
  assert.ok(hit.t>0&&hit.t<0.5);
  assert.ok(Math.abs(hit.x-t.x+t.trunkRadius+0.25)<1e-6);
  assert.equal(hit.nx,-1);
  assert.equal(plan.sweepTrees(hit,a,0.25),null);
  assert.equal(plan.sweepTrees(t,b,0.25),null);
  assert.equal(plan.sweepTrees(a,a),null);
  assert.throws(()=>plan.sweepTrees(a,{x:t.x+100,z:t.z}));
});

test('terrain rules preserve ids and minimum spacing even across negative boundaries',()=>{
  const w=worldPlan('old-forest',23);
  const rules={attempts:50,salt:11,spacing:3};
  const points=[];
  for(let x=-2;x<=1;x++) for(let z=-2;z<=1;z++){
    const a=w.scatterTile(x,z,rules);
    const b=w.scatterTile(x,z,{...rules,minHeight:0,maxSlope:0.6,biomes:['forest','meadow']});
    assert.deepEqual(b,a.filter(p=>p.y>=0&&p.slope<=0.6&&['forest','meadow'].includes(p.biome)));
    const open=w.scatterTile(x,z,{...rules,trunkGap:1});
    for(const p of open) assert.ok(w.treesNear(p.x,p.z,2).every(t=>t.distance>=1+t.trunkRadius));
    for(const p of a){
      assert.equal(p.y,w.groundAt(p.x,p.z));
      assert.ok(points.every(q=>p.id!==q.id&&Math.hypot(p.x-q.x,p.z-q.z)>=3));
      points.push(p);
    }
  }
  assert.ok(points.length>200);
  assert.deepEqual(w.scatterTile(-2,-2,rules),points.filter(p=>p.id.startsWith('11/-2/-2/')));
  assert.throws(()=>w.scatterTile(0,0,{biomes:['all']}));
  assert.throws(()=>w.scatterTile(1,0,{trunkGap:-1}));
  assert.throws(()=>w.scatterTile(0,0,{attempts:129}));
  assert.throws(()=>w.scatterTile(1,0,{bogus:0}));
});
test('custom tiles enter once, retire on travel and clean up on unsubscribe or disposal',()=>{
  const w=world(mockWater,'old-forest',12,{radius:3}).userData;
  const active=new Set();
  let total=0;
  function add(x,z){
    const id=x+','+z;
    assert.ok(!active.has(id));
    active.add(id);
    total++;
    return ()=>assert.ok(active.delete(id));
  }
  const stop=w.onTiles(1,add);
  assert.equal(total,9);
  w.update(1,w.start);
  assert.equal(total,9);
  w.update(2,{...w.start,x:w.start.x+w.tile});
  assert.equal(total,12);
  w.update(3,{x:-77,y:2,z:-412});
  assert.equal(total,21);
  assert.equal(active.size,9);
  stop();stop();
  assert.equal(active.size,0);
  assert.throws(()=>w.onTiles(4,add));
  assert.throws(()=>w.onTiles(1,()=>27));
  w.onTiles(0,add);
  assert.equal(active.size,1);
  w.dispose();
  assert.equal(active.size,0);
});

import {worldPrompt,readWorldPrompt,worldEntry} from './world-prompt.js';
import {worldWarnings} from './entry-check.js';
test('atlas sentences round trip without executing user input',()=>{
  for(const id of Object.keys(presets)){
    const state={id,seed:0xffffffff,start:-145,options:{mood:'dawn',clouds:0.29,density:1.98,horizon:7}};
    const prompt=worldPrompt(state);
    assert.deepEqual(readWorldPrompt(prompt),state);
    assert.ok(worldEntry(prompt).includes('w.frame(camera,-145)'));
    const map=worldPrompt({...state,isometric:true});
    assert.deepEqual(readWorldPrompt(map),{...state,isometric:true});
    assert.match(worldEntry(map),/orthographic:true/);
    for(const bad of [prompt+'();',prompt.replace('29%','101%'),prompt.replace('4294967295','4294967296'),
      prompt.replace('198%','201%'),prompt.replace('dawn','dusk'),prompt.replace('-145','100001')])
      assert.throws(()=>readWorldPrompt(bad));
  }
});
test('world pack flags unavailable constructors and double seeding without evaluating scripts',()=>{
  const code='Studio.start(({random,seed})=>{const T=Studio.THREE;new T.BufferAttribute(new Float32Array(3),3);new T.MissingMesh();new T.Mesh();random(seed);});';
  const warnings=worldWarnings(code);
  assert.equal(warnings.length,2);
  assert.match(warnings[0],/MissingMesh/);
  assert.match(warnings[1],/already seeded/);
  assert.deepEqual(worldWarnings('// '+code+'\nnew Studio.THREE.Float32BufferAttribute();Studio.random(seed);'),[]);
});

import {OrthographicCamera,WebGPUCoordinateSystem} from 'three/webgpu';
test('map view picks the rendered surface across camera angles and outside a letterbox',()=>{
  const w=world(mockWater,'river-country',42,{radius:3}).userData;
  const camera=new OrthographicCamera(),scene=new Scene();
  camera.coordinateSystem=WebGPUCoordinateSystem;
  w.mount(scene,camera);
  for(const bearing of [-45,0,45,180]){
    for(const x of [0,40,-41]){
      const center=w.mapView(camera,x,0,70,bearing,46);
      w.update(0,center);
      const p=w.pick(camera,0.5,0.5);
      assert.ok(Math.hypot(p.x-center.x,p.z-center.z)<0.001);
      assert.equal(p.water,x===0);
      for(const [u,v] of [[0.16,0.3],[0.9,0.78],[0.5,0.69]]){
        const h=w.pick(camera,u,v);
        assert.ok(h);
        const ndc=new Vector3(h.x,h.y,h.z).project(camera);
        assert.ok(Math.abs((1+ndc.x)/2-u)<0.0001&&Math.abs((1-ndc.y)/2-v)<0.0001);
        assert.ok(Math.abs(h.y-Math.max(0,w.groundAt(h.x,h.z)))<0.001);
      }
    }
  }
  assert.equal(w.pick(camera,-0.1,0.2),null);
  assert.throws(()=>w.mapView(new PerspectiveCamera(),1,2,30));
  w.dispose();
  assert.equal(w.pick(camera,0.5,0.5),null);
});

test('an idle seam start prepares the first step without changing visible tiles',()=>{
  const w=world(mockWater,'old-forest',42).userData;
  const p=w.start;
  assert.equal(Math.abs(p.z),0);
  const built=w.stats.built;
  for(let i=0;i<130;i++) w.update(i,p);
  assert.equal(w.stats.built,built);
  const before={...w.stats};
  assert.ok(before.pending>0&&before.pending<=96);
  w.update(131,{...p,z:-0.05});
  assert.equal(w.stats.built-built,11);
  assert.equal(w.stats.hits-before.hits,w.stats.built-built+w.stats.swaps-before.swaps);
  w.dispose();
});
