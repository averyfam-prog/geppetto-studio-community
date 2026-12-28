import {isolateMirror} from './reflection.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import {wgslFn, uv, uniform, viewportLinearDepth, reflector} from 'three/tsl';
import {random} from '../simulation.js';
import {createHash} from 'node:crypto';
import {mkdtempSync, readFileSync, readdirSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {catalog,bundle,search,summary,card,pack,select,validate} from './library.js';
import {sample,apiHelp,brief} from './inspect.js';
import {waterSurface} from './water.js';
import {checkEntry} from './entry-check.js';

const items=catalog();
const load=chosen=>Function('Studio',bundle(chosen)+'\nreturn Assets;')({THREE:{...THREE,wgslFn,uv,uniform,viewportLinearDepth,reflector,isolateMirror,waterSurface},random});
const assets=load(items);
test('pack warnings cover direct literals and never evaluate the entry',()=>{
  const call="Assets.make('water-splash', (seed+100*i) >>> 0, {radius:1.15,drops:72})";
  assert.match(checkEntry(items,call)[0],/radius=1.15.*1.2/);
  assert.deepEqual(checkEntry(items,'// '+call+'\n/* '+call+' */\n"'+call+'";'),[]);
  assert.deepEqual(checkEntry(items,call.replace('1.15','1.2')),[]);
  assert.deepEqual(checkEntry(items,call.replace('1.15','unknown()')),[]);
  assert.match(checkEntry(items,'Assets.waterscape("swamp", seed, {swell:9})')[0],/expects/);
});
test('explicit snapping returns only requested grid values and leaves strict make intact',()=>{
  const requested={swell:0.022,resolution:0.7,deep:'#012345'};
  const snapped=assets.snap('river-ribbon',requested);
  assert.deepEqual(snapped,{swell:0.02,resolution:0.75,deep:'#012345'});
  assert.throws(()=>assets.make('river-ribbon',42,requested),/Nearest valid value 0.02/);
  assert.ok(assets.make('river-ribbon',42,snapped).isGroup);
  for(const bad of [{typo:1},{swell:NaN},{resolution:2},{deep:'test'}])
    assert.throws(()=>assets.snap('river-ribbon',bad));
});
test('only inspection can temporarily omit all visible copies without changing simulation',()=>{
  const api=Function('Studio','window','location',bundle([select(items,'basalt')])+'\nreturn Assets;');
  const scene=new THREE.Scene(),win={};
  const dev=api({THREE,random},win,{search:'?inspect'});
  const [a,b,c,d]=[1,2,3,4].map(seed=>dev.make('basalt',seed));
  scene.add(a,b,c);
  c.visible=false;
  assert.deepEqual(dev.attached(),['basalt']);
  assert.equal(assets.omit,undefined);
  win.studioStep=n=>{
    assert.equal(n,0);
    assert.deepEqual(dev.attached(),[]);
    throw Error('draw failed');
  };
  assert.throws(()=>dev.omit('basalt'),/draw failed/);
  assert.deepEqual([a.visible,b.visible,c.visible,d.visible],[true,true,false,true]);
  a.removeFromParent();
  b.removeFromParent();
  assert.deepEqual(dev.attached(),[]);
});
test('frame fits transformed and instanced objects in landscape and portrait',()=>{
  const parent=new THREE.Group();
  const ridge=assets.make('folded-ridge',42);
  const trees=assets.make('spruce-grove',42);
  ridge.position.set(-2,1,-14);
  trees.position.set(3,-2,1);
  parent.rotation.y=0.3;
  parent.scale.setScalar(1.2);
  parent.add(ridge,trees);
  const before=inspect(assets.make('spruce-grove',42));
  for(const aspect of [16/9,9/16]){
    const camera=new THREE.PerspectiveCamera(55,aspect,0.05,1000);
    assets.frame(camera,[ridge,trees]);
    parent.traverse(o=>{
      if(!o.geometry) return;
      const box=new THREE.Box3().setFromObject(o);
      for(const x of [box.min.x,box.max.x]) for(const y of [box.min.y,box.max.y]){
        const p=new THREE.Vector3(x,y,box.max.z).project(camera);
        assert.ok(Math.abs(p.x)<1 && Math.abs(p.y)<1 && p.z<1);
      }
    });
    assert.throws(()=>assets.frame(camera,[]),/No visible/);
    assert.throws(()=>assets.frame(camera,[trees],0.5),/margin/);
  }
  trees.removeFromParent(); trees.position.set(0,0,0);
  assert.deepEqual(inspect(trees),before);
});
test('one short response for a composition with five distinct requests',async()=>{
  const result=await brief(items,['fish school','cliff rock opening','bubbles rising air','reeds seaweed plants','sunlight caustics']);
  const rows=result.split('\n').slice(1);
  assert.deepEqual(rows.map(line=>line.split(' ')[1]),['shoal','tidal-arch','bubbles','reed-bed','sun-pool']);
  assert.ok(result.length<1700);
  const tuned=await brief(items,['fish school','cliff rock opening','bubbles rising air','reeds seaweed plants','sunlight caustics'],true);
  assert.ok(tuned.length<2200);
  for(const line of tuned.split('\n').slice(1)){
    const item=select(items,line.split(' ')[1]);
    for(const [key,v] of Object.entries(item.params)){
      assert.ok(line.includes(key+'='+(Array.isArray(v)?v[0]+'['+v[1]+'..'+v[2]+'/'+v[3]+']':v)));
    }
  }
  assert.match(await brief(items,['xyzyzzy','basalt','basalt']),/No match[\s\S]*above/);
  const partial=await brief(items,['underwater submarine','glowing jellyfish','flying birds']);
  assert.match(partial,/matched only underwater/);
  assert.match(partial,/matched only glowing/);
  assert.match(partial,/3\. No match/);
  assert.doesNotMatch(await brief(items,['fish school','light-shafts']),/matched only/);
  await assert.rejects(brief(items,Array(6).fill('x')));
});
test('compact engine lookup and bounds use only browser exports', async()=>{
  assert.ok(apiHelp().includes('InstancedMesh') && apiHelp().length<1200);
  for(const item of items){
    const row=await sample(item,{});
    assert.ok(row.size.every(Number.isFinite) && row.size.some(x=>x>0),item.id);
  }
});

function inspect(root) {
  assert.ok(root.isGroup);
  const hash=createHash('sha256');
  root.updateMatrixWorld(true);
  let triangles=0,objects=0,points=0;
  function add(array) {
    for(const value of array) assert.ok(Number.isFinite(value),'nonfinite geometry');
    hash.update(new Uint8Array(array.buffer,array.byteOffset,array.byteLength));
  }
  root.traverse(o=>{
    if (!o.geometry) return;
    objects++;
    const g=o.geometry;
    add(new Float32Array(o.matrixWorld.elements));
    const count=g.getAttribute('position').count;
    assert.ok(count>0);
    if(g.index) {
      add(g.index.array);
      for(const idx of g.index.array) assert.ok(idx<count,'index out of range');
    }
    for(const attr of Object.values(g.attributes)) {
      assert.equal(attr.count,count);
      add(attr.array);
    }
    if(o.instanceMatrix) add(o.instanceMatrix.array);
    if(o.instanceColor) add(o.instanceColor.array);
    for(const m of [].concat(o.material)) {
      if(m.color) add(new Float32Array(m.color.toArray()));
      for(const output of [m.colorNode,m.opacityNode]) if(output) {
        const values=[];
        output.traverse(node=>{
          if(node.isUniformNode && typeof node.value==='number') values.push(node.value);
        });
        add(new Float32Array(values));
      }
      if(m.map?.dispose) m.map.dispose();
      m.dispose();
    }
    if(o.isMesh) triangles+=(g.index?.count ?? count)/3*(o.isInstancedMesh?o.count:1);
    else points+=count;
    g.dispose();
    if(o.isInstancedMesh) o.dispose();
  });
  assert.ok(objects>0 && (triangles>0 || points>0));
  return {hash:hash.digest('hex'),triangles,points,objects};
}

for(const item of items) test(item.id+' • deterministic, variable, bounded and packable',()=>{
  const {id,params}=item;
  const alone=load([item]);
  const a=inspect(assets.make(id,42));
  assert.deepEqual(inspect(alone.make(id,42)),a);
  assert.notEqual(inspect(alone.make(id,43)).hash,a.hash,'seed has no effect');
  for (const at of [1,2]) inspect(alone.make(id,42,Object.fromEntries(Object.entries(params)
    .filter(([,v])=>Array.isArray(v)).map(([k,v])=>[k,v[at]]))));
  for (const [key,v] of Object.entries(params)) {
    for (const bad of Array.isArray(v)?[NaN,v[1]-v[3],v[2]+v[3],v[1]+v[3]/2]:['#abc','not a color'])
      assert.throws(()=>alone.make(id,42,{[key]:bad}),new RegExp(key));
  }
  assert.throws(()=>alone.make(id,42,{bogus:3}),/unknown/);
  const anim=alone.make(id,42);
  if(anim.userData.update){
    anim.userData.update(60);
    anim.userData.update(0);
    assert.deepEqual(inspect(anim),a,'animation must be seekable');
    const after=alone.make(id,42);
    after.userData.update(60);
    assert.notEqual(inspect(after).hash,a.hash);
  }
  assert.ok(summary(item).length<=170 && card(item).length<=900);
});

test('shortlist and card are bounded even with 1000 additional definitions',()=>{
  const many=Array.from({length:1000},(_,i)=>({...items[0],id:'decoy-'+i,category:'demo',tags:'decoy',description:'Another demo'}));
  for(const [query,id] of [['jagged volcanic pillars','basalt'],['snowy mountain skyline','folded-ridge'],
    ['wetland foliage','reed-bed'],['stream of wind streaks','current-lines']])
    assert.equal(search([...items,...many],query)[0]?.id,id,query);
  assert.equal(search(many,'decoy').length,3);
  assert.equal(search(many,'decoy',1).length,1);
  assert.deepEqual(search(items,'xyzyzzy'),[]);
  assert.deepEqual(search(items,'a picture of an unknown xyzyzzy'),[]);
  assert.equal(search(items,'underwater dappled light')[0].id,'sun-pool');
  assert.equal(search(items,'pine trees on a hillside')[0].id,'spruce-grove');
  assert.throws(()=>search(many,'demo',99));
  assert.throws(()=>select(items,'../foo'));
  assert.throws(()=>validate({...items[0],params:{n:[1,2,9,0]}}));
  assert.throws(()=>assets.make('missing',0));
  assert.throws(()=>assets.make(items[0].id,-1));
});

test('offline export contains only selected code, does not overwrite',()=>{
  const tmp=mkdtempSync(join(tmpdir(),'studio-catalog-'));
  try {
    const first=select(items,'basalt'),dest=join(tmp,'build');
    const info=pack([first],'// example',dest);
    assert.deepEqual(readdirSync(dest).sort(),['THREE-LICENSE.txt','engine.js','index.html','scene.js']);
    const scene=readFileSync(join(dest,'scene.js'),'utf8');
    assert.ok(scene.includes('basalt') && !scene.includes('reed-bed') && !scene.includes(first.lesson));
    assert.throws(()=>pack([first],'// changed',dest),/EEXIST/);
    assert.equal(info.sceneSHA256,createHash('sha256').update(scene).digest('hex'));
    assert.equal(info.entrySHA256,createHash('sha256').update('// example').digest('hex'));
    assert.ok(scene.endsWith('// Studio entry SHA256 '+info.entrySHA256+'\n// example\n'));
  } finally {
    rmSync(tmp,{recursive:true,force:true});
  }
});
