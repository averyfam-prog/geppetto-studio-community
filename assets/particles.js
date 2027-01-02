import {InstancedMesh,OctahedronGeometry,MeshBasicMaterial,Matrix4} from 'three/webgpu';
import {random} from '../simulation.js';
import {point,range} from './environment.js';

import {particleSizes,particleLimits,validateOptions} from './effect-limits.js';

const presets={
  snow:{fall:2,color:0xffffff},
  rain:{fall:16,color:0x92cdff},
  dust:{fall:-.3,color:0xe5ba86},
  spray:{burst:true,color:0xbeedff}
};
const wrap=(v,c,w)=>v-w*Math.floor((v-c)/w+.5);
export function particles(kind='snow',options={}){
  if(typeof kind!=='string'||!Object.hasOwn(presets,kind))throw Error('Unknown particle preset');
  const {seed=42,count=1024,width=30,height=18,fall=1,radius=particleSizes[kind].radius,color,stretch=particleSizes[kind].stretch,
    burst=false,gravity=9.8,life=1,spread=2}= {...presets[kind],...options};
  validateOptions('Studio.particles',{count,seed,width,height,fall,radius,stretch,gravity,life,spread},particleLimits,kind);
  if(typeof burst!=='boolean')throw TypeError('Studio.particles: burst must be boolean');
  const mesh=new InstancedMesh(new OctahedronGeometry(1),new MeshBasicMaterial({color}),count);
  mesh.frustumCulled=false;
  const matrix=new Matrix4(),data=new Float64Array(count*7);
  let rng,cursor,initialized,density=1;
  function reset(){
    cursor=0;initialized=false;rng=random(seed);data.fill(0);mesh.count=0;
  }
  reset();
  function emit({x,y,z,vx=0,vy=2,vz=0},number=8){
    if(!burst)throw Error('emit requires burst mode');
    point(x,z);point(y,vy);point(vx,vz);range('number',number,0,32768,true);
    if(!density)return;
    for(let n=0;n<Math.min(count,number);n++){
      const i=cursor*7;
      cursor=(cursor+1)%count;
      data[i]=x;data[i+1]=y;data[i+2]=z;
      data[i+3]=vx+(rng()*2-1)*spread;
      data[i+4]=vy+(rng()*2-1)*spread;
      data[i+5]=vz+(rng()*2-1)*spread;
      data[i+6]=life;
    }
  }
  function step(dt,{x=0,y=0,z=0}={},windX=0,windZ=0){
    range('dt',dt,0,1);point(x,z);point(y,0);
    range('windX',windX,-500,500);range('windZ',windZ,-500,500);
    mesh.count=0;
    if(!density)return 0;
    const max=Math.floor(count*density);
    for(let i=0;i<data.length;i+=7){
      let r=radius;
      if(burst){
        if(data[i+6]<=0)continue;
        data[i+6]-=dt;
        if(data[i+6]<=0)continue;
        data[i+4]-=gravity*dt;
        data[i]+=(data[i+3]+windX)*dt;
        data[i+1]+=data[i+4]*dt;
        data[i+2]+=(data[i+5]+windZ)*dt;
        r*=data[i+6]/life;
      }else{
        if(!initialized){
          data[i]=x+(rng()-.5)*width;data[i+1]=y+(rng()-.5)*height;
          data[i+2]=z+(rng()-.5)*width;data[i+3]=.7+.6*rng();
        }
        data[i]=wrap(data[i]+windX*dt,x,width);
        data[i+1]=wrap(data[i+1]-fall*dt*data[i+3],y,height);
        data[i+2]=wrap(data[i+2]+windZ*dt,z,width);
        r*=data[i+3];
      }
      if(mesh.count<max)mesh.setMatrixAt(mesh.count++,matrix.makeScale(r,r*stretch,r).setPosition(data[i],data[i+1],data[i+2]));
    }
    initialized=true;
    mesh.instanceMatrix.needsUpdate=true;
    return mesh.count;
  }
  return {mesh,step,emit,reset,intensity(value){
    density=range('intensity',value,0,1);
    mesh.visible=density>0;
    if(!density)reset();
  },dispose(){mesh.removeFromParent();mesh.dispose();mesh.geometry.dispose();mesh.material.dispose();}};
}
