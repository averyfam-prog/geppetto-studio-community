// Real stdio MCP checks. Run on a host with a WebGPU browser.
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {connection} from './mcp.mjs';
import {init} from './project.mjs';
import {scenarioCommand} from './scenario.mjs';

const base=mkdtempSync(join(tmpdir(),'studio-test-client-'));
const folder=join(base,'fixture');
init(folder,'journey');
const client=new Client({name:'test-client',version:'1.0.0'});
const call=(name,args={})=>client.callTool({name,arguments:args});
const unpack=res=>JSON.parse(res.content[0].text);
await client.connect(new StdioClientTransport(connection(folder,true).mcpServers.geppetto));
try{
  const guide=(await call('studio_testing')).content[0].text;
  const example=JSON.parse(guide.split('```')[1].slice(4));
  const probe=await call('studio_scenario',{scenario:example,image:true});
  assert.equal(probe.isError,false,probe.content[0].text);
  assert.equal(probe.content[1].type,'image');
  assert.equal(unpack(probe).checks,5);
  const source=join(folder,'journey.json');
  const clean=readFileSync(source,'utf8');
  const broken=JSON.parse(clean);
  broken.zones[0].goals[0].d=18;
  writeFileSync(source,JSON.stringify(broken));
  const failure=await call('studio_scenario',{scenario:example,image:true});
  assert.equal(failure.isError,false);
  assert.equal(unpack(failure).ok,false);
  assert.equal(failure.content[1].type,'image');
  const bad=unpack(failure);
  assert.equal(bad.failure.step,2);
  assert.equal(bad.failure.failures[0].actual,false);
  assert.equal(bad.last.state.index,0);
  console.log('Observed failure',bad.failure);
  writeFileSync(source,clean);
  const repeated=await call('studio_scenario',{replayId:bad.runId});
  assert.equal(repeated.isError,false,repeated.content[0].text);
  assert.equal(unpack(repeated).ok,true);
  assert.equal(unpack(repeated).replayCheck.verified,true);
  assert.notEqual(unpack(repeated).runId,bad.runId);
  assert.deepEqual(JSON.parse(readFileSync(unpack(repeated).replay)),JSON.parse(readFileSync(bad.replay)));
  const replay=await scenarioCommand(folder,bad.replay);
  assert.equal(replay.ok,true);
  assert.equal(replay.build,unpack(probe).build);
  assert.notEqual(replay.build,bad.build);
  console.log('Identical replay after repair passed',replay.checks);
  const goals=[{kind:'lanterns',lights:'0101',x:0,d:5,label:'Switches'},
    {kind:'duel',x:1,d:12,hits:2,gives:'ticket',label:'Block'},
    {kind:'house',x:1,d:20,needs:'ticket',consume:true,building:'mill',label:'Use'}];
  const data=JSON.parse(clean);
  data.hero='fox';
  Object.assign(data.zones[0],{biome:'blossom',goals});
  data.zones[0].next='second';
  data.zones.push({...data.zones[0],id:'second',biome:'cavern',next:null});
  writeFileSync(source,JSON.stringify(data));
  const check=unpack(await call('studio_journey_check'));
  assert.equal(check.zones.length,2);
  const test=await call('studio_journey_test');
  assert.ok(!test.isError,test.content[0].text);
  assert.ok(existsSync(join(unpack(test).out,'player.zip')));
  assert.ok(!existsSync(join(folder,'journey.verified.json')));
  console.log('Multi-zone test passed',unpack(test).out);
  const hold=await call('studio_scenario',{scenario:{steps:[
    {reload:true,ticks:1,inspect:true,expect:[{field:'tick',op:'eq',value:1},{field:'scene.counts.meshes',op:'gte',value:1}]},
    {keys:['ArrowUp'],ticks:63},
    {keys:['Digit1'],ticks:30,expect:[{field:'state.lights',op:'eq',value:9}]},
    {keys:[],ticks:1},{press:'Digit1',expect:[{field:'state.lights',op:'eq',value:5}]},
    {press:'Digit1',expect:[{field:'state.lights',op:'eq',value:9}]},
    {press:'Digit1',expect:[{field:'state.lights',op:'eq',value:5}]}
  ]}});
  assert.ok(!hold.isError,hold.content[0].text);
  assert.equal(unpack(hold).ok,true,hold.content[0].text);
  console.log('Switch undo passed',unpack(hold).images);
}finally{await client.close()}
