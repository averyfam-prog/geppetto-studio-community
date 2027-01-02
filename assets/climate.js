import * as T from 'three/webgpu';
import {climateLimits,validateOptions,fogDensity} from './effect-limits.js';
import {random} from '../simulation.js';

const presets={
  'alpine-dawn':{sun:.14,key:0xffd2aa,fill:0xc4d9ff,ground:0xb5c7df,horizon:0xffd6b8,zenith:0x456395,
    wind:.56,fog:.00125,cloud:.41,exposure:1.06,bloom:.11,rain:0,roughness:.33},
  'forest-clearing':{sun:.59,key:0xffe4ac,fill:0xb8dcff,ground:0x82885b,horizon:0xd3e8e0,zenith:0x5781a0,
    wind:.21,fog:.003,cloud:.35,exposure:1,bloom:.08,rain:0,roughness:.18},
  'rainy-city':{sun:.065,key:0xfcc488,fill:0x95b6ea,ground:0x4d4560,horizon:0x716a89,zenith:0x17284e,
    wind:.48,fog:.0025,cloud:.82,exposure:1.12,bloom:.24,rain:.52,roughness:.65},
  'twilight-harbor':{sun:.075,key:0xffab71,fill:0x9989dc,ground:0x59435f,horizon:0xfa9279,zenith:0x272658,
    wind:.32,fog:.002,cloud:.56,exposure:1.04,bloom:.19,rain:0,roughness:.55},
  'tropical-noon':{sun:.91,key:0xffedca,fill:0xb3e7ff,ground:0xf4bc8b,horizon:0xabe6ed,zenith:0x1969b6,
    wind:.45,fog:.001,cloud:.34,exposure:1.14,bloom:.08,rain:0,roughness:.4},
  'storm-squall':{sun:.21,key:0xbed4ff,fill:0x6984a5,ground:0x526381,horizon:0x879cb2,zenith:0x152439,
    wind:.94,fog:.0045,cloud:.92,exposure:.9,bloom:.18,rain:.85,roughness:.94}
};
export function climate({preset='twilight-harbor',light=false,...options}={}){
  if(!Object.hasOwn(presets,preset))throw Error('Unknown climate preset');
  if(typeof light!=='boolean')throw Error('Expected boolean light quality');
  const settings={...presets[preset],light,preset,scatter:.5,grade:1,humidity:0};
  if(options.hour!=null){
    const hour=options.hour;
    if(!Number.isFinite(hour)||hour<0||hour>24)throw Error('Invalid hour');
    const day=Math.max(0,Math.sin(Math.PI*(hour-6)/12));
    const sky=Math.min(1,day*1.6+.12);
    const shade=(value,base)=>new T.Color(base).lerp(new T.Color(value),sky).getHex();
    settings.sun=day;
    settings.zenith=shade(settings.zenith,0x111632);
    settings.horizon=shade(settings.horizon,0x2b3654);
    settings.key=shade(settings.key,0x4d679b);
    settings.fill=shade(settings.fill,0x384568);
    delete options.hour;
  }
  validateOptions('Studio.climate',options,climateLimits);
  if(options.fogDistance!==undefined&&options.fog!==undefined)throw Error('Choose fogDistance in metres or fog density, not both.');
  Object.assign(settings,options);
  settings.fog=options.fogDistance===undefined?settings.fog*(1+settings.humidity*.75):fogDensity(options.fogDistance);
  settings.scatter+=settings.humidity*(1-settings.scatter)*.6;
  return settings;
}
let nextVoice=0;
export function environment({scene,camera,seed},{coastal=false,...options}={}){
  if(typeof coastal!=='boolean')throw Error('Expected coastal boolean');
  const prefix='climate-'+(++nextVoice)+'-';
  let mixer;
  function release(){
    mixer?.loop('wind',0,{key:prefix+'wind'});
    if(coastal)mixer?.loop('surf',0,{key:prefix+'surf'});
    mixer=null;
  }
  const c=climate(options);
  scene.userData.climate=c;
  scene.fog=new T.FogExp2(c.horizon,c.fog);
  const rng=random(seed),count=Math.ceil(c.rain*(c.light?250:1200)),points=new Float32Array(6*count);
  for(let i=0;i<count;i++){
    const x=rng()*50-25,y=rng()*26,z=rng()*50-25;
    points.set([x,y,z,x+.07*c.wind,y-.38,z],6*i);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(points,3));
  const rain=new T.LineSegments(geo,new T.LineBasicMaterial({color:0x9dd5ec,transparent:true,opacity:.37,depthWrite:false}));
  if(count)scene.add(rain);
  function step(tick,sound){
    if(sound!==mixer){release();mixer=sound}
    if(tick%30===0&&sound){
      sound.loop('wind',c.wind,{level:.25,key:prefix+'wind'});
      if(coastal)sound.loop('surf',.2+.55*c.wind,{level:.38,key:prefix+'surf'});
    }
    if(!count)return;
    rain.position.copy(camera.position);rain.position.y-=13;
    for(let i=0;i<count;i++){
      const y=(points[i*6+1]-.33+26)%26;
      points[i*6+1]=y;points[i*6+4]=y-.38;
    }
    geo.attributes.position.needsUpdate=true;
  }
  return {settings:c,step,dispose(){release();rain.removeFromParent();geo.dispose();rain.material.dispose();delete scene.userData.climate}};
}
