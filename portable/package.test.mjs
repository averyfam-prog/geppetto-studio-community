import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {join,dirname} from 'node:path';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {unzipSync,zipSync} from 'fflate';
import {root,python} from './config.mjs';
import {init,build,payloadDigest} from './project.mjs';

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
function command(...args){
  const r=spawnSync(python,['-I','-B',join(root,'portable/package_game.py'),...args],{encoding:'utf8'});
  if(r.status!==0)throw Error(r.stderr||String(r.error));
  return JSON.parse(r.stdout);
}
// Synthetic receipts exercise packaging separately from the WebGPU verifier.
function fixture(dir){
  const {directory,payloadSHA256}=build(dir);
  const run=dirname(directory),cover=readFileSync(join(root,'portable/ui/vale.png'));
  writeFileSync(join(run,'test.png'),cover);
  writeFileSync(join(run,'tested.json'),JSON.stringify({ready:true,payloadSHA256,
    reportSHA256:sha(readFileSync(join(run,'build.json'))),coverSHA256:sha(cover)}));
  return directory;
}
test('packages preserve tested content, separate source and reject damaged updates',t=>{
  const base=mkdtempSync(join(tmpdir(),'pkg-'));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  const dir=join(base,'project'),store=join(base,'store'),archive=join(base,'a.gppgame');
  const {gameId}=init(dir,'race',{description:true});
  const first=fixture(dir);
  command('create',first,archive);
  const manifest=JSON.parse(new TextDecoder().decode(unzipSync(readFileSync(archive))['manifest.json']));
  assert.deepEqual(manifest.requires,['WebGPU or WebGL 2 browser']);
  const original=command('install',archive,store);
  assert.equal(payloadDigest(join(original.folder,'game')),payloadDigest(first));
  assert.throws(()=>command('unpack',archive,join(base,'copy')),/no editable/);
  for(const mode of ['recipe','editable']){
    const file=join(base,mode+'.gppgame'),dest=join(base,mode);
    command('create',first,file,mode);
    command('unpack',file,dest);
    assert.equal(build(dest).payloadSHA256,payloadDigest(first));
    assert.equal(Boolean(unzipSync(readFileSync(file))['game/index.html']),mode==='editable');
  }
  const corrupt=join(base,'corrupt.gppgame');
  for(const key of ['../escape','game/SCENE.js','game/scene.js','game/zone-fake.js']){
    const files=unzipSync(readFileSync(archive));
    files[key]=new Uint8Array([42]);
    writeFileSync(corrupt,zipSync(files));
    assert.throws(()=>command('install',corrupt,store),/Package error/);
    assert.equal(JSON.parse(readFileSync(join(store,gameId,'active.json'))).current,original.current);
  }
  const data=JSON.parse(readFileSync(join(dir,'game.json')));
  writeFileSync(join(dir,'game.json'),JSON.stringify({...data,laps:3}));
  const update=join(base,'b.gppgame');
  command('create',fixture(dir),update);
  const second=command('install',update,store);
  assert.notEqual(second.current,original.current);
  const cold=spawnSync(python,['-I','-B','-c',`
import sys
sys.path.insert(0,sys.argv[1])
from game_host import Shelf
from pathlib import Path
root,game,old,new=Path(sys.argv[2]),*sys.argv[3:]
scene=root/game/new/'game'/'scene.js'
data=scene.read_bytes()
try:
    scene.write_bytes(b'damaged')
    shelf=Shelf(root)
    assert shelf.route('/play/'+game+'/')[2]=='/v/'+game+'/'+old+'/game/index.html'
    assert b'last verified copy' in shelf.route('/')[2]
    (root/game/'active.json').write_text('{}')
    assert Shelf(root).route('/v/'+game+'/'+old+'/game/index.html')[0]==200
finally:
    scene.write_bytes(data)
`,join(root,'portable'),store,gameId,original.current,second.current],{encoding:'utf8'});
  assert.equal(cold.status,0,cold.stderr);
  writeFileSync(join(store,gameId,'active.json'),JSON.stringify({current:second.current,previous:original.current}));
  assert.equal(command('rollback',store,gameId).current,original.current);
  const copy=join(base,'migrated');
  writeFileSync(join(store,'private.key'),'private');
  command('migrate',store,copy);
  assert.throws(()=>readFileSync(join(copy,'private.key')),/ENOENT/);
  assert.equal(command('rollback',copy,gameId).current,second.current);
  assert.throws(()=>command('migrate',store,copy),/fresh/);
  writeFileSync(join(second.folder,'game','scene.js'),'stale');
  assert.throws(()=>command('migrate',store,copy+'-bad'),/digest/);
  assert.throws(()=>command('rollback',store,gameId),/digest/);
  assert.equal(JSON.parse(readFileSync(join(store,gameId,'active.json'))).current,original.current);
});
test('missing campaign zones fail verification',t=>{
  const dir=mkdtempSync(join(tmpdir(),'zones-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const project=join(dir,'project');
  init(project,'campaign');
  const file=join(dir,'zones.gppgame');
  command('create',fixture(project),file);
  const files=unzipSync(readFileSync(file));
  const zone=Object.keys(files).find(k=>k.startsWith('game/zone-'));
  assert(zone);
  delete files[zone];
  writeFileSync(file,zipSync(files));
  assert.throws(()=>command('verify',file),/digest/);
});

test('Unicode dialogue survives source packaging within the UTF-8 loader limit',t=>{
  const base=mkdtempSync(join(tmpdir(),'story-'));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  const dir=join(base,'project');
  init(dir,'story',{description:true});
  const steps=Array.from({length:8},(_,i)=>({kind:'talk',name:'Person '+i,text:Array(6).fill('\u6728'.repeat(240))}));
  writeFileSync(join(dir,'game.json'),JSON.stringify({schemaVersion:1,template:'story',title:'The Bell',steps}));
  const directory=fixture(dir);
  for(const mode of ['recipe','editable']){
    const dest=join(base,mode),file=dest+'.gppgame';
    command('create',directory,file,mode);
    command('verify',file);
    command('unpack',file,dest);
    assert.equal(build(dest).payloadSHA256,payloadDigest(directory));
  }
});
