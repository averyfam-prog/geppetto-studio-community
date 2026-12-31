import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {auditUI} from './ui-audit.mjs';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {init,build} from './project.mjs';
import {pathToFileURL} from 'node:url';

const folder=join(mkdtempSync('evidence/action-'),'game');
init(folder,'world');
const config=join(folder,'studio.json');
writeFileSync(config,JSON.stringify({...JSON.parse(readFileSync(config)),defaults:{keys:{Space:['KeyP']}}}));
writeFileSync(join(folder,'entry.js'),`Studio.start(({actions})=>{
  let hits=0,moving=false;
  actions.define('strike',{label:'Strike',keyboard:'Space',execute(){hits++}});
  actions.define('market',{label:'Market',execute(){ui.show('Trader',['One sail'],[{label:'Buy',action:'strike'}])}});
  const ui=Studio.ui(actions,{accent:'#87f9ea'});
  ui.card('Dock','Test');ui.notify('Ready');
  window.panel=ui;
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
      const panel=document.createElement('details');
      panel.innerHTML='<summary>Options</summary><input>';
      panel.className='broken';document.body.append(panel);
    });
    await audit();
    await p.evaluate(()=>{
      document.querySelector('details.broken').remove();
      const prompt=document.createElement('span');
      prompt.dataset.promptAction='absent';prompt.className='broken';prompt.textContent='Unavailable action';
      document.body.append(prompt);
      for(const label of ['Mute','Mute','']){
        const button=document.createElement('button');button.textContent=label;
        button.style.cssText='position:fixed;top:55px;left:10px;width:66px;height:44px';
        button.className='broken';document.body.append(button);
      }
    });
    const flags=(await p.evaluate(auditUI)).problems.map(x=>x.code);
    for(const code of ['inactive-prompt','duplicate-audio','overlap','obscured','missing-name'])assert(flags.includes(code),code);
    await p.locator('.broken').evaluateAll(nodes=>nodes.forEach(n=>n.remove()));
    await audit();
    const step=()=>p.evaluate(()=>{studioStep(1);return statusGame()});
    await p.keyboard.down('KeyW');await p.getByText('Strike',{exact:true}).tap();
    assert.deepEqual(await step(),{hits:1,moving:true});
    await p.keyboard.up('KeyW');
    await p.getByText('Market',{exact:true}).tap();await step();await audit();
    await p.keyboard.down('KeyP');assert.equal((await step()).hits,1);await p.keyboard.up('KeyP');
    await p.keyboard.press('Escape');await p.locator('dialog').waitFor({state:'hidden'});
    await p.evaluate(()=>document.activeElement.blur());await p.keyboard.down('Space');assert.equal((await step()).hits,1);
    await p.keyboard.up('Space');await p.keyboard.down('KeyP');assert.equal((await step()).hits,2);
    await p.keyboard.up('KeyP');
    assert.equal(await p.locator('[data-action=strike]').getAttribute('title'),'Strike (P)');
    await audit();
    const strike=p.locator('[data-action=strike]');
    await strike.evaluate(button=>{
      const r=button.getBoundingClientRect();
      for(const type of ['pointerdown','pointerup'])button.dispatchEvent(new PointerEvent(type,{
        pointerType:'touch',pointerId:7,clientX:r.x+r.width/2,clientY:r.y+r.height/2
      }));
    });
    assert.equal((await step()).hits,3);
    await strike.evaluate(button=>button.dispatchEvent(new PointerEvent('click',{pointerType:'touch',pointerId:7,detail:1})));
    assert.equal((await step()).hits,3);
    await strike.focus();await p.keyboard.press('Space');
    assert.equal((await step()).hits,4);
    await p.evaluate(()=>{panel.meter('Health',2,5);panel.tutorial([{title:'Walk',text:'Move'},{title:'Aim',text:'Turn'}])});
    assert.equal(await p.getByRole('progressbar',{includeHidden:true}).evaluate(el=>el.value),2);
    await p.getByText('Next',{exact:true}).click();await audit();
    await p.getByText('Back',{exact:true}).click();await audit();
    await p.getByText('Close',{exact:true}).click();
    await p.evaluate(()=>panel.map('Route',canvas=>canvas.getContext('2d').fillRect(0,0,20,20)));
    assert.equal(await p.getByRole('img',{name:'Route'}).count(),1);
    await p.keyboard.press('Escape');
    await p.evaluate(()=>panel.result('Try again',['One attempt'],'strike'));
    await p.getByText('Retry',{exact:true}).tap();assert.equal((await step()).hits,5);
    await p.evaluate(()=>panel.meter('Health',null));
    assert.equal(await p.locator('progress').count(),0);
    console.log('Passed',width,height,folder);await p.close();
  }
}finally{await app.close()}
