import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,linkSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {projectEntry} from './description.mjs';
import {focus} from './focus.mjs';
import {version} from './config.mjs';
import {capabilities} from './capabilities.mjs';

test('static modules share revisions and compile offline with file diagnostics',t=>{
  const dir=mkdtempSync(join(tmpdir(),'studio-mod-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const put=(name,data)=>writeFileSync(join(dir,name),data);
  const cfg={mode:'world',version,modules:['world.js','ui.js']};
  put('studio.json',JSON.stringify(cfg));
  put('entry.js',"import {x} from './world.js';globalThis.answer=x");
  put('world.js',"export {x} from './ui.js'");
  put('ui.js','export const x=42');
  const context={};
  runInNewContext(projectEntry(dir,cfg),context);
  assert.equal(context.answer,42);
  const before=focus(dir);
  assert.match(focus(dir,'--file=ui.js','--lines=1-1'),/x=42/);
  assert.throws(()=>focus(dir,'--file=../secret.js'));
  put('ui.js','export const x=');
  assert.notEqual(before,focus(dir));
  assert.throws(()=>projectEntry(dir,cfg),/ui\.js/);
  for(const src of ["import '../bad.js'","import 'three'","import 'https://example.com/file.js'","import('./ui.js')","import './unknown.js'"]){
    put('entry.js',src);
    assert.throws(()=>projectEntry(dir,cfg),/Only static/);
  }
  for(const source of ['import(location.hash)','require(location.hash)']){
    put('entry.js',source);
    assert.throws(()=>projectEntry(dir,cfg),/not be bundled/);
  }
  linkSync(join(dir,'ui.js'),join(dir,'linked.js'));
  assert.throws(()=>projectEntry(dir,cfg),/unlinked/);
});
test('discovery distinguishes supported, partial and custom mechanics',()=>{
  const rows=capabilities('duel trading multiplayer HUD').matches;
  assert.equal(rows.find(r=>r.name==='encounter').status,'partial');
  assert.equal(rows.find(r=>r.name==='duelist').events.at(-1),'loot');
  assert.equal(rows.find(r=>r.name==='exchange').status,'available');
  assert.equal(rows.find(r=>r.name==='hud').status,'available');
  assert.equal(rows.find(r=>r.name===null).status,'custom');
  assert.deepEqual(capabilities('boarding').matches[0].assets,['open-ocean','boat-wake']);
  assert.equal(capabilities('remap').matches[0].name,'ui');
  assert.equal(capabilities('fire').matches[0].name,'combustion');
  assert.deepEqual(capabilities('unlisted').matches,[]);
});
