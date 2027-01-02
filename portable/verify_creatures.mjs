import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {build,init} from './project.mjs';
import {join} from 'node:path';
import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const dir=mkdtempSync('evidence/creature-');
console.log(dir);
const app=await chromium.launch({executablePath:browser()});
try{
  const page=await app.newPage({offline:true,viewport:{width:1150,height:780}});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
  for(const name of ['world','workshop']){
    const folder=join(dir,name);
    init(folder,name);
    if(name==='world'){
      const json=join(folder,'studio.json'),config=JSON.parse(readFileSync(json));
      config.extensions=[{id:'sample.test',version:1,kind:'object',methods:['read']}];
      writeFileSync(json,JSON.stringify(config));
      writeFileSync(join(folder,'entry.js'),"Studio.extensions.register('sample.test',()=>({read:()=>42}));window.answer=Studio.extensions.create('sample.test').read();Studio.start(()=>()=>{})");
    }
    const {directory}=build(folder);
    await page.goto(pathToFileURL(join(directory,'index.html')).href);
    await page.waitForFunction(()=>window.report?.ready||window.report?.errors.length,null,{timeout:8000});
    assert.deepEqual(await page.evaluate(()=>report.errors),[]);
    if(name==='world'){assert.equal(await page.evaluate(()=>window.answer),42);continue}
    await page.click('#creatureTab',{timeout:3000});
    for(const body of ['fish','insect','snake','quadruped','humanoid','bird']){
      await page.selectOption('#creature-body',body);
      assert.equal(await page.inputValue('#creature-species'),body);
      await page.waitForTimeout(180);
      await page.screenshot({path:join(dir,body+'.png')});
    }
    await page.selectOption('#creature-joint','wing0');
    await page.fill('#creature-roll','45');
    await page.getByText('Key pose',{exact:true}).click();
    await page.fill('#creature-displayName','Aster');
    await page.fill('#creature-clipName','Landing');
    await page.getByText('Add clip',{exact:true}).click();
    await page.fill('#creature-roll','-30');
    await page.getByText('Key pose',{exact:true}).click();
    await page.selectOption('#creature-clip','0');
    assert.equal(await page.inputValue('#creature-roll'),'45');
    await page.selectOption('#creature-behavior','guard');
    for(const label of ['forest','aquarium','flight','arena','trail','lighting','village','studio'])await page.selectOption('#creature-environment',label);
    const saved=page.waitForEvent('download');
    await page.getByText('Export creature',{exact:true}).click();
    const path=await (await saved).path();
    const pkg=JSON.parse(readFileSync(path));
    assert.equal(pkg.definition.body,'bird');
    assert.equal(pkg.name,'Aster');
    assert.equal(pkg.clips[0].frames[0].pose.wing0[2],Math.PI/4);
    assert.equal(pkg.behavior.mode,'guard');
    assert.equal(pkg.clips[1].name,'Landing');
    assert.equal(pkg.clips[1].frames[0].pose.wing0[2],-Math.PI/6);
    await page.selectOption('#creature-body','snake');
    await page.locator('#creatures input[type=file]').setInputFiles(path);
    await page.waitForFunction(()=>document.querySelector('#creature-body').value==='bird');
    assert.equal(await page.inputValue('#creature-displayName'),'Aster');
    await page.click('#save');
    assert.equal(await page.locator('#creatures select[aria-label] option').count(),2);
    // Changing body plans can replace the joint selection. Inspect the exported joint.
    await page.selectOption('#creature-joint','wing0');
    await page.selectOption('#creature-clip','1');
    assert.equal(await page.inputValue('#creature-roll'),'-30');
    await page.click('#trail');
    await page.keyboard.down('w');
    await page.waitForTimeout(300);
    await page.keyboard.up('w');
    await page.screenshot({path:join(dir,'trail.png')});
    await page.click('#backToEdit');
    assert.equal(await page.inputValue('#creature-species'),'bird');
    await page.click('#createTab');
    assert.deepEqual(await page.evaluate(()=>report.errors),[]);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS');
}finally{await app.close()}
