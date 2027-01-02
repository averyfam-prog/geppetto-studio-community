import {chromium} from 'playwright-core';
import {browser} from './config.mjs';
import {build,init} from './project.mjs';
import {characterTool} from './character-tools.mjs';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';

// Build trusted template code in a disposable folder. Inputs are JSON data only.
export async function characterPreview(input){
  const checked=characterTool('validate',input);
  if(!checked.valid)throw Error(checked.reason);
  if(checked.file.extension)throw Error('Preview a custom provider in its trusted project.');
  const clip=input.clip===undefined?0:checked.file.clips.findIndex(c=>c.name===input.clip);
  if(clip<0)throw Error('Choose a saved clip');
  const tick=input.tick??0;
  if(!Number.isInteger(tick)||tick<0||tick>=180)throw Error('Choose tick 0 to 179');
  const tmp=mkdtempSync(join(tmpdir(),'Studio-rig-'));
  let app;
  try{
    const folder=join(tmp,'sample');
    init(folder,'world');
    const data=JSON.stringify(JSON.stringify(checked.file));
    writeFileSync(join(folder,'entry.js'),`Studio.start(({scene,camera})=>{
      const file=JSON.parse(${data}),T=Studio.THREE;
      const rig=file.kind==='rig'?Studio.character(file.definition):Studio.creature(file.definition);
      scene.add(rig.group,new T.HemisphereLight(0xffffff,0x8b98ad,2));
      const sun=new T.DirectionalLight(0xfff1cc,2);sun.position.set(-2,5,-4);scene.add(sun);
      scene.background=new T.Color('#273847');
      if(rig.update)rig.update(${tick});else for(let i=0;i<=${tick};i++)rig.step(1/60,{});
      Studio.applyPose(rig.joints,Studio.samplePose(file.clips[${clip}]?.frames,${tick}));
      const h=file.kind==='rig'?file.definition.height??1.8:file.definition.scale;
      const d=h*(file.kind==='rig'?2.4:Math.max(3.5,file.definition.span*1.8));
      camera.position.set(d*.44,h*.75,-d);
      camera.lookAt(0,h*.55,0);
      return ()=>{};
    })`);
    const {directory}=build(folder);
    app=await chromium.launch({executablePath:browser()});
    const p=await app.newPage({offline:true,viewport:{width:768,height:512}});
    await p.goto(pathToFileURL(join(directory,'index.html')).href+'?inspect');
    await p.waitForFunction(()=>window.report?.ready||window.report?.errors.length);
    const errors=await p.evaluate(()=>report.errors);
    if(errors.length)throw Error(errors[0].message);
    await p.evaluate(()=>studioStep(1));
    return {revision:checked.revision,tick,png:(await p.screenshot()).toString('base64')};
  }finally{
    await app?.close();
    rmSync(tmp,{recursive:true,force:true});
  }
}
