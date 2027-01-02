import {analyze,observeTargets} from './scene.mjs';

const studio=window.Studio;
const {start,village}=studio;
const villages=[];
if(village)studio.village=(...args)=>{
  const result=village(...args);
  villages.push(result);
  return result;
};
studio.start=(make,options)=>start(ctx=>{
  window.__studioAnalyze=cfg=>analyze(ctx.scene,ctx.camera,cfg,villages);
  const update=make(ctx),names=window.__studioTrack;
  if(!names?.length)return update;
  let tick=0;
  const frames=[observeTargets(ctx.scene,names,tick)];
  window.__studioFrames=()=>frames.splice(0);
  return (...args)=>{
    const result=update(...args);
    if(frames.length<602)frames.push(observeTargets(ctx.scene,names,++tick));
    return result;
  };
},options);
