import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,appendFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {unzipSync} from 'fflate';
import {init} from './project.mjs';
import {preview,previewArgs,publishLan} from './preview.mjs';

test('preview requires explicit folders and a valid port',()=>{
  assert.throws(()=>previewArgs([]));
  assert.throws(()=>previewArgs(['game','--port','0']));
  assert.throws(()=>previewArgs(['--host','localhost']));
  assert.equal(previewArgs(['demo','--port','9876']).port,9876);
});

test('preview isolates routes, preserves clean exports and keeps last good build',async t=>{
  const folder=join(mkdtempSync(join(tmpdir(),'studio preview ')),'game');
  init(folder);
  const entry=join(folder,'entry.js');
  const original=readFileSync(entry);
  const {server,url,refresh}=await preview({folders:[folder],watch:false});
  t.after(()=>server.close());
  assert.equal(server.address().address,'127.0.0.1');
  assert.equal((await fetch(new URL('/',url))).status,404);
  for(const name of ['entry.js','studio.json','1/build.json','1/entry.js']){
    assert.equal((await fetch(url+name)).status,404);
  }
  assert.equal((await fetch(url,{method:'POST'})).status,404);
  const state=async()=> (await (await fetch(url+'state.txt')).json())[0];
  const data=unzipSync(new Uint8Array(await (await fetch(url+'1/offline.zip')).arrayBuffer()));
  assert.ok(Buffer.from(data['scene.js']).includes(original));
  assert.ok(!Buffer.from(data['engine.js']).includes('parent.previewTrace'));
  assert.match(await (await fetch(url+'1/engine.js')).text(),/parent.previewTrace/);
  appendFileSync(entry,'\ninvalid(');
  refresh(0);
  assert.ok((await state()).error);
  assert.equal((await state()).history[0].id,'1');
  assert.ok((await fetch(url+'1/index.html')).ok);
  writeFileSync(entry,original);
  refresh(0);
  assert.equal((await state()).error,'');
  assert.deepEqual((await state()).history.map(b=>b.id),['2','1']);
});

test('LAN publication exports a snapshot and keeps it after broken edits',()=>{
  const library=mkdtempSync(join(tmpdir(),'studio lan '));
  writeFileSync(join(library,'catalog.json'),JSON.stringify({ip:'192.0.2.1',games:[]}));
  const folder=join(library,'example');
  init(folder);
  const result=publishLan(folder,library);
  assert.equal(result.url,'https://192.0.2.1:8443/preview/');
  const read=()=>readFileSync(join(library,'preview','state.txt'),'utf8');
  const state=read();
  assert.equal(JSON.parse(state)[0].history[0].id,result.id);
  assert.ok(!state.includes(library));
  assert.ok(readFileSync(join(library,'preview',result.id,'offline.zip')).length>100);
  appendFileSync(join(folder,'entry.js'),'\ninvalid(');
  assert.throws(()=>publishLan(folder,library));
  assert.equal(read(),state);
});

test('LAN history identifies changes to zones and respects custom ports',()=>{
  const library=mkdtempSync(join(tmpdir(),'studio ports ')),folder=join(library,'sample');
  writeFileSync(join(library,'catalog.json'),JSON.stringify({ip:'192.0.2.1',games:[],httpsPort:9443}));
  init(folder,'campaign');
  const a=publishLan(folder,library);
  assert.equal(a.url,'https://192.0.2.1:9443/preview/');
  const state=JSON.parse(readFileSync(join(library,'preview','state.txt')))[0].history[0];
  const zone=Object.keys(state.manifest).find(name=>name.startsWith('zone-'));
  assert(zone);appendFileSync(join(folder,zone),'\n// updated zone');
  assert.notEqual(publishLan(folder,library).hash,a.hash);
});
