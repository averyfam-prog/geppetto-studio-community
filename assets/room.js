import {DirectionalLight,PointLight} from 'three/webgpu';
import {range,point} from './environment.js';

// Layer 30 is reserved for roof meshes hidden from the gameplay camera.
const cutaway=30;
export function room({x=0,y=0,z=0,width=8,height=4,depth=8,roof,
  color=0xffce89,power=16,outside=.15,response=8,wall=.75}={}){
  point(x,z);point(y,0);
  for(const [k,v] of Object.entries({width,height,depth}))range(k,v,.01,1e5);
  range('power',power,0,1e6);range('outside',outside,0,1);
  range('response',response,.01,100);range('wall',wall,0,1);
  const saved=[];
  roof?.traverse(o=>{if(o.isMesh)saved.push([o,o.layers.mask,o.castShadow]);});
  for(const [o] of saved)o.castShadow=true;
  const light=new PointLight(color,power*outside,Math.hypot(width,height,depth));
  light.position.set(x,y+height*.72,z);
  function contains(p){
    point(p.x,p.z);point(p.y,0);
    return Math.abs(p.x-x)<=width/2&&Math.abs(p.z-z)<=depth/2&&p.y>=y&&p.y<=y+height;
  }
  // Segment vs axis-aligned bounds, including two exterior endpoints.
  function occlusion(a,b){
    const first=contains(a),last=contains(b);
    if(first&&last)return 0;
    if(first||last)return wall;
    let lo=0,hi=1;
    for(const [key,min,size] of [['x',x-width/2,width],['y',y,height],['z',z-depth/2,depth]]){
      const d=b[key]-a[key],start=min-a[key];
      if(!d){if(start>0||start+size<0)return 0;continue;}
      const t=start/d,u=(start+size)/d;
      lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));
      if(lo>=hi)return 0;
    }
    return 1-(1-wall)**2;
  }
  let inside=false;
  function step(dt,focus){
    range('dt',dt,0,1);
    const next=contains(focus);
    if(next!==inside){
      inside=next;
      for(const [o,mask] of saved)o.layers.mask=inside?1<<cutaway:mask;
    }
    light.intensity+=(power*(inside?1:outside)-light.intensity)*(1-Math.exp(-response*dt));
    return inside;
  }
  return {light,contains,step,occlusion,dispose(){
    for(const [o,mask,cast] of saved){o.layers.mask=mask;o.castShadow=cast;}
    light.removeFromParent();light.dispose();
  }};
}
room.sun=function({x=0,y=0,z=0,span=40,resolution=1024,color=0xffffff,power=2,direction=[.4,1,.25]}={}){
  range('span',span,.1,1e5);range('power',power,0,100);
  if(![256,512,1024,2048,4096].includes(resolution))throw RangeError('Invalid shadow resolution');
  point(x,z);point(y,0);
  const [dx,dy,dz]=direction;
  point(dx,dz);range('sun elevation',dy,.001,1e5);
  const light=new DirectionalLight(color,power);
  light.target.position.set(x,y,z);
  light.position.set(dx,dy,dz).normalize().multiplyScalar(span).add(light.target.position);
  light.castShadow=true;
  const s=light.shadow,h=span/2;
  s.camera.layers.enable(cutaway);
  Object.assign(s.camera,{left:-h,right:h,top:h,bottom:-h,near:.01,far:span*2});
  s.camera.updateProjectionMatrix();
  s.normalBias=span/resolution*.75;
  s.mapSize.set(resolution,resolution);
  return light;
};
