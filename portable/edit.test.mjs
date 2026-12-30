import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {init} from './project.mjs';
import {describe} from './description.mjs';
import {getGame,editGame} from './edit.mjs';
import {connection} from './mcp.mjs';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';

function fixture(t,name){
  const root=mkdtempSync(join(tmpdir(),'edit-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const dir=join(root,'game');
  init(dir,name,{description:true});
  return dir;
}
test('preview, atomic batch, conflicts, invalid paths and undo/redo',t=>{
  const dir=fixture(t,'voyage'),file=join(dir,'game.json');
  const original=readFileSync(file);
  const {revision}=getGame(dir);
  const changes=[{path:'economy.startingGold',value:150},{path:'ports.1',value:'Reef'}];
  assert.equal(editGame(dir,{revision,changes,preview:true}).diff[1].before,'Cape Rose');
  for(const change of [{path:'ocean.foam',value:8},{path:'ports.0',value:'Reef'},
    {path:'__proto__.polluted',value:true},{path:'ports.length',value:1}]){
    assert.throws(()=>editGame(dir,{revision,changes:[...changes,change]}));
  }
  assert.deepEqual(readFileSync(file),original);
  const changed=editGame(dir,{revision,changes});
  assert.equal(getGame(dir,'economy.startingGold').value,150);
  assert.throws(()=>editGame(dir,{revision,changes}),/Stale/);
  const restored=editGame(dir,{revision:changed.revision,history:'undo'});
  assert.deepEqual(readFileSync(file),original);
  assert.equal(editGame(dir,{revision:restored.revision,history:'redo'}).revision,changed.revision);
  writeFileSync(file,readFileSync(file,'utf8')+' ');
  assert.throws(()=>editGame(dir,{revision:changed.revision,history:'undo'}),/Stale/);
});
test('shared inn, independent overrides, bounded module references and missing IDs',t=>{
  const dir=fixture(t,'story');
  const module=join(dir,'module-inn.json');
  const write=value=>writeFileSync(module,JSON.stringify(value));
  write({kind:'inn',roof:'#ffaa11'});
  const v={prefabs:{tavern:{$module:'inn'}},plots:{0:{prefab:'tavern'},1:{prefab:'tavern',roof:'#123456'}}};
  const {revision}=editGame(dir,{revision:getGame(dir).revision,changes:[{path:'village',value:v}]});
  assert.equal(getGame(dir,'village.plots.0.roof').value,'#ffaa11');
  write({kind:'inn',roof:'#ff0033'});
  assert.throws(()=>editGame(dir,{revision,history:'undo'}),/Stale/);
  const plots=describe(dir,true).village.plots;
  assert.equal(plots[0].roof,'#ff0033');
  assert.equal(plots[1].roof,'#123456');
  assert.deepEqual(Object.keys(plots),['0','1']);
  assert.throws(()=>editGame(dir,{revision:getGame(dir).revision,changes:[{path:'village.plots.1.prefab',value:'unknown'}]}),/unknown/);
  for(const id of ['inn','../bad','missing']){
    write({$module:id});
    assert.throws(()=>describe(dir,true),/cycle|ID|regular/);
  }
});
test('MCP edits require a separate grant and respect the same revision',async t=>{
  const dir=fixture(t,'race');
  for(const grant of [false,true]){
    const client=new Client({name:'edit-test',version:'1.0.0'});
    await client.connect(new StdioClientTransport(connection(dir,false,false,grant).mcpServers.geppetto));
    try{
      const names=(await client.listTools()).tools.map(x=>x.name);
      assert.equal(names.includes('studio_edit'),grant);
      const result=await client.callTool({name:'studio_get',arguments:{path:'laps'}});
      const {value,revision}=JSON.parse(result.content[0].text);
      assert.equal(value,1);
      if(grant){
        const request={revision,changes:[{path:'laps',value:2}]};
        const saved=await client.callTool({name:'studio_edit',arguments:{request}});
        assert(!saved.isError,saved.content[0].text);
        assert.equal(getGame(dir,'laps').value,2);
      }
    }finally{await client.close();}
  }
});

test('focus and undo account for modules even after replacing a reference',async t=>{
  const {focus}=await import('./focus.mjs');
  const dir=fixture(t,'voyage'),mod=join(dir,'module-cash.json');
  const set=n=>writeFileSync(mod,JSON.stringify({startingGold:n}));
  set(100);
  const change=value=>editGame(dir,{revision:getGame(dir).revision,changes:[{path:'economy',value}]});
  change({$module:'cash'});
  const before=focus(dir);
  set(150);
  assert.notDeepEqual(focus(dir),before);
  assert(getGame(dir,'economy.startingGold').explicit);
  const {revision}=change({startingGold:175});
  set(199);
  assert.throws(()=>editGame(dir,{revision,history:'undo'}),/Module changed/);
  assert.equal(getGame(dir,'economy.startingGold').value,175);
  set(150);
  editGame(dir,{revision,history:'undo'});
  assert.equal(getGame(dir,'economy.startingGold').value,150);
});
