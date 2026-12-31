import * as T from 'three/webgpu';
import {random} from '../simulation.js';

const presets={
  'twilight-harbor':{sun:.075,key:0xffab71,fill:0x9989dc,ground:0x59435f,horizon:0xfa9279,zenith:0x272658,
    wind:.32,fog:.004,cloud:.56,exposure:1.04,bloom:.19,rain:0,roughness:.55},
  'tropical-noon':{sun:.91,key:0xffedca,fill:0xb3e7ff,ground:0xf4bc8b,horizon:0xabe6ed,zenith:0x1969b6,
    wind:.45,fog:.002,cloud:.34,exposure:1.14,bloom:.08,rain:0,roughness:.4},
  'storm-squall':{sun:.21,key:0xbed4ff,fill:0x6984a5,ground:0x526381,horizon:0x879cb2,zenith:0x152439,
    wind:.94,fog:.009,cloud:.92,exposure:.9,bloom:.18,rain:.85,roughness:.94}
};
export function climate({preset='twilight-harbor',light=false,...options}={}){
  if(!Object.hasOwn(presets,preset))throw Error('Unknown climate preset');
  const settings={...presets[preset],light,preset};
  for(const [key,value] of Object.entries(options)){
    const max={sun:1,fog:.025,wind:1,cloud:1,exposure:2,bloom:1,rain:1,roughness:1}[key];
    if(!max||!Number.isFinite(value)||value<0||value>max)throw Error('Invalid climate parameter '+key);
    settings[key]=value;
  }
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
