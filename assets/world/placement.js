import {hash} from './land.js';

const biomes=['forest','water','meadow','trail','rock','shore','snow'];
const allowed=['salt','attempts','spacing','biomes','maxSlope','minHeight','maxHeight','trunkGap','includeSites'];

// A layer has a stable candidate population for each tile. Thin it against
// the same candidates on both sides of a seam. Filter AFTER thinning so
// stricter rules cannot shift surviving pickups or invalidate saved IDs.
export function scatterTile(land,cx,cz,options={}){
  if(!Number.isInteger(cx)||!Number.isInteger(cz)||Math.max(Math.abs(cx),Math.abs(cz))>1e8)
    throw Error('Expected signed tile indices');
  if(!options||typeof options!=='object'||Array.isArray(options)||
      Object.keys(options).some(k=>!allowed.includes(k))) throw Error('Unknown placement rule');
  const {salt=0,attempts=16,spacing=0,biomes:types,maxSlope=1e9,
    minHeight=-1e9,maxHeight=1e9,trunkGap=0,includeSites=false}=options;
  const {tile,seed}=land;
  if(!Number.isInteger(salt)||salt<0||salt>0xffff||
      !Number.isInteger(attempts)||attempts<1||attempts>128||
      ![spacing,minHeight,maxHeight,maxSlope,trunkGap].every(Number.isFinite)||
      spacing<0||spacing>tile||maxSlope<0||minHeight>maxHeight||trunkGap<0||trunkGap>tile||
      typeof includeSites!=='boolean'||types!==undefined&&(!Array.isArray(types)||types.some(t=>!biomes.includes(t))))
    throw Error('Invalid placement rule');
  const layer=hash(seed,salt,0,257)*4294967296;
  const accepted=[],near=[];
  function generate(i,j){
    for(let k=0;k<attempts;k++){
      const x=(i+hash(layer,i,j,4*k))*tile,z=(j+hash(layer,i,j,4*k+1))*tile;
      if(x<cx*tile-spacing||x>(cx+1)*tile+spacing||z<cz*tile-spacing||z>(cz+1)*tile+spacing) continue;
      near.push({x,z,rank:hash(layer,i,j,4*k+2),id:[salt,i,j,k].join('/'),local:cx===i&&cz===j});
    }
  }
  generate(cx,cz);
  if(spacing) for(let i=cx-1;i<=cx+1;i++) for(let j=cz-1;j<=cz+1;j++){
    if(i!==cx||j!==cz) generate(i,j);
  }
  for(const p of near){
    if(!p.local) continue;
    const {x,z,id}=p;
    if(!includeSites&&land.reserved(x,z)) continue;
    if(spacing&&near.some(q=>(q.rank<p.rank||q.rank===p.rank&&q.id<id)&&
        (x-q.x)**2+(z-q.z)**2<spacing*spacing)) continue;
    const {height:y,slope,biome}=land.sample(x,z);
    if(y<minHeight||y>maxHeight||slope>maxSlope||types&&!types.includes(biome)) continue;
    if(trunkGap&&land.treesNear(x,z,trunkGap+1).some(t=>t.distance<trunkGap+t.trunkRadius)) continue;
    accepted.push({id,x,y,z,slope,biome});
  }
  return accepted;
}

// Integrate only cells in a game's chosen radius. The caller owns all
// application objects and returns a cleanup callback for each entered cell.
export function watchTiles(tile,radius,enter){
  let previousX,previousZ;
  const active=new Map();
  function leave(key,cell){
    active.delete(key);
    cell.cleanup?.();
  }
  function update(x,z){
    const i=Math.floor(x/tile),j=Math.floor(z/tile);
    if(previousX===i&&previousZ===j) return;
    for(const [key,cell] of active){
      if(Math.max(Math.abs(i-cell.cx),Math.abs(j-cell.cz))>radius) leave(key,cell);
    }
    for(let cx=i-radius;cx<=i+radius;cx++) for(let cz=j-radius;cz<=j+radius;cz++){
      const key=cx+','+cz;
      if(active.has(key)) continue;
      const cleanup=enter(cx,cz);
      if(cleanup!==undefined&&typeof cleanup!=='function')
        throw Error('Tile callback should return a cleanup function or nothing');
      active.set(key,{cx,cz,cleanup});
    }
    previousX=i;previousZ=j;
  }
  function stop(){
    for(const [key,cell] of active) leave(key,cell);
  }
  return {update,stop};
}
