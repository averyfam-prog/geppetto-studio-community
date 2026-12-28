import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,appendFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {unzipSync} from 'fflate';
import {init,build} from './project.mjs';
import {publish} from './library.mjs';
import {routes} from './server.mjs';
import {validate} from './author.mjs';

function study(){
  const root=mkdtempSync(join(tmpdir(),'studio-campaign-'));
  const folder=join(root,'project');
  init(folder,'campaign');
  const file=join(folder,'campaign.json');
  const config=JSON.parse(readFileSync(file));
  return {folder,file,config,shelf:join(root,'shelf')};
}

test('campaign rejects missing start, duplicate IDs, traversal and invalid scripts',()=>{
  const {folder,file,config}=study();
  assert.equal(validate(folder).valid,true);
  for(const bad of [{start:'missing'},{zones:[...config.zones,config.zones[0]]},
    {zones:[...config.zones,{id:'../path',chapter:'x',seed:1}]}]){
    writeFileSync(file,JSON.stringify({...config,...bad}));
    assert.equal(validate(folder).valid,false);
    assert.throws(()=>build(folder));
  }
  writeFileSync(file,JSON.stringify(config));
  appendFileSync(join(folder,'zone-flight.js'),'\nconst = ;');
  assert.equal(validate(folder).valid,false);
  assert.throws(()=>build(folder),/Unexpected token/);
});

test('fourth chapter travels through build, shelf and ZIP as a separate script',()=>{
  const {folder,file,config,shelf}=study();
  const before=build(folder);
  config.zones.push({chapter:'caves',id:'entry',seed:12});
  writeFileSync(file,JSON.stringify(config));
  const extra=join(folder,'zone-entry.js');
  writeFileSync(extra,'Studio.zone(()=>()=>{});');
  const extended=build(folder);
  assert.notEqual(before.entrySHA256,extended.entrySHA256);
  appendFileSync(extra,'\n// unique marker');
  const result=build(folder);
  assert.notEqual(extended.entrySHA256,result.entrySHA256);
  publish(shelf,'demo',{},result.directory);
  const map=routes(shelf);
  assert.ok(!map.get('/games/demo/scene.js').data.toString().includes('unique marker'));
  const archive=unzipSync(map.get('/games/demo/offline.zip').data);
  for(const {id} of config.zones){
    const name='zone-'+id+'.js';
    assert.deepEqual(map.get('/games/demo/'+name).data,readFileSync(join(folder,name)));
    assert.deepEqual(Buffer.from(archive[name]),readFileSync(join(folder,name)));
  }
});
