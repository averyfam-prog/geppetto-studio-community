import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {unzipSync} from 'fflate';
import {doctor,files,version,root} from './config.mjs';
import {init,build} from './project.mjs';
import {add} from './library.mjs';
import {listen,routes} from './server.mjs';

test('portable dependency check resolves actual SDK exports',()=>assert.deepEqual(doctor().missing,[]));
test('version pin, local library, ZIP fidelity and closed routes',async t=>{
  const temp=mkdtempSync(join(tmpdir(),'studio test '));
  const project=join(temp,'starter'), shelf=join(temp,'library');
  const config=init(project,'village');
  assert.throws(()=>init(project));
  const set=values=>writeFileSync(join(project,'studio.json'),JSON.stringify({...config,...values}));
  set({version:'old'});
  assert.throws(()=>build(project),/Project needs/);
  set({version,name:'<script>bad</script>'});
  await assert.rejects(add(shelf,project,'../escape'));
  await assert.rejects(add(shelf,project,'demo'),/test DIR/);
  const {directory,payloadSHA256}=build(project);
  writeFileSync(join(directory,'..','tested.json'),JSON.stringify({ready:true,payloadSHA256}));
  await add(shelf,project,'demo');
  await assert.rejects(add(shelf,project,'demo'));
  const {server,url}=await listen(routes(shelf));
  t.after(()=>server.close());
  const home=await (await fetch(url)).text();
  assert(home.includes('&lt;script&gt;bad&lt;/script&gt;'));
  assert(!home.includes('studio.cer'));
  const game=url+'games/demo/';
  assert.equal((await fetch(game)).status,200);
  assert.equal((await fetch(game,{method:'POST'})).status,404);
  for(const path of ['catalog.json','games/demo/entry.js','games/demo/%2fsecret','private/key.pem'])
    assert.equal((await fetch(url+path)).status,404);
  const zip=unzipSync(new Uint8Array(await (await fetch(game+'offline.zip')).arrayBuffer()));
  const html=Buffer.from(zip['index.html']).toString().replaceAll('\r\n','\n');
  for(const path of ['LICENSE','player/THREE-LICENSE.txt']){
    assert(html.includes(readFileSync(join(root,path),'utf8').replaceAll('\r\n','\n').trim()));
  }
  assert.deepEqual(Object.keys(zip).sort(),[...files,'game-info.json'].sort());
  assert.equal(JSON.parse(Buffer.from(zip['game-info.json'])).gameId,config.gameId);
  for(const name of files)assert.deepEqual(Buffer.from(zip[name]),readFileSync(join(shelf,'games/demo',name)));
});
