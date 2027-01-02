import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {join,dirname} from 'node:path';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {unzipSync,zipSync} from 'fflate';
import {root,python} from './config.mjs';
import {init,build,payloadDigest,exportTested} from './project.mjs';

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
  const dir=join(base,'project'),store=join(base,'store'),archive=join(base,'a.zip');
  const {gameId}=init(dir,'race',{description:true});
  const first=fixture(dir);
  exportTested(first,archive);
  const manifest=command('verify',archive);
  assert.equal(manifest.gameId,gameId);
  assert.equal(manifest.payloadSHA256,payloadDigest(first));
  assert.deepEqual(Object.keys(unzipSync(readFileSync(archive))).sort(),
    ['THREE-LICENSE.txt','engine.js','game-info.json','index.html','scene.js']);
  const original=command('install',archive,store);
  assert.equal(payloadDigest(join(original.folder,'game')),payloadDigest(first));
  assert.throws(()=>exportTested(first,join(base,'bad.bin')),/zip destination/);
  assert.throws(()=>command('create',first,archive),/Choose/);
  assert.throws(()=>command('unpack',archive,join(base,'copy')),/Choose/);
  const altered=join(dirname(first),'build.json'),report=readFileSync(altered);
  writeFileSync(altered,'{}');
  assert.throws(()=>exportTested(first,join(base,'bad.zip')),/Changed build report/);
  writeFileSync(altered,report);
  const corrupt=join(base,'corrupt.zip');
  for(const key of ['../escape','SCENE.js','scene.js','zone-fake.js','game/index.html','source/game.json','manifest.json']){
    const files=unzipSync(readFileSync(archive));
    files[key]=new Uint8Array([42]);
    writeFileSync(corrupt,zipSync(files));
    assert.throws(()=>command('install',corrupt,store),/Package error/);
    assert.equal(JSON.parse(readFileSync(join(store,gameId,'active.json'))).current,original.current);
  }
  const data=JSON.parse(readFileSync(join(dir,'game.json')));
  writeFileSync(join(dir,'game.json'),JSON.stringify({...data,laps:3}));
  const update=join(base,'b.zip');
  exportTested(fixture(dir),update);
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
  const file=join(dir,'zones.zip');
  exportTested(fixture(project),file);
  assert.ok(command('inspect',file).gameId);
  const files=unzipSync(readFileSync(file));
  const zone=Object.keys(files).find(k=>k.startsWith('zone-'));
  assert(zone);
  delete files[zone];
  writeFileSync(file,zipSync(files));
  assert.throws(()=>command('verify',file),/digest/);
});

test('Unicode dialogue survives a playable ZIP without sharing project files',t=>{
  const base=mkdtempSync(join(tmpdir(),'story-'));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  const dir=join(base,'project');
  init(dir,'story',{description:true});
  const steps=Array.from({length:8},(_,i)=>({kind:'talk',name:'Person '+i,text:Array(6).fill('\u6728'.repeat(240))}));
  writeFileSync(join(dir,'game.json'),JSON.stringify({schemaVersion:1,template:'story',title:'The Bell',steps}));
  const directory=fixture(dir);
  const file=join(base,'story.zip');
  exportTested(directory,file);
  const data=unzipSync(readFileSync(file));
  assert.equal(command('verify',file).payloadSHA256,payloadDigest(directory));
  assert.deepEqual(Buffer.from(data['scene.js']),readFileSync(join(directory,'scene.js')));
  writeFileSync(join(base,'repacked.zip'),zipSync(data));
  assert.equal(command('verify',join(base,'repacked.zip')).payloadSHA256,payloadDigest(directory));
});

test('a re-zipped player accepts only optional bounded saves for this game and schema',t=>{
  const base=mkdtempSync(join(tmpdir(),'sample-'));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  const dir=join(base,'game'),zip=join(base,'voyage.zip');
  const {gameId}=init(dir,'voyage',{description:true});
  exportTested(fixture(dir),zip);
  const files=unzipSync(readFileSync(zip));
  const save=Buffer.from(JSON.stringify({format:'gppsave-1',schema:1,gameId,state:{gold:32}}));
  const sample='saves/Port-2.gppsave';
  const repack=entries=>writeFileSync(zip,zipSync({...files,...entries}));
  repack({[sample]:save});
  const installed=command('install',zip,join(base,'library'));
  assert.deepEqual(readFileSync(join(installed.folder,sample)),save);
  for(const entries of [
    {[sample]:Buffer.alloc(65537)}, {[sample]:Buffer.from('{}')},
    {[sample]:Buffer.from(save.toString().replace(gameId,'wrong'))},
    {[sample]:Buffer.from(save.toString().replace('"schema":1','"schema":2'))},
    {[sample]:save,[sample.toLowerCase()]:save},
    ...['saves/../escape.gppsave','saves/NUL.gppsave','saves/any.js','saves/nested/bad.gppsave',
        'game/index.html','game-info.json','studio.json'].map(key=>({[key]:save}))
  ]){
    repack(entries);
    assert.throws(()=>command('verify',zip),/Package error/);
  }
});
