import {createHash} from 'node:crypto';
import {lstatSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';

export function runFolder(folder,id){
  if(typeof id!=='string'||!/^run-[a-zA-Z0-9_-]{6}$/.test(id))throw Error('Expected a Studio run ID');
  const builds=join(folder,'builds'),dir=join(builds,id);
  if(!lstatSync(builds).isDirectory()||!lstatSync(dir).isDirectory())throw Error('Expected regular build directories');
  return dir;
}

function boundedFile(path){
  const st=lstatSync(path);
  if(!st.isFile()||st.size>8388608)throw Error('Expected a regular run artifact up to 8 MiB');
  return readFileSync(path);
}

export function priorRun(folder,id){
  const dir=runFolder(folder,id);
  return {id,dir,report:JSON.parse(boundedFile(join(dir,'report.json'))),
    spec:JSON.parse(boundedFile(join(dir,'scenario.json')))};
}

function inputs(spec,n){
  return spec.steps.slice(0,n).map(({keys,ticks,press,button,tap,pointer,pad,action,reload,navigate})=>
    ({keys,ticks:ticks??0,press,button,tap,pointer,pad,action,reload:!!reload,navigate:!!navigate}));
}
export function checkMatch(prior,spec,index,viewport,current){
  const saved=prior.report.steps[index]?.observed;
  if(!saved||!isDeepStrictEqual(prior.report.viewport,viewport)||
    prior.spec.zone!==spec.zone||!isDeepStrictEqual(inputs(prior.spec,index+1),inputs(spec,index+1))||
    ['seed','tick','zone'].some(k=>current[k]!==saved[k]))
    throw Error('Pixel comparison needs the same viewport, zone, seed, tick and inputs through step '+(index+1));
}

// Runs on an isolated blank page. Never expose earlier screenshots to game code.
async function compareFrames({a,b,width,height,region,tolerance}){
  const [x,y,w,h]=region??[0,0,width,height];
  const canvas=new OffscreenCanvas(width,height);
  const context=canvas.getContext('2d',{willReadFrequently:true});
  async function decode(data){
    const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
    if(bitmap.width!==width||bitmap.height!==height)throw Error('Mismatched screenshot dimensions');
    context.clearRect(0,0,width,height);
    context.drawImage(bitmap,0,0);
    bitmap.close();
    return context.getImageData(x,y,w,h).data;
  }
  const left=await decode(a),right=await decode(b);
  let changed=0,x0=width,y0=height,x1=0,y1=0;
  for(let i=0;i<left.length;i+=4){
    const diff=Math.max(Math.abs(left[i]-right[i]),Math.abs(left[i+1]-right[i+1]),Math.abs(left[i+2]-right[i+2]));
    if(diff<=tolerance)continue;
    const px=x+i/4%w,py=y+Math.floor(i/4/w);
    changed++;
    x0=Math.min(px,x0);y0=Math.min(py,y0);x1=Math.max(px,x1);y1=Math.max(py,y1);
  }
  return {changed,total:w*h,tolerance,bounds:changed?[x0,y0,x1-x0+1,y1-y0+1]:null};
}

export async function pixelDiff(app,prior,index,current,viewport,{region,tolerance=8}={}){
  const png=boundedFile(join(prior.dir,'step-'+(index+1)+'.png'));
  if(png.length<24||png.toString('hex',0,8)!=='89504e470d0a1a0a'||
    png.readUInt32BE(16)!==viewport.width||png.readUInt32BE(20)!==viewport.height)
    throw Error('Expected matching Studio PNG dimensions');
  const page=await app.newPage({serviceWorkers:'block'});
  try{
    return {reference:prior.id,...await page.evaluate(compareFrames,{
      a:png.toString('base64'),b:current.toString('base64'),...viewport,region,tolerance
    })};
  }finally{await page.close();}
}

// Keep desktop frames below the 1568 px input limit of common vision adapters.
// Touch coordinates and saved pixel comparisons must retain their original grid.
export const reviewViewport=Object.freeze({width:1536,height:864});
export function scenarioViewport(spec,previous){
  if(spec.mobile)return {width:390,height:844};
  const legacy=spec.resolution==='legacy'||(!spec.resolution&&(
    (previous?.width===1100&&previous.height===640)||spec.steps.some(s=>s.tap)));
  return legacy?{width:1100,height:640}:reviewViewport;
}
export async function captureFrame(page,options={},scale=1){
  const png=await page.screenshot({...options,type:'png',scale:scale===1?'css':'device'});
  const width=png.readUInt32BE(16),height=png.readUInt32BE(20);
  const viewport=page.viewportSize();
  const info=await page.evaluate(()=>({devicePixelRatio:window.devicePixelRatio,backend:window.report?.backend,vendor:window.report?.vendor,fallback:window.report?.isFallbackAdapter}));
  if(width!==viewport.width*scale||height!==viewport.height*scale)throw Error('Screenshot dimensions differ from the requested viewport');
  const canvas=await page.evaluate(()=>{
    const c=[...document.querySelectorAll('canvas')].sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0];
    if(!c)return null;
    return {width:c.width,height:c.height,displayWidth:c.clientWidth,displayHeight:c.clientHeight};
  });
  const upscaled=!canvas||!canvas.width||!canvas.height||canvas.width+1<canvas.displayWidth||canvas.height+1<canvas.displayHeight;
  const frame={width,height,viewport,scale,...info,sha256:createHash('sha256').update(png).digest('hex'),format:'png',canvas,upscaled};
  if(upscaled)frame.warning='Missing or low-resolution game canvas. Verify the render before judging fine detail.';
  return {png,frame};
}

export async function frameEvidence(folder,id,step,crop){
  if(!Number.isInteger(step)||step<1||step>200)throw Error('Expected step 1..200');
  const {dir,report}=priorRun(folder,id);
  const source=boundedFile(join(dir,'step-'+step+'.png'));
  const frame=report.steps[step-1]?.observed.frame;
  if(!frame?.sha256||createHash('sha256').update(source).digest('hex')!==frame.sha256)throw Error('Unverified frame');
  let png=source.toString('base64');
  if(crop){
    const [x,y,w,h]=crop;
    if(crop.length!==4||!crop.every(Number.isInteger)||x<0||y<0||w<1||h<1||x+w>frame.width||y+h>frame.height)throw Error('Invalid crop');
    const {chromium}=await import('playwright-core');
    const {browser}=await import('./config.mjs');
    const app=await chromium.launch({executablePath:browser(),chromiumSandbox:true});
    try{
      const page=await app.newPage({offline:true});
      png=await page.evaluate(async({png,x,y,w,h})=>{
        const image=new Image();image.src='data:image/png;base64,'+png;await image.decode();
        const c=document.createElement('canvas');c.width=w;c.height=h;
        c.getContext('2d').drawImage(image,x,y,w,h,0,0,w,h);
        return c.toDataURL().split(',')[1];
      },{png,x,y,w,h});
    }finally{await app.close();}
  }
  return {id,step,build:report.build,frame,crop,png};
}
