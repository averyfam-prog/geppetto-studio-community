import {BufferGeometry,Float32BufferAttribute,Uint16BufferAttribute,Skeleton,SkinnedMesh} from 'three/webgpu';

// Subdivide the rest cage and its binding weights together. Each edge has
// two neighbours, including the shoulder sockets and the split at the hips.
function refine({points,faces}){
  const size=points[0].length;
  function mean(ids){
    const out=new Float64Array(size);
    for(const i of ids)for(let k=0;k<size;k++)out[k]+=points[i][k]/ids.length;
    return out;
  }
  const incident=points.map(()=>[]),neighbours=points.map(()=>[]);
  const edges=new Map(),next=[],out=Array(points.length);
  const key=(a,b)=>Math.min(a,b)*points.length+Math.max(a,b);
  const centres=faces.map(({loop})=>{
    const id=out.length;
    out.push(mean(loop));
    loop.forEach((a,j)=>{
      const b=loop[(j+1)%4],k=key(a,b);
      incident[a].push(id);
      neighbours[a].push(b);
      if(!edges.has(k))edges.set(k,{a,b,id:out.push(null)-1,first:id});
      else{
        const e=edges.get(k);
        if(e.a!==b||out[e.id])throw Error('Inconsistent cage winding');
        const v=out[e.id]=new Float64Array(size);
        for(let m=0;m<size;m++)v[m]=(points[a][m]+points[b][m]+out[e.first][m]+out[id][m])/4;
      }
    });
    return id;
  });
  points.forEach((p,i)=>{
    const n=incident[i].length;
    if(!n)throw Error('Unused control point');
    const v=out[i]=mean(neighbours[i]);
    for(let k=0;k<size;k++){
      let sum=0;
      for(const f of incident[i])sum+=out[f][k];
      v[k]=(sum/n+v[k]+(n-2)*p[k])/n;
    }
  });
  faces.forEach(({loop,material},f)=>{
    loop.forEach((a,j)=>next.push({material,loop:[a,edges.get(key(a,loop[(j+1)%4])).id,
      centres[f],edges.get(key(a,loop[(j+3)%4])).id]}));
  });
  if(out.includes(null))throw Error('Open body cage');
  return {points:out,faces:next};
}

export function bindSurface({points,faces,bones,materials,root,name,sculpt}){
  const surface=refine(refine({points,faces}));
  const xyz=[],indices=[],weights=[],triangles=materials.map(()=>[]);
  for(const v of surface.points){
    if(sculpt)sculpt(v);
    xyz.push(v[0],v[1],v[2]);
    const ids=bones.map((_,i)=>i).sort((a,b)=>v[b+3]-v[a+3]).slice(0,4);
    const sum=ids.reduce((s,i)=>s+v[i+3],0);
    for(const i of ids){indices.push(i);weights.push(v[i+3]/sum);}
  }
  for(const {loop:[a,b,c,d],material} of surface.faces)triangles[material].push(a,b,c,a,c,d);
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(xyz,3));
  g.setAttribute('skinIndex',new Uint16BufferAttribute(indices,4));
  g.setAttribute('skinWeight',new Float32BufferAttribute(weights,4));
  const index=[];
  triangles.forEach((list,i)=>{if(!list.length)return;g.addGroup(index.length,list.length,i);index.push(...list);});
  g.setIndex(index);
  g.computeVertexNormals();
  const mesh=new SkinnedMesh(g,materials);
  mesh.name=name;
  mesh.castShadow=true;
  mesh.frustumCulled=false;
  root.add(mesh);
  root.updateWorldMatrix(true,true);
  mesh.bind(new Skeleton(bones));
  return mesh;
}
