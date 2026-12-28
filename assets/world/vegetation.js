// Templates belong to the world, transforms belong to the tile.
// Coloured facets let one material serve bark, petals, rock and leaves.
import {Color,BufferGeometry,Float32BufferAttribute,InstancedMesh,Object3D,Group,Mesh} from 'three/webgpu';
import {hash,noise} from './land.js';

export function facets(){
  const pos=[],rgb=[];
  function triangle(a,b,c,color,f=1){
    pos.push(...a,...b,...c);
    for(let k=0;k<3;k++) rgb.push(color.r*f,color.g*f,color.b*f);
  }
  function limb(a,b,r,top,col,n=5){
    const [x,y,z]=a,[u,v,w]=b;
    let p,q;
    for(let i=0;i<=n;i++){
      const s=6.283185*i/n,dx=Math.sin(s),dz=Math.cos(s);
      const c=[x+dx*r,y,z+dz*r],d=[u+dx*top,v,w+dz*top];
      if(i){
        triangle(p,c,q,col,0.86+i/n*0.24);
        if(top>0) triangle(q,c,d,col,0.86+i/n*0.24);
      }
      p=c;q=d;
    }
  }
  function crown(x,y,z,rx,ry,rz,col,n,seed,conifer=false){
    const bottom=[x,y-ry*(conifer?0.34:0.92),z];
    const top=[x+rx*0.12,y+ry,z];
    let p,q;
    for(let i=0;i<=n;i++){
      const j=i%n;
      const a=6.283185*j/n+seed;
      const size=0.81+0.35*hash(56,seed,j);
      const dx=Math.sin(a)*rx*size,dz=Math.cos(a)*rz*size;
      const c=[x+dx,y-ry*(conifer?0.09+(i%2)*0.17:0.32)+ry*0.22*hash(57,seed,j),z+dz];
      const taper=conifer?0.49:0.86;
      const d=[x+dx*taper-rx*0.13,y+ry*(0.28+0.33*hash(58,seed,j)),z+dz*taper];
      if(i){
        const f=hash(59,seed,j);
        triangle(p,bottom,c,col,0.55+0.20*f);
        triangle(p,c,q,col,0.73+0.35*f);
        triangle(q,c,d,col,0.89+0.31*f);
        triangle(q,d,top,col,1.14+0.26*f);
      }
      p=c;q=d;
    }
  }
  function finish(){
    if(!pos.length) return null;
    const geo=new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new Float32BufferAttribute(rgb,3));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  }
  return {limb,crown,triangle,finish};
}

const palette=['#1b6054','#3d8156','#7ba441','#b7c755','#dc7b2d'].map(c=>new Color(c));
const bark=new Color('#704831'),birch=new Color('#d1bd96');
function tree(type,lod){
  const f=facets(),pine=type<2,col=palette[type];
  const trunk=type===3?birch:bark;
  if(lod===2){
    if(pine) f.limb([0,-0.07,0],[0,1,0],0.21,0,col,5);
    else{
      f.limb([0,-0.1,0],[0,0.63,0],0.046,0.021,trunk,3);
      f.crown(0,0.65,0,0.3,0.38,0.3,col,4,5);
    }
    return f.finish();
  }
  f.limb([0,-0.19,0],[0.009,pine?0.92:0.68,0],0.041,0.012,trunk,lod?4:7);
  if(pine){
    for(let i=0;i<(lod?2:4);i++){
      const t=i/(lod?1:3),r=0.198-t*0.09;
      const color=col.clone().multiplyScalar(0.72+0.44*t);
      f.crown(0,0.26+0.50*t,0,r,0.41-t*0.14,r,color,lod?5:10,i+11*type,true);
    }
  }else{
    const count=lod?3:9;
    for(let i=0;i<count;i++){
      const a=i*2.4+type;
      const t=i/(count-1),branch=(1-t)*0.17;
      const x=branch*Math.cos(a),z=branch*Math.sin(a),y=0.5+0.31*t;
      if(!lod) f.limb([0,0.27+0.31*t,0],[x,y,z],0.019,0.003,trunk,4);
      const r=lod?0.225:0.153+0.057*hash(type,i,5);
      const c=col.clone().multiplyScalar(0.74+0.44*t+0.13*Math.sin(i*4));
      f.crown(x,y,z,r,0.195,r*0.86,c,lod?5:7,27*type+i);
    }
  }
  return f.finish();
}

