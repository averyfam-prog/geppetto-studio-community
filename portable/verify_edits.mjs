import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {init,build} from './project.mjs';
import {getGame,editGame} from './edit.mjs';
import {join} from 'node:path';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const root=mkdtempSync('evidence/inn-');
console.log(root);
const dir=join(root,'story');
init(dir,'story',{description:true});
const app=await chromium.launch({executablePath:browser(),chromiumSandbox:true});
const frames=[];
try{
  for(const [name,path,value] of [
    ['original','village',{prefabs:{tavern:{kind:'inn',plaster:'#ffe3b5',trim:'#a03526'}},plots:{0:{prefab:'tavern'},1:{prefab:'tavern'}}}],
    ['instance','village.plots.0.plaster','#74c4cf'],
    ['shared','village.prefabs.tavern.plaster','#f2ad5b']
  ]){
    editGame(dir,{changes:[{path,value}],revision:getGame(dir).revision});
    const {directory}=build(dir);
    const page=await app.newPage({offline:true,viewport:{width:1280,height:720}});
    await page.goto(pathToFileURL(join(directory,'index.html')).href+'?inspect&seed=42');
    await page.waitForFunction(()=>window.report?.ready||window.report?.errors.length);
    const state=await page.evaluate(()=>{studioStep(60);return [gameState.x,gameState.z,gameState.story.index,report.errors];});
    assert.deepEqual(state[3],[]);
    if(frames.length)assert.deepEqual(state,frames[0].state);
    await page.waitForTimeout(350);
    const image=await page.screenshot({path:join(root,name+'.png')});
    for(const f of frames)assert(!image.equals(f.image));
    frames.push({name,state,image});
    await page.close();
  }
  writeFileSync(join(root,'compare.html'),'<!doctype html><meta charset=utf-8><title>Village inn comparison</title><style>body{margin:3vw;background:#112028;color:ivory;font:17px system-ui}img{width:100%}main{display:grid;grid-template-columns:1fr 1fr;gap:2vw}a{color:#ffd596}</style><h1>The Bell</h1><p>Seed 42 &middot; Same camera and first 60 ticks. Select a frame to enlarge.</p><main>'+frames.map(({name},i)=>'<article><h2>'+['Shared plaster','One turquoise inn','Golden plaster on the shared prefab'][i]+'</h2><a href="'+name+'.png"><img src="'+name+'.png"></a></article>').join('')+'</main>');
}finally{await app.close();}
