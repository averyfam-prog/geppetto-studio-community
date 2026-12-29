import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {connection} from './mcp.mjs';
import {init} from './project.mjs';
import {focus} from './focus.mjs';
import {lookup,validate,plan} from './author.mjs';
import {routeSchema} from './playtest.mjs';

for(const row of JSON.parse(readFileSync(new URL('../assets/recipes.json',import.meta.url)))){
  test('recipe '+row.id,()=>{
    const recipe=lookup('recipes',row.id);
    const fn=Function('return '+recipe.code)();
    for(const {args,expected} of recipe.tests){
      if(row.id==='key')args[0]=new Set(args[0]);
      assert.equal(fn(...args),expected);
    }
  });
}

test('API cards lead to tested recipes and live guide anchors',()=>{
  for(const id of ['physics','equipment','player','paintball','combustion']){
    const card=lookup('api','Studio.'+id);
    assert.ok(readFileSync(new URL('../assets/'+card.guide,import.meta.url),'utf8').includes('Studio.'+id+'('));
    assert.equal(lookup('recipes',card.recipe).id,card.recipe);
  }
  assert.equal(lookup('recipes','knock down a house').id,'salvage');
});
test('bounded playtest requires an assertion and rejects arbitrary commands',()=>{
  for(const r of [[{wait:9}],[{text:'ok'},{eval:'bad'}],[{stage:1},{key:'KeyW',ticks:800}]])assert.throws(()=>routeSchema.parse(r));
});
test('author tools keep browser execution and note changes opt in',async t=>{
  const dir=join(mkdtempSync(join(tmpdir(),'studio-author-')),'island');
  init(dir,'adventure');
  // Reusing notes from a different toolkit must never assert fresh validation.
  const original=JSON.parse(readFileSync('games/bridge-keeper/studio.json','utf8'));
  const copy=JSON.parse(readFileSync(join(dir,'studio.json'),'utf8'));
  assert.equal(focus(dir).includes('unverified'),original.version!==copy.version);
  assert.ok(validate(dir).valid);
  routeSchema.parse(JSON.parse(readFileSync(join(dir,'playtest.json'))));
  for(const enabled of [false,true]){
    const client=new Client({name:'test',version:'1.0.0'});
    await client.connect(new StdioClientTransport(connection(dir,enabled,enabled).mcpServers.geppetto));
    t.after(()=>client.close());
    const names=(await client.listTools()).tools.map(t=>t.name);
    for(const name of ['studio_inspect','studio_playtest','studio_save_plan','studio_scenario','studio_journey_test'])assert.equal(names.includes(name),enabled);
    const out=await client.callTool({name:'studio_focus',arguments:{lines:'246-267',query:'fire rescue',limit:800}});
    assert.match(out.content[0].text,/stageFourDone/);
    const large=await client.callTool({name:'studio_focus',arguments:{lines:'1-100000'}});
    assert.ok(!large.isError,large.content[0].text);
    assert.match(large.content[0].text,/entry.js 1-/);
    if(enabled){
      const args={digest:plan(dir).digest,update:{next:'Test the landing'}};
      const save=()=>client.callTool({name:'studio_save_plan',arguments:args});
      assert.ok(!(await save()).isError);
      assert.ok((await save()).isError);
      assert.equal(plan(dir).notes.next,args.update.next);
    }
  }
  writeFileSync(join(dir,'entry.js'),'throw Error("never run");syntax.?');
  assert.equal(validate(dir).valid,false);
});
