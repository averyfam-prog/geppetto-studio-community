import {BufferGeometry,Float32BufferAttribute,Vector3,Quaternion} from 'three/webgpu';

// Elliptic cross sections, bottom to top. A single indexed surface shares
// normals around and between rings, including where a limb bends.
export function contour(rows,extras,segments=24){
  const geometry=new BufferGeometry(),xyz=[],indices=[];
  for(const [y,rx,rz,z=0] of rows){
    const base=xyz.length/3;
    for(let i=0;i<segments;i++){
      const a=i*Math.PI*2/segments;
      xyz.push(rx*Math.sin(a),y,z+rz*Math.cos(a));
      if(!base)continue;
      const u=base+i,v=base+(i+1)%segments;
      indices.push(u-segments,v-segments,u,v-segments,v,u);
    }
  }
  geometry.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  extras.push(geometry);
  return geometry;
}

// Work in upper limb space. Ease through the central rings from the
// upper joint's frame to the lower joint's frame at the elbow or knee.
export function sleeve(parent,pivot,radius,material,part,extras,updates,reach=1){
  const half=-pivot.position.y;
  const radii=[0,.64,.95,1,.93,.78,.71,.68,.7,.75,.8,.9,.95,.98,.76,.4,0];
  const offsets=[-1,-.9,-.79,-.56,-.32,-.15,-.066,0,.066,.15,.32,.58,.83,.97,1.07,1.14,1.17];
  const rows=offsets.map((k,i)=>[k*half,radius*radii[i]/reach,radius*radii[i]/reach]);
  const n=16,geometry=contour(rows,extras,n);
  const mesh=part(parent,material,0,-half,0,1,1,1,geometry);
  mesh.frustumCulled=false;
  const rot=new Quaternion(),p=new Vector3(),attr=geometry.attributes.position;
  const rest=attr.array.slice();
  const weights=[1,1,1,1,1,.95,.76,.5,.22];
  updates.push(()=>{
    for(let row=0;row<=8;row++){
      rot.identity().slerp(pivot.quaternion,weights[row]);
      for(let i=row*n;i<(row+1)*n;i++){
        p.fromArray(rest,3*i).applyQuaternion(rot);
        attr.setXYZ(i,p.x,p.y,p.z);
      }
    }
    attr.needsUpdate=true;
    geometry.computeVertexNormals();
  });
}
