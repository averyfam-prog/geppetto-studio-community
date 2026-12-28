import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {profiles,choices,configure} from './agents.mjs';

test('setup preserves existing profiles, backs up once and refuses conflicts',async t=>{
  const folder=mkdtempSync(join(tmpdir(),'studio profiles '));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const list=profiles(folder,folder,{CODEX_HOME:join(folder,'codex'),HERMES_HOME:join(folder,'hermes')});
  for(const p of list){
    const original={
      codex:'# keep\n[mcp_servers.other]\ncommand="sibling"\n',
      hermes:'# keep\nmcp_servers:\n  other:\n    command: sibling\n',
      vscode:'{// keep\n"servers":{"other":{"command":"sibling"},},}',
    }[p.id]||'{"mcpServers":{"other":{"command":"sibling"}}}';
    mkdirSync(dirname(p.file),{recursive:true});
    writeFileSync(p.file,original);
    const state=()=>choices([p])[0].state;
    const read=()=>readFileSync(p.file,'utf8');
    assert.equal(state(),'available',p.id);
    const {backup}=await configure(p.id,list);
    assert.equal(readFileSync(backup,'utf8'),original);
    const configured=read();
    assert.match(configured,/sibling/);
    if(original.includes('keep'))assert.match(configured,/keep/);
    assert.equal(state(),'configured');
    assert.equal((await configure(p.id,list)).backup,undefined);
    assert.equal(read(),configured);
    const conflict=original.replace('other','geppetto');
    writeFileSync(p.file,conflict);
    assert.equal(state(),'conflict');
    await assert.rejects(configure(p.id,list),/manual review/);
    assert.equal(read(),conflict);
    writeFileSync(p.file,'{broken');
    assert.equal(state(),'invalid');
    assert.equal(read(),'{broken');
  }
});
