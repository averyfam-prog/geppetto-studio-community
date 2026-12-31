import test from 'node:test';
import assert from 'node:assert/strict';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {connection} from './mcp.mjs';
import {execFileSync} from 'node:child_process';
import {root,version} from './config.mjs';
import {join} from 'node:path';
import {teamSetup,specialists,specialist} from './specialists.mjs';

test('read-only MCP session with cited retrieval',async t=>{
  const client=new Client({name:'studio-tests',version:'1.0.0'});
  const setup=JSON.parse(execFileSync(process.execPath,[join(root,'portable','studio.mjs'),'install-agent']));
  await client.connect(new StdioClientTransport(setup.mcpServers.geppetto));
  t.after(()=>client.close());
  const names=(await client.listTools()).tools.map(t=>t.name);
  for(const tool of ['studio_start','studio_recipe','studio_api','studio_info','studio_assets','studio_context','abrain_search','abrain_read'])assert(names.includes(tool));
  assert(!names.includes('studio_plan'));
  assert(!names.includes('studio_build'));
  async function call(name,args={}){
    const result=await client.callTool({name,arguments:args});
    assert(!result.isError,result.content[0].text);
    return result.content[0].text;
  }
  const bird=JSON.parse(await call('studio_character_create',{input:{definition:{species:'tern'}}}));
  assert.equal(bird.file.definition.species,'tern');
  assert.equal(JSON.parse(await call('studio_character_test',{input:{file:bird.file}})).ticks,180);
  const exact=JSON.parse(await call('studio_contract',{query:'Studio.wildlife'}));
  assert.equal(exact.version,version);
  assert.ok(exact.options.kind.enum.includes('fish'));
  assert.equal(JSON.parse(await call('studio_contract',{query:'Studio.wildlife.fly'})).status,'unverified');
  assert.match(await call('studio_brief',{template:'race'}),/sprint/);
  assert.match(await call('studio_compile',{json:'{"template":"race","title":"Trip"}'}),/Studio.race/);
  assert.match(await call('studio_start'),/studio_team_setup/);
  assert.deepEqual(JSON.parse(await call('studio_specialists')),specialists());
  assert.equal(await call('studio_specialist',{id:'qa'}),specialist({id:'qa'}));
  const request={scope:'game',budget:'balanced',delegation:'available',signals:['regression','playability']};
  assert.deepEqual(JSON.parse(await call('studio_team_setup',request)),teamSetup(request));
  assert.equal(JSON.parse(await call('studio_team_setup')).mode,'solo');
  assert((await client.callTool({name:'studio_specialist',arguments:{id:'../README'}})).isError);
  assert.equal(JSON.parse(await call('studio_info')).version,version);
  assert.match(await call('studio_context',{query:'village'}),/VILLAGE/);
  assert.match(await call('studio_assets',{query:'lake'}),/alpine-lake/);
  const hits=JSON.parse(await call('abrain_search',{query:'village'}));
  const {record_id,digest}=hits[0].citation;
  assert.equal(JSON.parse(await call('abrain_read',{id:record_id})).digest,digest);
  for(const id of ['../secret','village-99999']){
    assert((await client.callTool({name:'abrain_read',arguments:{id}})).isError);
  }
});

test('MCP exposes the installed description templates and reads a sparse project',async t=>{
  const {init}=await import('./project.mjs');
  const {mkdtempSync,rmSync}=await import('node:fs');
  const {tmpdir}=await import('node:os');
  const {join}=await import('node:path');
  const root=mkdtempSync(join(tmpdir(),'studio-description-'));
  const dir=join(root,'test');
  init(dir,'voyage',{description:true});
  const client=new Client({name:'description-tests',version:'1.0.0'});
  t.after(async()=>{await client.close();rmSync(root,{recursive:true,force:true});});
  await client.connect(new StdioClientTransport(connection(dir).mcpServers.geppetto));
  async function call(name,args={}){
    const response=await client.callTool({name,arguments:args});
    assert(!response.isError,response.content[0].text);
    return JSON.parse(response.content[0].text);
  }
  const tools=(await client.listTools()).tools;
  const info=await call('studio_info');
  for(const name of ['studio_brief','studio_schema'])
    assert.deepEqual(tools.find(tool=>tool.name===name).inputSchema.properties.template.enum,info.descriptionTemplates);
  assert.equal((await call('studio_schema',{template:'voyage',field:'economy.capacity'})).default,8);
  assert.equal((await call('studio_describe')).economy,undefined);
  assert.equal((await call('studio_describe',{expanded:true})).economy.startingGold,100);
  assert((await call('studio_validate')).valid);
});
