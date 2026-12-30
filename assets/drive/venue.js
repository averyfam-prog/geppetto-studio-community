import {Group,Mesh,Color,BufferGeometry,Float32BufferAttribute,DoubleSide,BoxGeometry,
  ConeGeometry,CylinderGeometry,InstancedMesh,Object3D} from 'three/webgpu';
import {random} from '../../simulation.js';
import {atmosphere} from '../world/sky.js';
import {circuit} from './circuit.js';
import {release} from './vehicle.js';

export function venue(scene,seed,{layout='ridge',width=13,mood='daylight',theme=layout==='field'?'mesa':'pine'}={}){
  if(!['pine','mesa'].includes(theme))throw Error('Expected pine or mesa');
  const field=layout==='field',mesa=theme==='mesa',track=field?null:circuit(layout,width);
  const rng=random(seed),group=new Group();
  const boundary={x:field?0:52,z:0,radius:field?180:190};
  const start=track?track.at(0):{x:0,z:32,yaw:0};
  const phase=rng()*6.28;
  const sky=atmosphere({tile:108,cfg:{habitat:mesa?'desert':'alpine'}},{mood},5);
  const oldFog=scene.fog;
  scene.fog=sky.fog;
  scene.add(group,sky.group);
  const {terrain,decor}=sky.materials;
  decor.side=DoubleSide;
  const half=410,spacing=2.5,n=half*2/spacing,cols=n+1;
  const heights=new Float32Array(cols**2);
  const pos=[],colors=[],indices=[];
  const dist=(x,z)=>Math.hypot(x-boundary.x,z);
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const x=i*spacing-half+boundary.x,z=j*spacing-half,d=dist(x,z);
    const h=(field?1.55:2.15)*Math.sin(x*.032+phase)*Math.cos(z*.047)+1.15*Math.sin(z*.028+x*.033)+
      (field?.45*Math.cos(z*.11+phase)*Math.sin(x*.1):0)+
      Math.max(0,d-boundary.radius-9)*(.41+.13*Math.cos(z*.057)+.18*Math.sin(x*.048)+.052*rng());
    const k=j*cols+i;
    heights[k]=h;pos.push(x,h,z);
    const tint=new Color(mesa?0xe5a161:0x7eac53).multiplyScalar(.85+.13*Math.sin(.127*x+.08*z)+.12*rng());
    colors.push(tint.r,tint.g,tint.b);
    if(i<n&&j<n)indices.push(k,k+cols,k+1,k+1,k+cols,k+cols+1);
  }
  function height(x,z){
    const u=(x-boundary.x+half)/spacing,v=(z+half)/spacing;
    if(u<0||v<0||u>n||v>n)return 0;
    const i=Math.min(n-1,Math.floor(u)),j=Math.min(n-1,Math.floor(v));
    const a=u-i,b=v-j,k=j*cols+i,H=heights;
    return a+b<=1?H[k]*(1-a-b)+H[k+1]*a+H[k+cols]*b:
      H[k+cols+1]*(a+b-1)+H[k+1]*(1-b)+H[k+cols]*(1-a);
  }
  function mesh(p,c,idx,mat){
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(p,3));
    g.setAttribute('color',new Float32BufferAttribute(c,3));
    if(mat===terrain)g.setAttribute('canopy',new Float32BufferAttribute(new Float32Array(p.length/3),1));
    g.setIndex(idx);g.computeVertexNormals();group.add(new Mesh(g,mat));
  }
  mesh(pos,colors,indices,terrain);
  const batches=new Map(),tmp=new Object3D();
  function prop(shape,color,x,y,z,w,h,d,yaw=0){
    const key=shape+color;
    if(!batches.has(key))batches.set(key,{shape,color,list:[]});
    tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.y=-yaw;
    tmp.updateMatrix();batches.get(key).list.push(tmp.matrix.clone());
  }
  if(track){
    group.userData.studioTrack={track,height};
    const p=[],c=[],idx=[];
    function band(s,t,left,right,col,lift=.065){
      const k=p.length/3,rgb=new Color(col);
      for(const [along,off] of [[s,left],[s,right],[t,left],[t,right]]){
        const {x,z}=track.at(along,off);
        p.push(x,height(x,z)+lift,z);c.push(rgb.r,rgb.g,rgb.b);
      }
      idx.push(k,k+1,k+2,k+1,k+3,k+2);
    }
    const count=2*Math.ceil(track.length/3),h=width/2;
    for(let i=0;i<count;i++){
      const s=i*track.length/count,t=(i+1)*track.length/count;
      for(let j=0;j<8;j++)band(s,t,-h+j*width/8,-h+(j+1)*width/8,j===1||j===6?0x363e49:0x414a55);
      if(i%6<3)band(s,t,-.069,.069,0xffda79,.094);
      for(const side of [-1,1]){
        band(s,t,side*(h-.22),side*h,0xfffbea,.097);
        band(s,t,side*h,side*(h+.74),i%4<2?0xe74838:0xfff9e7,.077);
        if(i%8===0){
          const a=track.at(s,side*(h+1.36)),y=height(a.x,a.z);
          prop('box',0xfff4d2,a.x,y+.54,a.z,.23,1.08,.22,a.yaw);
          prop('box',side>0?0xfa5335:0x14263b,a.x,y+.85,a.z,.25,.22,.24,a.yaw);
        }
      }
    }
    for(let i=0;i<20;i++)for(let j=0;j<2;j++)band(j*.58,(j+1)*.58,-h+width*i/20,-h+width*(i+1)/20,(i+j)%2?0x131829:0xffffff,.13);
    mesh(p,c,idx,decor);
    for(const side of [-1,1]){
      const a=track.at(0,side*(h+1));
      prop('box',0x1c3046,a.x,height(a.x,a.z)+3,a.z,.45,6.8,.45,a.yaw);
    }
    const y=height(start.x,start.z)+6;
    prop('box',0x1c3046,start.x,y,start.z,width+3,1,.52,start.yaw);
    for(let i=-8;i<=8;i++){
      const a=track.at(0,i*.52);
      prop('box',i%2?0xffbd33:0xfaf9df,a.x,y,a.z,.48,.6,.55,a.yaw);
    }
  }
  const obstacles=[];
  for(let i=0;i<(mesa?165:2300);i++){
    const x=boundary.x+(rng()-.5)*575,z=(rng()-.5)*575,d=dist(x,z);
    if(field&&d<boundary.radius+4||track&&track.nearest(x,z).distance<width/2+6)continue;
    const y=height(x,z);
    if(mesa){
      const h=5+rng()**2*32,w=h*(.58+.7*rng());
      // Sink the base to the valley floor even on a very steep ridge.
      const base=Math.min(-7,y-w),top=y+h;
      prop('rock',0xad5035,x,(base+top)/2,z,w,top-base,w);
      prop('rock',0xe09459,x,top-h*.18,z,w*.88,h*.115,w*.88);
      prop('rock',0xffbc76,x,top,z,w*.86,h*.075,w*.86);
    }else{
      const h=4+rng()*12,w=h*.37;
      prop('box',0x634431,x,y+h*.18,z,.45,h*.45,.45);
      for(let j=0;j<3;j++)prop('pine',[0x163e36,0x21533b,0x386847][j],x,y+h*(.38+j*.21),z,w*(1-j*.22),h*.49,w*(1-j*.22));
    }
    if(d<boundary.radius)obstacles.push({x,z,radius:mesa?1.6:.28});
  }
  if(mesa){
    for(let i=0;i<2800;i++){
      const x=rng()*360-180,z=rng()*360-180;
      if(dist(x,z)>180||track&&track.nearest(x,z).distance<width/2+1)continue;
      const y=height(x,z),size=.08+rng()**3*.46;
      prop('rock',0xb0673c,x,y,z,size,size*.6,size*.76);
      if(i%5===0){
        for(let k=0;k<4;k++)prop('pine',k%2?0xb8a34e:0x887339,x+.13*Math.sin(k*3),y+.09,z+.18*Math.cos(k*2),.24,.28+rng()*.32,.24);
      }
    }
  }
  for(let i=0;i<120;i++){
    const t=i*Math.PI/60,x=boundary.x+Math.sin(t)*boundary.radius,z=Math.cos(t)*boundary.radius;
    const y=height(x,z);
    prop('box',0x26343f,x,y+1,z,.32,2,.32);
    prop('box',0xffbe38,x,y+2,z,.45,.55,.45);
  }
  for(const {shape,color,list} of batches.values()){
    const geo=shape==='pine'?new ConeGeometry(.5,1,7):shape==='rock'?new CylinderGeometry(.38,.56,1,7):new BoxGeometry();
    const col=new Color(color),rgb=[];
    for(let i=0;i<geo.attributes.position.count;i++)rgb.push(col.r,col.g,col.b);
    geo.setAttribute('color',new Float32BufferAttribute(rgb,3));
    const batch=new InstancedMesh(geo,decor,list.length);
    list.forEach((matrix,i)=>batch.setMatrixAt(i,matrix));
    group.add(batch);
  }
  return {group,start,boundary,obstacles,height,track,
    update(tick,camera){const p=camera.position;sky.update(tick,p.x,p.y,p.z);},
    dispose(){if(scene.fog===sky.fog)scene.fog=oldFog;sky.group.removeFromParent();release(group);sky.dispose();}};
}
