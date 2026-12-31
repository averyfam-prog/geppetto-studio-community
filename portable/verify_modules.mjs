import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {init,build} from './project.mjs';
import {preview} from './preview.mjs';

const folder=join(mkdtempSync('evidence/modules-'),'game');
init(folder,'world');
const put=(name,text)=>writeFileSync(join(folder,name),text);
const config=JSON.parse(readFileSync(join(folder,'studio.json')));
put('studio.json',JSON.stringify({...config,modules:['world.js','combat.js','story.js','ui.js']}));
put('entry.js',"import {mount} from './world.js';Studio.start(mount)");
put('world.js',`import {fight} from './combat.js';
import {label} from './story.js';
import {show} from './ui.js';
export function mount(){
  const ledger=Studio.exchange(['Pier','Bay'],['Tea','Silk']);
  ledger.trade(0,0,1);
  show(label);
  return ()=>{window.gameState={label,gold:ledger.gold,hp:fight.state.hp}};
}`);
put('combat.js','export const fight=Studio.encounter()');
put('story.js',"export const label='First'");
put('ui.js','export const show=title=>Studio.hud({title}).update({values:[90,80]})');
const {directory}=build(folder);
const {url,server}=await preview({folders:[folder]});
const app=await chromium.launch({executablePath:browser()});
try{
  const page=await app.newPage({offline:true});
  await page.goto(pathToFileURL(join(directory,'index.html')).href+'?inspect');
  await page.waitForFunction(()=>window.report?.ready);
  assert.deepEqual(await page.evaluate(()=>{studioStep(1);return gameState}),{label:'First',gold:88,hp:3});
  put('story.js',"export const label='Second'");
  const live=await app.newPage();
  let latest;
  for(let i=0;i<50&&!latest;i++){
    const [state]=await (await fetch(url+'state.txt')).json();
    assert.equal(state.error,'');
    if(state.history.length>1)latest=state.history[0];
    else await new Promise(resolve=>setTimeout(resolve,150));
  }
  assert.ok(latest,'Expected a new preview revision');
  await live.goto(url+latest.id+'/index.html?inspect');
  await live.waitForFunction(()=>window.report?.ready);
  assert.equal(await live.evaluate(()=>{studioStep(1);return gameState.label}),'Second');
  console.log('Offline module build and watched dependency passed',folder);
}finally{await app.close();server.close()}