export function vegetation(land,material){
  const models=new Map(),pose=new Object3D();
  const alpine=land.cfg.habitat==='alpine';
  function build(cell,lod){
    const root=new Group();
    const sets=[[],[],[],[],[]];
    for(const t of cell.trees){
      const r=t.variant;
      const type=alpine?(r<0.54?0:1):r<0.22?0:r<0.42?1:r<0.78?2:r<0.93?3:4;
      sets[lod===2?(type<2?0:2):type].push(t);
    }
    for(let i=0;i<sets.length;i++) if(sets[i].length){
      const key=i*3+lod;
      if(!models.has(key)) models.set(key,tree(i,lod));
      const batch=new InstancedMesh(models.get(key),material,sets[i].length);
      sets[i].forEach(({x,y,z,size,variant},j)=>{
        pose.position.set(x,y,z);
        pose.rotation.y=variant*38;
        const r=size*(0.95+0.22*Math.sin(variant*28));
        pose.scale.set(r,size,r);
        pose.updateMatrix();
        batch.setMatrixAt(j,pose.matrix);
      });
      batch.computeBoundingSphere();
      root.add(batch);
    }
    return root;
  }
  return {build,dispose:()=>models.forEach(g=>g.dispose())};
}

const greens=['#6aa94a','#a2ba42','#839537','#d6bc65'].map(c=>new Color(c));
const petals=['#f9f4bd','#f9bd2a','#bd81ea','#ef8250'].map(c=>new Color(c));
const rock=new Color('#969486');
export function groundCover(land,cell,material){
  const {tile,seed}=land,{cx,cz}=cell;
  const f=facets(),forest=land.cfg.habitat==='woodland';
  const count=forest?490:210;
  for(let i=0;i<count;i++){
    const rand=j=>hash(seed,cx*1024+i,cz,j+300);
    const x=(cx+rand(0))*tile,z=(cz+rand(1))*tile;
    const y=land.groundAt(x,z);
    if(y<0.08||land.cfg.habitat==='alpine'&&y>95||land.reserved(x,z)) continue;
    const distance=forest?Math.abs(x-land.pathX(-z)):Infinity;
    const r=rand(2);
    if(r<0.108){
      const size=(distance<1.3?0.09:0.43)*(0.4+rand(3));
      f.crown(x,y-size*0.16,z,size,size*0.64,size*0.74,rock,5,i);
      continue;
    }
    if(distance<1.05||noise(seed,x*0.15,z*0.15,49)<0.23) continue;
    const color=greens[Math.floor(rand(3)*greens.length)];
    const h=(0.15+0.27*rand(4))*(forest?1:1.7);
    const bush=r>0.955&&distance>2.7;
    if(bush){
      for(let j=0;j<3;j++) f.crown(x+Math.sin(j*4)*h,y+h*0.74,z+Math.cos(j*4)*h,h*1.6,h*1.41,h*1.6,color,5,i+j);
      continue;
    }
    const flower=r>0.81;
    for(let j=0;j<5;j++){
      const a=i+2.4*j,dx=Math.sin(a)*h,dz=Math.cos(a)*h;
      const u=x+0.64*dx,v=z+0.64*dz;
      const tip=[u+0.4*dx,y+h*(1.06-0.14*j),v+0.4*dz];
      f.triangle([u-dz*0.19,y-h*0.45,v+dx*0.19],[u+dz*0.19,y-h*0.45,v-dx*0.19],tip,color,0.81+j*0.11);
      if(j===0&&flower) f.crown(...tip,h*0.24,h*0.19,h*0.24,petals[Math.floor(rand(5)*4)],4,i);
    }
  }
  const geo=f.finish();
  if(!geo) return null;
  const mesh=new Mesh(geo,material);
  mesh.userData.skipReflection=true;
  mesh.name='Meadow';
  return mesh;
}
