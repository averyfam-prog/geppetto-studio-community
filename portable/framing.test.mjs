import test from 'node:test';
import assert from 'node:assert/strict';
import {quality} from './quality.mjs';
import {settings} from './inspect.mjs';
test('highlight review separates clipped subject and deliberate silhouette',()=>{
 const pixels=Array(40*40*4).fill(255);
 const scene={targets:{rack:{framed:true,screen:[.5,.5],heightFraction:.3}}};
 const q=quality(pixels,40,40,scene);
 assert(q.warnings.some(w=>w.code==='clipped-focus'));
 const cfg=settings({exceptions:[{id:'rack',code:'low-local-contrast',reason:'opening silhouette'}]});
 const dark=quality(pixels.fill(5),40,40,scene,null,cfg);
 assert(dark.accepted.length===1&&!dark.warnings.some(w=>w.code==='clipped-focus'));
 assert(!quality(pixels.fill(140),40,40,scene).warnings.some(w=>w.code==='clipped-focus'));
});
