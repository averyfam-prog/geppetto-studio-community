import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {root} from './config.mjs';

test('install-agent exports only the local read-only server and rejects client selectors',()=>{
  const run=(...args)=>JSON.parse(execFileSync(process.execPath,[join(root,'portable','studio.mjs'),'install-agent',...args],{stdio:'pipe'}));
  const setup=run();
  assert.equal(setup.transport,'stdio');
  assert.equal(setup.installation.launcher,setup.mcpServers.geppetto.args[0]);
  assert.ok(setup.installation.available.includes('studio_assets'));
  assert.equal(setup.installation.restart,'fresh-session-unverified');
  assert.equal(setup.state,'registration-required');
  assert.equal(setup.localKnowledgeVerified,true);
  assert.equal(setup.freshSession.status,'fresh-session-unverified');
  assert.match(setup.freshSession.manual,/abrain_search/);
  assert.match(setup.freshSession.preview,/session-guide/);
  assert.deepEqual(Object.keys(setup.mcpServers),['geppetto']);
  assert.equal(setup.mcpServers.geppetto.command,process.execPath);
  assert.deepEqual(setup.mcpServers.geppetto.args,[join(root,'portable','studio.mjs'),'mcp']);
  assert(!('shortcuts' in setup));
  assert.throws(()=>run('some-client'),/without arguments/);
});

test('challenge lifecycle distinguishes early answers, stale responses and absent pixels',async()=>{
  const {visionCheck}=await import('./mcp.mjs');
  const check=visionCheck(),early=check.call({answer:'MEDIA: photo.png'});
  assert.ok(early.png);
  assert.equal(early.verified,false);
  const next=check.call();
  assert.notEqual(next.challengeId,early.challengeId);
  assert.equal(check.call({challengeId:early.challengeId,answer:'red'}).state,'stale');
  assert.equal(check.call({challengeId:next.challengeId,answer:'C:/image.png'}).state,'invalid');
  assert.equal(check.call({imageAvailable:false}).state,'image-unavailable');
  assert.equal(check.status(),false);
});
test('one-shot welcome exits and never opens a browser',()=>{
  const out=execFileSync(process.execPath,[join(root,'portable','studio.mjs'),'start','--agent=testonce','--exit-after-welcome'],{timeout:15000,stdio:'pipe'});
  assert.equal(JSON.parse(out).persistent,false);
});
