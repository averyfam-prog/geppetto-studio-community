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
  return spec.steps.slice(0,n).map(({keys,ticks,press,button,tap,reload,navigate})=>
    ({keys,ticks:ticks??0,press,button,tap,reload:!!reload,navigate:!!navigate}));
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
