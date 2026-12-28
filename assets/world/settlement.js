import {Color} from 'three/webgpu';
import {hash} from './land.js';

const wood=new Color('#774632'),beam=new Color('#4f3126'),brick=new Color('#994434');
const tile=new Color('#cc6244'),glaze=new Color('#ffdf88'),gray=new Color('#71635a');
const walls=['#ffe5bc','#f0ba82','#ecdcca','#edbb9b'].map(s=>new Color(s));
function builder(face){
  function quad(a,b,c,d,col){
    face(a,b,c,col,1);face(a,c,d,col,1);
  }
  function box(x,y,z,w,h,d,col){
    const a=x-w*0.5,b=x+w*0.5,c=z-d*0.5,e=z+d*0.5,f=y+h;
    const p=[a,y,c],q=[b,y,c],r=[b,y,e],s=[a,y,e];
    const u=[a,f,c],v=[b,f,c],w0=[b,f,e],t=[a,f,e];
    quad(u,t,w0,v,col);
    quad(q,p,u,v,col);
    quad(s,r,w0,t,col);
    quad(p,s,t,u,col);
    quad(r,q,v,w0,col);
  }
  return {quad,box};
}

// One roof silhouette persists across the detail swap. Piers deliberately
// project into the channel. Their approach points are outside the planks.
export function pier({edge,bankX,z,deckY,side},face,near){
  const {box}=builder(face);
  const end=bankX+1.65*side,len=Math.abs(end-edge);
  box((end+edge)/2,deckY-0.26,z,len,0.24,2.8,wood);
  for(const sign of [-1,1]){
    for(let i=0;i<3;i++){
      const x=edge+side*(0.24+i*len*0.39),v=z+sign*1.27;
      box(x,-2.5,v,0.26,3.92,0.26,beam);
      if(near) box(x,1.42,v,0.28,0.13,0.28,walls[0]);
    }
  }
  if(near){
    const count=Math.floor(len*2.6);
    for(let i=0;i<count;i++) box(edge+side*(i+0.5)*len/count,deckY-0.02,z,
      0.94*len/count,0.05,2.7,i%3===0?wood:gray);
    box(bankX,deckY,z+1,0.18,3.12,0.18,beam);
    box(bankX,deckY+2.71,z+1,0.52,0.56,0.52,glaze);
    box(bankX,deckY+3.27,z+1,0.7,0.15,0.7,brick);
  }
}

export function hamlet(land,index,face,near){
  const {box,quad}=builder(face);
  const lots=land.structures(index),u=land.tile/56;
  for(let i=0;i<5;i++){
    const random=k=>hash(land.seed,index,i,k+160);
    const {x,y,z,rx,rz}=lots[i];
    const wall=walls[Math.floor(random(1)*walls.length)];
    const ridge=y+u*(3.9+random(2)*1.75),eaves=ridge-1.6*u;
    const color=i%2?brick:tile;
    let base=y-0.9*u;
    for(const a of [-rx,rx]) for(const b of [-rz,rz])
      base=Math.min(base,land.groundAt(x+a,z+b)-0.35*u);
    box(x,base,z,2*rx,eaves-base,2*rz,wall);
    const left=x-rx-0.35*u,right=x+rx+0.35*u,back=z-rz-0.35*u,front=z+rz+0.35*u;
    quad([left,eaves,front],[x,ridge,front],[x,ridge,back],[left,eaves,back],color);
    quad([x,ridge,front],[right,eaves,front],[right,eaves,back],[x,ridge,back],color);
    face([x-rx,eaves,z+rz],[x+rx,eaves,z+rz],[x,ridge,z+rz],wall,0.8);
    face([x+rx,eaves,z-rz],[x-rx,eaves,z-rz],[x,ridge,z-rz],wall,0.8);
    if(!near) continue;
    box(x+u,eaves,z-0.65*u,0.6*u,2.1*u,0.65*u,gray);
    box(x,eaves-0.28*u,z,2.1*rx,0.26*u,2.1*rz,wood);
    for(const a of [-1,1]){
      box(x+a*rx,y-0.65*u,z,0.16*u,2.58*u,0.92*u,beam);
      for(const b of [-1,1]){
        box(x+a*rx,y-u,z+b*rz,0.23*u,eaves-y+u,0.23*u,beam);
        box(x+a*rx,y+1.08*u,z+b*1.13*u,0.12*u,0.78*u,0.66*u,glaze);
        box(x+a*1.13*u,y+1.08*u,z+b*rz,0.78*u,0.78*u,0.12*u,glaze);
      }
    }
  }
}
