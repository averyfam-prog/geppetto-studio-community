// Metres, Y up. Downstream distance is measured on -Z, so sampling does
// not require walking a spline from the origin. All randomness is spatial.
export const presets={
  'swiss-alps': {tile:112,relief:219,width:21,bend:76,wavelength:320,lake:91,trees:43,water:'alpine-lake',eye:70,habitat:'alpine'},
  'old-forest': {tile:32,relief:29,width:4.4,bend:15,wavelength:100,lake:9,trees:65,water:'forest-pond',eye:1.7,habitat:'woodland'},
  'river-country': {tile:56,relief:46,width:14,bend:42,wavelength:176,lake:16,trees:35,water:'mountain-stream',eye:4,habitat:'valley'}
};
export function hash(seed,x,z,salt=0){
  let h=seed ^ Math.imul(x,0x632be5ab) ^ Math.imul(z,0x85157af5) ^ Math.imul(salt,0x9e3779b1);
  h=Math.imul(h^(h>>>16),0x7feb352d);
  h=Math.imul(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>0)/4294967296;
}
export const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));
const cubic=t=>t*t*(3-2*t);
export const smooth=(a,b,x)=>cubic(clamp((x-a)/(b-a)));
export function noise(seed,x,z,layer){
  const i=Math.floor(x),k=Math.floor(z),s=cubic(x-i),t=cubic(z-k);
  return (1-t)*((1-s)*hash(seed,i,k,layer)+s*hash(seed,i+1,k,layer))+
    t*((1-s)*hash(seed,i,k+1,layer)+s*hash(seed,i+1,k+1,layer));
}
export function makeLand(id,seed,options={}){
  if(!Object.hasOwn(presets,id)) throw Error('Choose '+Object.keys(presets).join(', '));
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff) throw Error('World requires an unsigned 32-bit seed');
  const cfg=presets[id],{tile,relief,bend,wavelength,lake}=cfg;
  const alpine=cfg.habitat==='alpine',forest=cfg.habitat==='woodland';
  const amplitude=hash(seed,1,2)*6.28;
  const density=options.density??1;
  const clearings=options.clearings===undefined?[]:structuredClone(options.clearings);
  if(!Array.isArray(clearings)||clearings.length>64||clearings.some(p=>
    !Array.isArray(p)||p.length!==3||!p.every(Number.isFinite)||p[2]<=0))
    throw Error('clearings is up to 64 [x,z,radius] circles');
  const rand=(x,z,salt)=>hash(seed,x,z,salt);
  const spacing=tile/20;
  function axis(s){
    const u=s/wavelength;
    return bend*(0.68*Math.sin(2.6*u)+0.24*Math.sin(4.7*u)+
      smooth(0.22,1.7,Math.abs(u))*(0.46*Math.sin(1.71*u+amplitude)+0.25*Math.sin(3.13*u+amplitude)));
  }
  function radius(s){
    const u=s/wavelength;
    const swell=0.5+0.5*Math.cos(2.46*(u-0.32));
    return cfg.width*(1+0.27*Math.sin(u*5.53)+0.18*noise(seed,u*5,0,13))+
      lake*swell**4*(0.61+0.39*noise(seed,u,0,17));
  }
  function riverAt(s,offset=0){
    const a=axis(s),width=radius(s),dx=(axis(s+0.1)-axis(s-0.1))*5;
    const len=Math.hypot(dx,1);
    return {x:a+offset,z:-s,y:0,dx:dx/len,dz:-1/len,halfWidth:width,s};
  }
  // Measure each feeder in the main channel's bank coordinates. A change
  // in meander or width cannot disconnect its mouth from the river.
  const tributaries=options.tributaries??true;
  const cycle=4.4,join=2.24;
  function feeder(i,t){
    const phase=hash(seed,i,0,63)*6.28;
    return i*cycle+join-0.32*t+0.19*Math.sin(t*2.6+phase)*smooth(0,1,t);
  }
  function reach(i){return 2.4+1.4*hash(seed,i,0,65);}
  function feederWidth(i,t,end){
    const lake=smooth(end-0.74,end,t);
    return (forest?0.117:0.151)+lake*(0.19+0.21*hash(seed,i,0,67));
  }
  function tributaryAt(index,fraction=0){
    if(!tributaries) return null;
    if(!Number.isInteger(index)||!Number.isFinite(fraction)||fraction<0||fraction>1)
      throw Error('tributaryAt expects integer index and fraction 0..1');
    const end=reach(index),t=end*fraction,s=feeder(index,t)*tile;
    return {x:axis(s)-radius(s)-t*tile,y:0,z:-s,s,index,fraction,
      halfWidth:feederWidth(index,t,end)*tile};
  }
  function distance(x,z,a,w){
    const d=Math.abs(x-a)-w;
    if(!tributaries||x>a||d<=-0.1*tile||d>5.7*tile) return d;
    const u=-z/tile,t=d/tile;
    const i=Math.round((u-join+0.59)/cycle);
    const end=reach(i);
    const lateral=Math.abs(u-feeder(i,Math.min(end,t)));
    const delta=Math.hypot(lateral,Math.max(0,t-end))-feederWidth(i,t,end);
    // Fade to the parent valley before either neighboring watershed starts.
    const fade=smooth(1.5,2.17,Math.abs(u-i*cycle-join+0.59));
    const blend=(1-fade)*(1-smooth(0.48,1.43,delta))*smooth(-0.1,0,t);
    return Math.min(d,d+(delta*tile-d)*blend);
  }
  const bankDistance=(x,z)=>distance(x,z,axis(-z),radius(-z));
  const pathX=s=>axis(s)+radius(s)+tile*(0.27+0.085*Math.sin(s/tile*1.45));
  function height(x,z){
    const a=axis(-z),w=radius(-z),d=distance(x,z,a,w)/tile;
    if(d<=0) return Math.max(-w*0.45,d*tile*0.43);
    const u=x/tile,v=z/tile;
    const slope=smooth(0,alpine?2.3:2.7,d);
    const ridge=1-Math.abs(2*noise(seed,u*0.8,v*0.8,5)-1);
    const high=0.34+0.57*ridge*ridge+0.41*noise(seed,u*1.19,v*1.19,6)
      +0.16*(noise(seed,u*3.1,v*3.1,7)-0.5)+0.065*(noise(seed,u*7,v*7,8)-0.5);
    const roll=noise(seed,u*1.4,v*1.4,9);
    const shelf=tile*(0.037+0.044*roll)*(1-Math.exp(-d*8));
    const detail=tile*0.022*noise(seed,u*5,v*5,10)*smooth(0,0.6,d);
    let h=shelf+relief*slope*high+detail;
    if(forest){
      const track=Math.abs(x-pathX(-z));
      const level=tile*(0.068+0.022*Math.sin(z*0.08));
      h+=(level-h)*(1-smooth(1.8,6,track));
    }
    return h;
  }
  // Match the renderer's triangle diagonal, including at negative tile edges.
  function groundAt(x,z){
    const u=x/spacing,v=z/spacing,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
    const x0=i*spacing,z0=j*spacing,x1=(i+1)*spacing,z1=(j+1)*spacing;
    const right=height(x1,z0),far=height(x0,z1);
    return a+b<=1?height(x0,z0)*(1-a-b)+right*a+far*b:
      height(x1,z1)*(a+b-1)+right*(1-b)+far*(1-a);
  }
  function routeAt(s,offset=0){
    if(!forest) return riverAt(s,offset);
    const x=pathX(s)+offset,z=-s,dx=(pathX(s+0.1)-pathX(s-0.1))*5;
    const len=Math.hypot(dx,1);
    return {x,y:groundAt(x,z),z,dx:dx/len,dz:-1/len,s};
  }
  function nearestRoute(x,z){
    if(!Number.isFinite(x)||!Number.isFinite(z)||Math.max(Math.abs(x),Math.abs(z))>1e12)
      throw Error('nearestRoute expects local x and z');
    const center=forest?pathX:axis;
    // Any point closer than the sample at -z is inside this interval.
    // Limit distant queries to a local search of one tile on either side.
    const reach=Math.min(tile,Math.abs(center(-z)-x));
    const steps=Math.ceil(reach/(tile*0.0625));
    const delta=steps?reach/steps:0;
    let s=-z,best=Infinity;
    function consider(t){
      const d=(center(t)-x)**2+(t+z)**2;
      if(d<best){best=d;s=t;}
    }
    for(let j=-steps;j<=steps;j++) consider(-z+j*delta);
    if(delta) for(let h=delta/2;h>0.00005;h/=2){
      const t=s;
      consider(Math.max(-z-reach,t-h));
      consider(Math.min(-z+reach,t+h));
    }
    const p=routeAt(s);
    const offset=(x-p.x)*(-p.dz)+(z-p.z)*p.dx;
    return {...p,offset,distance:Math.sqrt(best)};
  }
  // Integrate ds/distance along the local tangent. A negative length goes
  // upstream. The returned tangent always points downstream.
  function advance(s,metres){
    if(!Number.isFinite(s)||Math.abs(s)>1e12||!Number.isFinite(metres)||Math.abs(metres)>64*tile)
      throw Error('advance expects a progress value and up to 64 tiles of travel');
    const n=Math.ceil(Math.abs(metres)*48/tile);
    const h=metres/(n||1);
    const center=forest?pathX:axis;
    const speed=t=>1/Math.hypot(1,(center(t+0.1)-center(t-0.1))*5);
    for(let i=0;i<n;i++) s+=h*speed(s+h*speed(s)*0.5);
    return routeAt(s);
  }
  function landmark(index){
    if(!Number.isInteger(index)) throw Error('landmark requires an integer');
    const s=(index+0.85)*tile*(forest?1.5:2.2);
    const side=forest?1:index%2===0?1:-1;
    const x=forest?pathX(s)+(index%2===0?4:-4):axis(s)+side*(radius(s)+0.23*tile);
    return {index,s,x,y:groundAt(x,-s),z:-s,kind:forest?'standing-stone':index%3===0?'watchtower':'hamlet',side};
  }
  function landing(index){
    const p=landmark(index),q=riverAt(p.s);
    const side=p.side;
    const bankX=q.x+side*q.halfWidth;
    const edge=bankX-side*Math.min(tile*0.108,q.halfWidth*0.43);
    const x=edge-side*Math.min(3.4,q.halfWidth*0.24);
    return {index,x,z:p.z,s:p.s,y:0,side,bankX,edge,deckY:tile*0.019};
  }
  // Share each building footprint between planting, navigation and rendering.
  // On a tight bend the end houses can be far from the central marker.
  const footprints=new Map();
  function structures(index){
    if(footprints.has(index)) return footprints.get(index);
    const site=landmark(index),u=tile/56;
    const list=[];
    if(site.kind==='hamlet'){
      for(let i=0;i<5;i++){
        const s=site.s+(i-2)*5.7*u,p=riverAt(s);
        const x=p.x+site.side*(p.halfWidth+u*(6.6+5.5*(i%2)+rand(index,i,160)));
        list.push({kind:'cottage',x,z:-s,y:groundAt(x,-s),rx:2.25*u,rz:1.83*u});
      }
    }else{
      const r=forest?0.95:2.55*u;
      list.push({kind:site.kind,x:site.x,y:site.y,z:site.z,rx:r,rz:r});
    }
    if(!forest&&!alpine){
      const {edge,bankX,z,deckY,side}=landing(index),end=bankX+1.65*side;
      list.push({kind:'pier',x:(edge+end)/2,y:deckY,z,rx:Math.abs(edge-end)/2,rz:1.4});
    }
    if(footprints.size>=32) footprints.delete(footprints.keys().next().value);
    footprints.set(index,Object.freeze(list.map(item=>Object.freeze(item))));
    return footprints.get(index);
  }
  function reserved(x,z,extra=0){
    for(const [a,b,r] of clearings) if((x-a)**2+(z-b)**2<(r+extra)**2) return true;
    if(options.landmarks===false) return false;
    const step=tile*(forest?1.5:2.2);
    const i=Math.round(-z/step-0.85),s=(i+0.85)*step;
    if(Math.abs(z+s)>tile*0.33+extra) return false;
    if(forest) return (x-structures(i)[0].x)**2+(z+s)**2<(3.2+extra)**2;
    const margin=extra+tile*0.044;
    const site=landmark(i);
    if(Math.abs(z+s)<tile*0.27+extra&&Math.abs(x-site.x)<tile*0.19+extra) return true;
    return structures(i).some(p=>Math.abs(z-p.z)<p.rz+margin&&Math.abs(x-p.x)<p.rx+margin);
  }
  // Cross every edge of the triangular height grid. On each open interval
  // the terrain and a straight segment are both linear, so endpoints suffice.
  function profile(a,b){
    if(![a?.x,a?.z,a?.y??0,b?.x,b?.z,b?.y??0].every(Number.isFinite))
      throw Error('profile expects two points with x, z, and optional y');
    const dx=b.x-a.x,dz=b.z-a.z,y=a.y??0,dy=(b.y??0)-y;
    if(Math.max(Math.abs(a.x),Math.abs(a.z))>1e12||Math.hypot(dx,dz)>tile*1024) throw Error('profile span exceeds 1024 tiles or position outside range');
    let max=-Infinity,minClearance=Infinity,at=0,peak=0;
    function check(t){
      const h=Math.max(0,groundAt(a.x+dx*t,a.z+dz*t));
      if(h>max){max=h;peak=t;}
      const gap=y+dy*t-h;
      if(gap<minClearance){minClearance=gap;at=t;}
    }
    function cross(start,end){
      if(start===end) return;
      const last=Math.ceil(Math.max(start,end)/spacing);
      for(let k=Math.floor(Math.min(start,end)/spacing)+1;k<last;k++)
        check((k*spacing-start)/(end-start));
    }
    check(0);check(1);
    cross(a.x,b.x);cross(a.z,b.z);cross(a.x+a.z,b.x+b.z);
    return {max,minClearance,at,peak};
  }
  function sample(x,z){
    const h=groundAt(x,z),distance=bankDistance(x,z);
    const slope=Math.hypot(height(x+spacing,z)-height(x-spacing,z),height(x,z+spacing)-height(x,z-spacing))/(2*spacing);
    const trail=forest?Math.abs(x-pathX(-z)):Infinity;
    const biome=h<0?'water':distance<spacing?'shore':h>relief*0.58&&alpine?'snow':
      slope>0.96?'rock':trail<1.4?'trail':cover(x,z)>0.42?'forest':'meadow';
    return {height:h,bankDistance:distance,slope,trail,biome};
  }
  function cover(x,z){
    return noise(seed,x/tile*1.5,z/tile*1.5,32)*0.76+noise(seed,x/tile*3,z/tile*3,35)*0.24;
  }
  function trees(cx,cz){
    const cells=Math.ceil(Math.sqrt(cfg.trees*2*density)),list=[];
    for(let i=0;i<cells;i++) for(let k=0;k<cells;k++){
      const a=cx*cells+i,b=cz*cells+k;
      const x=(a+0.18+0.64*rand(a,b,36))*tile/cells,z=(b+0.18+0.64*rand(a,b,37))*tile/cells;
      const chance=smooth(0.21,0.69,cover(x,z));
      if(rand(a,b,38)>chance||bankDistance(x,z)<spacing*1.25||forest&&Math.abs(x-pathX(-z))<2.8) continue;
      if(reserved(x,z,forest?0.55:0.04*tile)) continue;
      const h=groundAt(x,z);
      if(h<0.3||h>relief*0.55&&alpine) continue;
      if(Math.abs(height(x+spacing,z)-h)>spacing*0.81||Math.abs(height(x,z+spacing)-h)>spacing*0.81) continue;
      const r=rand(a,b,39);
      list.push({x,z,y:h,size:(forest?10:alpine?14:10)*(0.52+0.8*r),variant:rand(a,b,40)});
    }
    return list;
  }
  // Local gameplay queries are independent of camera position or LOD. Cache
  // only recent requests so a long walk does not retain the entire forest.
  const nearby=new Map();
  function treesNear(x,z,radius){
    if(![x,z,radius].every(Number.isFinite)||Math.max(Math.abs(x),Math.abs(z))>1e12||radius<0||radius>2*tile)
      throw Error('treesNear expects x,z and a radius up to two tiles');
    const result=[];
    for(let i=Math.floor((x-radius)/tile);i<=Math.floor((x+radius)/tile);i++){
      for(let k=Math.floor((z-radius)/tile);k<=Math.floor((z+radius)/tile);k++){
        const key=i+','+k;
        if(!nearby.has(key)){
          if(nearby.size>=32) nearby.delete(nearby.keys().next().value);
          nearby.set(key,trees(i,k));
        }
        for(const t of nearby.get(key)){
          const d2=(t.x-x)**2+(t.z-z)**2;
          if(d2<=radius*radius) result.push({...t,distance:Math.sqrt(d2),
            trunkRadius:0.041*t.size*(0.95+0.22*Math.sin(t.variant*28))});
        }
      }
    }
    return result.sort((a,b)=>a.distance-b.distance);
  }
  // Sweep a circle in the horizontal plane. Return the earliest obstacle,
  // allowing a player placed inside a trunk to move out of it.
  function sweepTrees(a,b,radius=0.35){
    const dx=b.x-a.x,dz=b.z-a.z,len2=dx*dx+dz*dz;
    if(![a.x,a.z,b.x,b.z,radius].every(Number.isFinite)||radius<0||radius>tile*0.25||len2>4*tile*tile)
      throw Error('sweepTrees expects two x,z points up to two tiles apart and radius up to 1/4 tile');
    if(!len2) return null;
    let first=null;
    for(const tree of treesNear((a.x+b.x)/2,(a.z+b.z)/2,Math.sqrt(len2)/2+radius+1)){
      const x=a.x-tree.x,z=a.z-tree.z;
      const dot=x*dx+z*dz;
      if(dot>=0) continue;
      const c=x*x+z*z-(radius+tree.trunkRadius)**2;
      const disc=dot*dot-len2*c;
      if(disc<0) continue;
      const t=Math.max(0,(-dot-Math.sqrt(disc))/len2);
      if(t>1||first&&t>=first.t) continue;
      const nx=x+dx*t,nz=z+dz*t,d=Math.hypot(nx,nz);
      first={t,x:a.x+dx*t,z:a.z+dz*t,nx:nx/d,nz:nz/d,tree};
    }
    return first;
  }
  return {id,seed,cfg,tile,spacing,height,groundAt,riverAt,routeAt,nearestRoute,advance,landmark,landing,structures,trees,treesNear,sweepTrees,cover,sample,bankDistance,pathX,reserved,profile,tributaryAt};
}
