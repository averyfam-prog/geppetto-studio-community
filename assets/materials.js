import * as T from 'three/webgpu';
import {random} from '../simulation.js';

const groups={
  wood:'oak timber painted-wood bark',
  stone:'masonry sandstone brick cobbles terracotta shingles',
  cloth:'canvas sailcloth fabric thatch',
  metal:'iron brass copper rust',
  earth:'plaster sand mud gravel grass rock moss leaves needles lichen'
};
export const surfaces=Object.fromEntries(Object.entries(groups).flatMap(([group,names])=>names.split(' ').map(name=>[name,group])));
const palette=[0xaa7450,0x694737,0x507b83,0x664537,0x998d84,0xd69e71,0xa8543c,0x877e79,0xb95b3d,0x77574a,
  0xe1d4ba,0xebe1c6,0x96775a,0xc2934e,0x747579,0xb48b48,0xbd7250,0x954822,
  0xe4ccaa,0xe5c793,0x645041,0x978878,0x789348,0x736e6b,0x657642,0x446330,0x3a6249,0xb3b287];
const clamp=x=>Math.min(1,Math.max(0,x));
const frac=x=>x-Math.floor(x);
const tau=2*Math.PI;
export function tiles(name,{seed=42,age=.45,moisture=.1,salt=0,damage=.15,size=256}={}){
  if(!Object.hasOwn(surfaces,name)||![64,128,256,512].includes(size)||!Number.isInteger(seed)||
     ![age,moisture,salt,damage].every(n=>Number.isFinite(n)&&n>=0&&n<=1))throw Error('Invalid procedural material settings');
  const family=surfaces[name],rng=random(seed),height=new Float32Array(size*size);
  const albedo=new Uint8Array(size*size*4),normal=albedo.slice(),rough=albedo.slice();
  const noise=Float32Array.from({length:256},()=>rng()-.5);
  const sample=(x,y)=>noise[(x&15)+16*(y&15)];
  const mix=(a,b,k)=>a+(b-a)*k;
  function stone(u,v){
    const x=u*16,y=v*16,i=Math.floor(x),j=Math.floor(y);
    return mix(mix(sample(i,j),sample(i+1,j),frac(x)),mix(sample(i,j+1),sample(i+1,j+1),frac(x)),frac(y));
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x,u=x/size,v=y/size;
    const grain=rng()-.5,patch=stone(u,v),warp=stone(u*2,v*2);
    let relief=patch*.3+grain*.1;
    if(family==='wood'){
      const row=v*8+.04*patch;
      const seams=frac(row)<.045||frac(u+sample(0,Math.floor(row)))<.008;
      relief=seams?-.65:.15*Math.sin(tau*(v*53+patch*.54+.6*Math.sin(tau*u)))+
        .28*sample(3,Math.floor(row))+.08*grain;
      if(name==='bark')relief+=.25*Math.sin(tau*(v*22+warp));
    }else if(family==='stone'){
      const row=(name==='cobbles'?6:8)*v+.07*warp,col=4*u+Math.floor(row)*.5+.08*patch;
      const edge=Math.min(1,Math.min(frac(row),1-frac(row))*13,Math.min(frac(col),1-frac(col))*25);
      relief=.42*(edge-1)+grain*.13+.23*patch+.32*sample(Math.floor(col)%4,Math.floor(row));
      if(name==='terracotta'||name==='shingles')relief+=.22*frac(row);
    }else if(family==='cloth'){
      relief=.09*(Math.sin(tau*u*48)+Math.sin(tau*v*48))+.035*grain;
      if(name==='thatch')relief+=warp*.36;
    }else if(family==='metal')relief=grain*.06+patch*(name==='rust'?.4:.09);
    else relief+=warp*.27+grain*(name==='gravel'?.38:.08);
    // Repeat counts stay integral to preserve tile boundaries.
    switch(name){
      case 'timber':relief+=.1*Math.sin(tau*(v*21+warp));break;
      case 'painted-wood':relief*=.4+age*Math.max(0,patch);break;
      case 'sandstone':relief+=.08*Math.sin(tau*(v*9+patch));break;
      case 'brick':relief+=.08*warp+.08*grain;break;
      case 'terracotta':relief+=.16*Math.cos(tau*u*8);break;
      case 'sailcloth':relief+=frac(u*4)<.025?.12:.02*patch;break;
      case 'fabric':relief+=.07*Math.cos(tau*(u+v)*24);break;
      case 'brass':relief*=.45;break;
      case 'copper':relief+=Math.max(0,warp)*age*.24;break;
      case 'plaster':relief*=.38;break;
      case 'sand':relief+=.065*Math.sin(tau*(v*12+patch));break;
      case 'mud':relief*=.55+Math.abs(patch);break;
      case 'grass':relief+=.13*Math.sin(tau*(u*26+warp));break;
      case 'moss':relief+=.23*Math.abs(warp);break;
      case 'leaves':relief+=.09*Math.cos(tau*(u*6+Math.abs(v-.5)*12));break;
      case 'needles':relief+=.12*Math.sin(tau*(u*19+v*13));break;
      case 'lichen':relief+=patch>.1?.15:0;break;
    }
    const crack=Math.abs(warp+.2*patch)<damage*.05&&patch<-.07;
    const h=height[i]=relief-(crack?.34:0);
    const tone=.86+h*.55+age*(patch*.25-.06)-moisture*.14;
    const crust=salt*clamp((patch-.08)*4);
    albedo.set([tone+crust*.18,tone+crust*.21,tone+crust*.24,1].map(c=>255*clamp(c)),i*4);
    const r=255*clamp((family==='metal'?.34:.77)+age*.15-moisture*.45-h*.11);
    rough.set([r,r,r,255],i*4);
  }
  const h=(x,y)=>height[((y+size)%size)*size+(x+size)%size];
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const a=h(x-1,y)-h(x+1,y),b=h(x,y-1)-h(x,y+1),k=127/Math.hypot(a,b,1);
    normal.set([128+k*a,128+k*b,128+k,255],4*(x+y*size));
  }
  return {size,albedo,normal,rough};
}

