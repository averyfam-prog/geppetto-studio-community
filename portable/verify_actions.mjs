import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {auditUI} from './ui-audit.mjs';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {init,build} from './project.mjs';
import {pathToFileURL} from 'node:url';

const folder=join(mkdtempSync('evidence/action-'),'game');
init(folder,'world');
writeFileSync(join(folder,'entry.js'),`Studio.start(({actions})=>{
  let hits=0,moving=false;
  actions.define('strike',{label:'Strike',keyboard:'Space',execute(){hits++}});
  actions.define('market',{label:'Market',execute(){ui.show('Trader',['One sail'],[{label:'Buy',action:'strike'}])}});
  const ui=Studio.ui(actions,{accent:'#87f9ea'});
  ui.card('Dock','Test');ui.notify('Ready');
  window.statusGame=()=>({hits,moving});
  return (_,keys)=>{moving=keys.has('KeyW')};
},{controls:{preset:'player',buttons:[]}})`);
const {directory}=build(folder);
const app=await chromium.launch({executablePath:browser()});
try{
  for(const [width,height] of [[1280,720],[390,844],[844,390]]){
    const p=await app.newPage({viewport:{width,height},hasTouch:true,offline:true});
    await p.goto(pathToFileURL(join(directory,'index.html')).href+'?inspect');
    await p.waitForFunction(()=>window.report?.ready);
    const audit=async()=>assert.deepEqual((await p.evaluate(auditUI)).problems,[]);
    await audit();
    await p.evaluate(()=>{
      for(const label of ['Mute','Mute','']){
        const button=document.createElement('button');button.textContent=label;
        button.style.cssText='position:fixed;top:55px;left:10px;width:66px;height:44px';
        button.className='broken';document.body.append(button);
      }
    });
    const flags=(await p.evaluate(auditUI)).problems.map(x=>x.code);
    for(const code of ['duplicate-audio','overlap','obscured','missing-name'])assert(flags.includes(code),code);
    await p.locator('.broken').evaluateAll(nodes=>nodes.forEach(n=>n.remove()));
    await audit();
    const step=()=>p.evaluate(()=>{studioStep(1);return statusGame()});
    await p.keyboard.down('KeyW');await p.getByText('Strike',{exact:true}).tap();
    assert.deepEqual(await step(),{hits:1,moving:true});
    await p.keyboard.up('KeyW');
    await p.getByText('Market',{exact:true}).tap();await step();await audit();
    await p.keyboard.down('Space');assert.equal((await step()).hits,1);await p.keyboard.up('Space');
    await p.keyboard.press('Escape');await p.keyboard.down('Space');assert.equal((await step()).hits,2);
    await p.keyboard.up('Space');await audit();
    console.log('Passed',width,height,folder);await p.close();
  }
}finally{await app.close()}
