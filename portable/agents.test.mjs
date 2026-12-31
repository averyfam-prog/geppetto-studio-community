import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {root} from './config.mjs';

test('install-agent exports only the local read-only server and rejects client selectors',()=>{
  const run=(...args)=>JSON.parse(execFileSync(process.execPath,[join(root,'portable','studio.mjs'),'install-agent',...args],{stdio:'pipe'}));
  const setup=run();
  assert.equal(setup.transport,'stdio');
  assert.equal(setup.state,'registration-required');
  assert.equal(setup.localKnowledgeVerified,true);
  assert.deepEqual(Object.keys(setup.mcpServers),['geppetto']);
  assert.equal(setup.mcpServers.geppetto.command,process.execPath);
  assert.deepEqual(setup.mcpServers.geppetto.args,[join(root,'portable','studio.mjs'),'mcp']);
  assert(!('shortcuts' in setup));
  assert.throws(()=>run('some-client'),/without arguments/);
});
