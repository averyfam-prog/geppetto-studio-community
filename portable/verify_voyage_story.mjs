import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {build,init} from './project.mjs';
import {join} from 'node:path';
import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const root=mkdtempSync('evidence/slots-');
console.log(root);
const folder=join(root,'project');
init(folder,'voyage',{description:true});
const path=join(folder,'game.json');
const game=JSON.parse(readFileSync(path));
game.soundscape=true;
game.quest={start:'inn',nodes:{inn:[
  {when:{flags:{known:true}},text:'Follow the light'},
  {text:'A lost chart',choices:[{label:'Search',flags:{known:true},items:{key:1},objectives:{rescue:'open'},once:'found'}]}
]},rules:{buy:{once:'traded',note:'Bought supplies'}}};
game.layout={ports:[{x:0,z:0},{x:0,z:260,angle:Math.PI}],landmarks:[{id:'Light',x:50,z:130}],
  routes:[[game.ports[0],'Light',game.ports[1]]]};
writeFileSync(path,JSON.stringify(game));
const target=folder;
const {directory}=build(target);
const app=await chromium.launch({executablePath:browser(),chromiumSandbox:true});
try{
  for(const mobile of [false,true]){
    const p=await app.newPage({offline:true,acceptDownloads:true,hasTouch:mobile,viewport:mobile?{width:844,height:390}:{width:1280,height:720}});
    p.setDefaultTimeout(7000);
    await p.goto(pathToFileURL(join(directory,'index.html')).href+'?inspect&seed=42');
    await p.waitForFunction(()=>window.report?.ready||window.report?.errors.length);
    const step=()=>p.evaluate(()=>{studioStep(1);return gameState;});
    const button=name=>p.getByRole('button',{name,exact:true}).first();
    const click=async name=>{if(mobile)await button(name).tap();else await button(name).click();return step();};
    await step();await click('Begin voyage');
    await click('Talk');await step();
    assert.equal(await p.evaluate(()=>Assets.sound.status().scene),'dialogue');
    await click('Search');
    await click('Inventory');assert.match(await p.locator('dialog[open]').innerText(),/key +1/);await click('Close');
    await click('Trade');await click('Buy');await click('Leave market');
    await click('Journal');assert.match(await p.locator('dialog[open]').innerText(),/Bought supplies/);await click('Close');
    await click('Board ship');
    await p.keyboard.down('ArrowUp');
    await p.evaluate(()=>studioStep(90));
    await p.keyboard.up('ArrowUp');
    const before=await step();assert.equal(before.mode,'sea');
    assert.equal(await p.evaluate(()=>Assets.sound.status().scene),'sea');
    await click('Saves');await click('Save');await click('Close');
    await click('Restart');
    await click('Saves');const state=await click('Load');
    assert.equal(state.mode,'sea');assert.equal(state.gold,88);
    assert.ok(Math.hypot(state.x-before.x,state.z-before.z)<1);
    await click('Talk');assert.match(await p.locator('dialog[open]').innerText(),/Follow the light/);
    assert.deepEqual(await p.evaluate(()=>report.errors),[]);
    console.log(mobile?'touch':'desktop',state.mode,state.gold,state.z);
    await p.close();
  }
}finally{await app.close();}
