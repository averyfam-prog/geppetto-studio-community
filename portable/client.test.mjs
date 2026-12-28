import test from 'node:test';
import assert from 'node:assert/strict';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {connection} from './mcp.mjs';
import {version} from './config.mjs';

test('read-only MCP session with cited retrieval',async t=>{
  const client=new Client({name:'studio-tests',version:'1.0.0'});
  await client.connect(new StdioClientTransport(connection().mcpServers.geppetto));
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
