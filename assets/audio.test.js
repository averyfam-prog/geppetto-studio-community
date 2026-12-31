import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameAudio} from './audio.js';
import {installAssets} from './runtime.js';
import {bundle,catalog,pack} from './library.js';
import {guide} from './context-guide.js';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';

test('a browser guard can read the same packed API without overwriting globals',()=>{
  const code=bundle([],true)+'\nAssets';
  const context={window:{},URLSearchParams,location:{search:''},Studio:{THREE:{}}};
  const api=runInNewContext(code,context);
  assert.equal(context.window.Assets,api);
  assert.equal(Object.getOwnPropertyDescriptor(context.window,'Assets').writable,false);
  const window={Assets:'host'};
  runInNewContext(code,{...context,window});
  assert.equal(window.Assets,'host');
});

test('inspect mode counts accepted and dropped cues without retaining event history',()=>{
  const kit=()=>installAssets({THREE:{}},{},()=>({
    fx:id=>id==='checkpoint',bind:()=>{},effects:['checkpoint','pickup']
  }),'racing');
  assert.equal(kit().cues,undefined);
  globalThis.window={};
  globalThis.location={search:'?inspect'};
  try{
    const api=kit(),play=api.sound.fx;
    assert.equal(play('checkpoint'),true);
    assert.equal(play('pickup'),false);
    assert.deepEqual(api.cues(),{checkpoint:{played:1,dropped:0},pickup:{played:0,dropped:1}});
    api.cues().checkpoint.played=99;
    assert.equal(api.cues().checkpoint.played,1);
    assert.equal(kit().cues().pickup.dropped,0);
  }finally{
    delete globalThis.window;
    delete globalThis.location;
  }
});

test('a mixer starts locked and is safe before a user interaction',async()=>{
  const a=gameAudio({volume:.4});
  assert.equal(a.styles.length,6);
  assert.equal(new Set(a.effects).size,28);
  for(const cue of ['trade','cannon','dock','parry','deck','grass','gravel','slash','splinter'])assert.ok(a.effects.includes(cue));
  a.mood('dialogue');const quiet=a.status().intensity;
  a.mood('danger');assert.ok(a.status().intensity>quiet);
  assert.throws(()=>a.mood('other'));
  assert.equal(a.status().state,'locked');
  assert.equal(a.fx('pickup'),false);
  a.loop('engine',.7);
  a.mute();a.mix({effects:.6,music:0});
  assert.deepEqual(a.status().levels,{music:0,effects:.6,master:.4});
  assert.throws(()=>a.fx('missing'));
  assert.throws(()=>a.fx('select',{pan:NaN}));
  assert.throws(()=>a.music('ambient'),/unlock/);
  assert.throws(()=>a.loop('missing',1));
  assert.throws(()=>a.mix({unknown:1}));
  a.stop();a.dispose();a.dispose();
  await assert.rejects(a.unlock(),/disposed/);
});
test('automatic scores validate names and silent builds omit the synth',()=>{
  assert.throws(()=>bundle([],false,'__proto__'),/Unknown music/);
  assert.throws(()=>bundle([]),/distinct/);
  assert.doesNotMatch(bundle([catalog()[0]]),/Pocket Galaxy/);
  for(const style of gameAudio().styles)assert.ok(bundle([],false,style.id).includes('Pocket Galaxy'));
});
test('a standalone audio entry works in a packed player without catalog assets',()=>{
  const root=mkdtempSync(join(tmpdir(),'studio-mixer-'));
  try{
    const dest=join(root,'test');
    pack([],'const a=Assets.audio({volume:0.3});',dest);
    const code=readFileSync(join(dest,'scene.js'),'utf8');
    const a=Function('Studio',code+'\nreturn a;')({THREE:{}});
    assert.equal(a.status().levels.master,.3);
    assert.equal(a.status().state,'locked');
  }finally{rmSync(root,{recursive:true,force:true});}
});
test('audio context includes music, event ids and playback controls',()=>{
  for(const [q,term] of [['music','--music=racing'],['sfx','Effect IDs'],['mixer','audio.bind(']]){
    const text=guide([q]);
    assert.ok(text.length<=1800&&text.includes(term),q);
  }
});

test('spatial options rotate with the listener, attenuate and occlude',()=>{
  const a=gameAudio(),l={x:0,z:0},s={x:3,z:0};
  assert.equal(a.spatial(l,s).pan,1);
  assert.equal(a.spatial({...l,yaw:Math.PI},s).pan,-1);
  assert.equal(a.spatial(l,s,{far:3}).level,0);
  assert.equal(a.spatial(l,l).pan,0);
  assert.ok(a.spatial(l,s,{occlusion:()=>1}).level<a.spatial(l,s).level);
  assert.throws(()=>a.spatial(l,s,{near:5,far:2}),/spatial/);
  assert.throws(()=>a.spatial(l,{}),/spatial/);
  assert.equal(a.fx('step',a.spatial(l,s)),false);
});
