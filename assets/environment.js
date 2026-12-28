import {PlaneGeometry,Mesh,MeshStandardMaterial} from 'three/webgpu';

export function range(name,value,min,max,integer=false){
  if(!Number.isFinite(value)||value<min||value>max||(integer&&!Number.isInteger(value)))
    throw RangeError(name+' must be '+(integer?'an integer ':'')+'in '+min+'..'+max);
  return value;
}
export function point(x,z){
  if(!Number.isFinite(x)||!Number.isFinite(z))throw TypeError('Expected finite x,z');
}
const defaults={
  road:{},ice:{grip:.13,traction:.25,drag:.16},
  sand:{grip:.68,traction:.64,drag:2.8},snow:{grip:.5,traction:.65,drag:1.6}
};
export function surfaces({materials={},select=()=> 'road'}={}){
  if(typeof select!=='function')throw TypeError('Expected material selector');
  const table=new Map();
  for(const id of new Set([...Object.keys(defaults),...Object.keys(materials)])){
    const m={grip:1,traction:1,drag:1,...defaults[id],...Object.getOwnPropertyDescriptor(materials,id)?.value};
    for(const key of ['grip','traction','drag'])range(id+'.'+key,m[key],0,4);
    table.set(id,Object.freeze({...m,id}));
  }
  return (x,z)=>{
    point(x,z);
    const id=select(x,z);
    if(!table.has(id))throw Error('Unknown surface '+id);
    return table.get(id);
  };
}

// One CPU height field per patch. Rendering never writes simulation state.
export function relief({x=0,z=0,size=32,cells=128,height=()=>0,limit=1,color=0xe1edff}={}){
  point(x,z);
  range('size',size,.01,100000);
  range('cells',cells,2,512,true);
  range('limit',limit,0,100);
  const stride=cells+1,unit=size/cells,left=x-size/2,top=z-size/2;
  const base=new Float32Array(stride**2),depth=new Float32Array(base.length);
  for(let j=0,k=0;j<=cells;j++)for(let i=0;i<=cells;i++,k++)
    base[k]=range('height',height(left+i*unit,top+j*unit),-1e6,1e6);
  const geometry=new PlaneGeometry(size,size,cells,cells).rotateX(-Math.PI/2);
  const mesh=new Mesh(geometry,new MeshStandardMaterial({color}));
  mesh.position.set(x,0,z);
  const pos=geometry.attributes.position;
  let dirty=true;
  function sync(){
    if(!dirty)return false;
    for(let k=0;k<base.length;k++)pos.setY(k,base[k]-depth[k]);
    pos.needsUpdate=true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    dirty=false;
    return true;
  }
  function stamp(a,b,{radius=.65,length=radius,yaw=0,amount=.15}={}){
    point(a,b);
    range('radius',radius,.0001,1e5);
    range('length',length,.0001,1e5);
    range('amount',amount,0,100);
    range('yaw',yaw,-1e9,1e9);
    const c=Math.cos(yaw),s=Math.sin(yaw),r=Math.max(radius,length);
    const endI=Math.min(cells,Math.floor((a+r-left)/unit));
    const endJ=Math.min(cells,Math.floor((b+r-top)/unit));
    let changed=0;
    for(let j=Math.max(0,Math.ceil((b-r-top)/unit));j<=endJ;j++)
      for(let i=Math.max(0,Math.ceil((a-r-left)/unit));i<=endI;i++){
        const dx=left+i*unit-a,dz=top+j*unit-b,k=j*stride+i;
        const d=((dx*c+dz*s)/radius)**2+((dx*s-dz*c)/length)**2;
        const next=Math.fround(Math.min(limit,amount*Math.max(0,1-d)));
        if(next>depth[k]){depth[k]=next;changed++;dirty=true;}
      }
    return changed;
  }
  // Match the two triangles used by PlaneGeometry exactly.
  function sample(a,b){
    point(a,b);
    const u=(a-left)/unit,v=(b-top)/unit;
    if(u<0||v<0||u>cells||v>cells)return null;
    const i=Math.min(cells-1,Math.floor(u)),j=Math.min(cells-1,Math.floor(v));
    const k=j*stride+i,f=u-i,g=v-j;
    const read=t=>f+g<=1?t[k]*(1-f-g)+t[k+1]*f+t[k+stride]*g:
      t[k+stride+1]*(f+g-1)+t[k+1]*(1-g)+t[k+stride]*(1-f);
    const d=read(depth);
    return {depth:d,height:read(base)-d};
  }
  sync();
  return {mesh,stamp,sample,sync,reset(){depth.fill(0);dirty=true;sync();},
    dispose(){mesh.removeFromParent();geometry.dispose();mesh.material.dispose();}};
}
