import {DataTexture,RepeatWrapping,LinearFilter,LinearMipmapLinearFilter,
  MeshStandardNodeMaterial,Vector2} from 'three/webgpu';
import {attribute,varying,texture as sample,uv,normalMap,vec2,vec3,positionLocal,mix,smoothstep} from 'three/tsl';
import {random} from '../../simulation.js';

const profiles={
  wood:[.45,.22],stone:[.6,.48],plaster:[.22,.19],roof:[.42,.31],
  metal:[.15,.14],soil:[.42,.36],grass:[.36,.27],snow:[.12,.14],cloth:[.38,.34],paving:[.52,.67]
};
const size=128;

// Periodic value noise. Frequencies are integer tile counts, so both
// heights and their derivatives wrap at the boundary.
function field(rng,count){
  const cells=Float32Array.from({length:count*count},()=>rng()-.5);
  return (x,y)=>{
    const u=x*count/size,v=y*count/size,i=Math.floor(u),j=Math.floor(v);
    const a=u-i,b=v-j,t=a*a*(3-2*a),w=b*b*(3-2*b);
    const row=k=>cells[k*count+i]*(1-t)+cells[k*count+(i+1)%count]*t;
    return row(j)*(1-w)+row((j+1)%count)*w;
  };
}
const byte=x=>Math.round(255*Math.max(0,Math.min(1,x)));
function texture(data){
  const map=new DataTexture(data,size,size);
  map.wrapS=map.wrapT=RepeatWrapping;
  map.magFilter=LinearFilter;
  map.minFilter=LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

// All channels derive from a single tiling height field. Reuse once per
// family across the entire village, including every instanced house.
export function materialBank(weather='clear'){
  const cache=new Map();
  return function material(kind){
    if(cache.has(kind))return cache.get(kind);
    if(!Object.hasOwn(profiles,kind))throw Error('Unknown surface family');
    const [contrast,relief]=profiles[kind];
    const n=size*size,rng=random(7301+Object.keys(profiles).indexOf(kind));
    const heights=new Float32Array(n),albedo=new Uint8Array(n*4),normal=new Uint8Array(n*4);
    const broad=field(rng,4),medium=field(rng,13),fine=field(rng,38);
    const surface=new Uint8Array(n*4);
    const at=(x,y)=>heights[((y+size)%size)*size+(x+size)%size];
    for(let i=0;i<n;i++){
      const x=i%size,y=Math.floor(i/size),u=x/size*Math.PI*2,v=y/size*Math.PI*2;
      const a=broad(x,y),b=medium(x,y),c=fine(x,y),grit=rng()-.5;
      const vein=.52*a+.29*b+.14*c+.05*grit;
      const grain=Math.sin(21*v+6*a+1.2*b+Math.sin(3*u+v));
      const pattern=kind==='wood'?.23*grain+.22*Math.sin(42*v+9*a)+vein:
        kind==='cloth'?.26*Math.sin(32*u)*Math.cos(32*v)+.38*vein:
        kind==='metal'?.08*Math.sin(49*v)+.38*vein:
        kind==='roof'?.18*Math.sin(6*u+2*b)+vein:vein+.16*c;
      const t=.5+pattern+.09*grit;
      heights[i]=t;
      const wear=.5+.48*b-.29*c+.19*a;
      surface.set([byte(.93+.16*vein),byte(.84+.26*wear-.24*t),byte(t),255],4*i);
      const light=1-contrast*(.45-.68*pattern-.43*a-.16*grit);
      albedo.set([byte(light+.045*b),byte(light),byte(light-.055*b)],4*i);
    }
    for(let i=0;i<n;i++){
      const x=i%size,y=Math.floor(i/size);
      const dx=at(x-1,y)-at(x+1,y),dy=at(x,y-1)-at(x,y+1);
      const inv=.5/Math.hypot(dx,dy,1);
      normal.set([byte(.5+dx*inv),byte(.5+dy*inv),byte(.5+inv),255],4*i);
    }
    const map=texture(albedo),packed=texture(surface);
    const mat=new MeshStandardNodeMaterial({map,roughnessMap:packed,normalMap:texture(normal),
      normalScale:new Vector2(relief,relief),roughness:kind==='metal'?.42:.96,
      metalness:kind==='metal'?.54:0});
    if(!['grass','snow'].includes(kind)){
      // Offset per instance without splitting batches or touching the layout RNG.
      const shift=attribute('surfaceShift','vec2');
      const coord=varying(uv().add(shift));
      mat.colorNode=sample(map,coord).rgb;
      if(kind==='paving'){
        // positionLocal already includes the instance scale. Limit relief to 4.5 mm.
        const height=sample(packed,uv().add(shift)).level(0).b.sub(.5);
        mat.positionNode=positionLocal.add(vec3(0,height.mul(.009),0));
        mat.colorNode=mat.colorNode.mul(positionLocal.y.smoothstep(.012,.029).mul(.39).add(.61));
      }
      const rough=sample(packed,coord);
      mat.roughnessNode=rough.g.mul(mat.roughness);
      // Local coordinates keep wear aligned as complete houses rotate.
      const p=positionLocal;
      if(kind==='plaster'||kind==='wood'){
        const stain=sample(packed,p.xz.add(p.y.mul(.17)).mul(.52)).b;
        const damp=smoothstep(.08,.72,p.y.add(stain.sub(.5).mul(.54))).oneMinus();
        const streaks=smoothstep(.58,.86,stain).mul(.18);
        mat.colorNode=mat.colorNode.mul(mix(vec3(1),vec3(.49,.56,.37),damp.add(streaks).min(1)));
      }
      if(kind==='paving'||kind==='cloth'){
        const track=smoothstep(.24,kind==='cloth'?1.08:2.85,p.x.abs().add(rough.b.mul(.5))).oneMinus();
        mat.roughnessNode=mat.roughnessNode.mul(track.mul(-.32).add(1));
        mat.colorNode=mat.colorNode.mul(track.mul(.16).add(1));
      }
      if(kind==='roof'&&weather==='snow'){
        const cover=smoothstep(.19,.52,rough.b.add(p.y.mul(.02)));
        mat.colorNode=mat.colorNode.mul(cover.mul(-.64).add(1));
        mat.emissiveNode=vec3(.43,.47,.54).mul(cover);
      }
      if(weather==='rain'&&['roof','paving','soil'].includes(kind)){
        const wet=smoothstep(.24,.68,sample(packed,p.xz.mul(.29)).b.add(rough.b.mul(.13)));
        mat.roughnessNode=mat.roughnessNode.mul(wet.mul(-.6).add(.79));
        mat.colorNode=mat.colorNode.mul(wet.mul(-.3).add(.84));
        if(kind==='paving')mat.userData.wetStreet=true;
      }
      mat.normalNode=normalMap(sample(mat.normalMap,coord),vec2(relief));
    }
    mat.name=kind;
    mat.addEventListener('dispose',()=>{map.dispose();packed.dispose();mat.normalMap.dispose();});
    cache.set(kind,mat);
    return mat;
  };
}
