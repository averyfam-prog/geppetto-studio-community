import {analyze} from './scene.mjs';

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
  return make(ctx);
},options);
