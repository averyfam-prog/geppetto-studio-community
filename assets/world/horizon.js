import {BufferGeometry,Float32BufferAttribute,Mesh,Color,DynamicDrawUsage} from 'three/webgpu';
import {smooth} from './land.js';

// Fixed topology. Four divisions per distant tile and twenty along every
// shared edge with a foreground tile. The inner edge borrows exact positions,
// normals and colors from the visible terrain, rather than hiding cracks.
export function horizon(land,material,radius,extra){
  if(!extra) return null;
  const edge=radius*20,outer=(radius+extra)*20;
  const coords=[],lookup=new Map(),indices=[];
  const stride=outer*2+21;
  function vertex(x,z){
    const key=(z+outer)*stride+x+outer;
    if(!lookup.has(key)){
      lookup.set(key,coords.length);
      const inner=(x===-edge||x===edge+20)&&z>=-edge&&z<=edge+20||
                  (z===-edge||z===edge+20)&&x>=-edge&&x<=edge+20;
      coords.push({x,z,inner});
    }
    return lookup.get(key);
  }
  for(let z=-outer;z<outer+20;z+=5) for(let x=-outer;x<outer+20;x+=5){
    if(z>=-edge&&z<edge+20&&x>=-edge&&x<edge+20) continue;
    const loop=[[x,z],[x,z+5],[x+5,z+5],[x+5,z]];
    const border=loop.findIndex(([u,v],i)=>{
      const [a,b]=loop[(i+1)%4];
      return coords[vertex(u,v)].inner&&coords[vertex(a,b)].inner;
    });
    if(border<0){
      const [a,b,c,d]=loop.map(p=>vertex(...p));
      indices.push(a,b,d,b,c,d);
    }else{
      const [[x1,z1],[x2,z2],c,d]=[0,1,2,3].map(i=>loop[(i+border)%4]);
      const opposite=vertex(...d);
      let prev=vertex(x1,z1);
      for(let j=1;j<=5;j++){
        const next=vertex(x1+(x2-x1)*j/5,z1+(z2-z1)*j/5);
        indices.push(prev,next,opposite);
        prev=next;
      }
      indices.push(prev,vertex(...c),opposite);
    }
  }
  const geometry=new BufferGeometry();
  const [pos,normal,color]=['position','normal','color'].map(label=>{
    const attr=new Float32BufferAttribute(coords.length*3,3);
    geometry.setAttribute(label,attr.setUsage(DynamicDrawUsage));
    return attr;
  });
  geometry.setIndex(indices);
  const canopy=new Float32BufferAttribute(coords.length,1).setUsage(DynamicDrawUsage);
  geometry.setAttribute('canopy',canopy);
  const mesh=new Mesh(geometry,material);
  mesh.name='Distant terrain';
  mesh.frustumCulled=false;
  let lastI,lastK;
  const green=new Color('#688444'),stone=new Color('#756f68'),snow=new Color('#e9f6ff'),c=new Color();
  const scale=land.spacing;
  // A rolling cache of sampled heights. Only newly visible rows invoke noise.
  const size=2*(radius+extra+3)*4+1,values=new Float64Array(size*size);
  const xs=new Float64Array(values.length).fill(NaN),zs=new Float64Array(values.length);
  function sample(x,z){
    const slot=((x/5%size+size)%size)+size*((z/5%size+size)%size);
    if(xs[slot]!==x||zs[slot]!==z){
      xs[slot]=x;zs[slot]=z;
      values[slot]=land.height(x*scale,z*scale);
    }
    return values[slot];
  }
  function update(i,k,cells){
    if(lastI===i&&lastK===k) return;
    lastI=i;lastK=k;
    for(let n=0;n<coords.length;n++){
      const {x,z,inner}=coords[n],u=i*20+x,v=k*20+z;
      if(inner){
        const a=Math.min(i+radius,Math.floor(u/20)),b=Math.min(k+radius,Math.floor(v/20));
        const src=cells.get(a+','+b).terrain.geometry.attributes;
        const j=(v-b*20)*21+u-a*20;
        pos.copyAt(n,src.position,j);
        normal.copyAt(n,src.normal,j);
        color.copyAt(n,src.color,j);
        canopy.copyAt(n,src.canopy,j);
      }else{
        const y=sample(u,v);
        pos.setXYZ(n,u*scale,y,v*scale);
        const sx=(sample(u-5,v)-sample(u+5,v))/(10*scale);
        const sz=(sample(u,v-5)-sample(u,v+5))/(10*scale);
        const f=1/Math.sqrt(1+sx*sx+sz*sz);
        normal.setXYZ(n,sx*f,f,sz*f);
        c.copy(green).lerp(stone,smooth(0.13,0.51,1-f));
        if(land.cfg.habitat==='alpine') c.lerp(snow,smooth(0.39,0.62,y/land.cfg.relief));
        color.setXYZ(n,c.r,c.g,c.b);
      }
    }
    pos.needsUpdate=normal.needsUpdate=color.needsUpdate=canopy.needsUpdate=true;
  }
  return {mesh,update,dispose(){mesh.removeFromParent();mesh.dispose();geometry.dispose();}};
}