// A library belongs to a scene. Dispose its maps only after retiring every consumer.
export function materialLibrary(options={}){
  const cache=new Map();
  function get(name,overrides={}){
    const settings={...options,...overrides};
    const key=JSON.stringify([name,settings]);
    if(cache.has(key))return cache.get(key);
    const {albedo,normal,rough,size}=tiles(name,settings);
    function texture(data){
      const map=new T.DataTexture(data,size,size);
      map.wrapS=map.wrapT=T.RepeatWrapping;
      map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
      map.needsUpdate=true;return map;
    }
    const map=texture(albedo);map.colorSpace=T.SRGBColorSpace;
    const light=settings.light;
    const material=new T.MeshStandardMaterial({map,side:T.DoubleSide,
      color:settings.vertexColors?0xffffff:palette[Object.keys(surfaces).indexOf(name)],
      vertexColors:!!settings.vertexColors,metalness:surfaces[name]==='metal'?.7:0,
      normalMap:light?null:texture(normal),roughnessMap:light?null:texture(rough)});
    cache.set(key,material);return material;
  }
  return {get,get count(){return cache.size},dispose(){
    for(const m of cache.values()){m.map.dispose();m.normalMap?.dispose();m.roughnessMap?.dispose();m.dispose()}
    cache.clear();
  }};
}

// Dominant local face projection works on merged meshes and hull triangles without source UVs.
export function projectUV(g,scale=2){
  const {position:p,normal:n}=g.attributes,uv=new Float32Array(2*p.count);
  for(let i=0;i<p.count;i++){
    const x=Math.abs(n.getX(i)),y=Math.abs(n.getY(i)),z=Math.abs(n.getZ(i));
    uv[2*i]=(x>z?p.getZ(i):p.getX(i))/scale;
    uv[2*i+1]=(y>Math.max(x,z)?(x>z?p.getX(i):p.getZ(i)):p.getY(i))/scale;
  }
  g.setAttribute('uv',new T.BufferAttribute(uv,2));return g;
}
