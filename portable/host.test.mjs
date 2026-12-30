import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {python,root} from './config.mjs';

test('standalone host has no agent dependency and refuses broad or implicit LAN settings',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'host-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const home=join(dir,'independent'),store=join(home,'store');
  const cli=(file,...args)=>JSON.parse(execFileSync(python,['-I','-B',file,...args],{stdio:'pipe'}));
  cli(join(root,'portable/game_host.py'),'setup',home);
  const host=(action,...args)=>cli(join(home,'game_host.py'),action,store,...args);
  const config=join(dir,'config.json');
  writeFileSync(config,JSON.stringify({address:'10.0.0.10',clients:'0.0.0.0/0'}));
  assert.throws(()=>host('serve-lan','0',config),/private/);
  assert.throws(()=>host('serve-lan','0'),/Explicit/);
  const {url}=host('start','0');
  try{
    assert.equal(new URL(url).hostname,'127.0.0.1');
    assert.equal((await fetch(url)).status,200);
    assert.equal((await fetch(url+'../game_host.py')).status,404);
    assert.throws(()=>host('repair'),/Stop/);
    assert.deepEqual(host('diagnose').errors,{});
  }finally{assert(!host('stop').running);}
});
