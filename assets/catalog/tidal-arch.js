export default function arch(T, random, p) {
  const n=p.layers*2, m=p.layers, d=p.layers/2, step=4/m;
  const salt=new T.Color(p.salt), rock=new T.Color(p.rock);
  const offset=random()*6, angle=random()*6, wave=random()*6;
  const group=new T.Group(), cells=new Uint8Array(n*m*d);
  const at=(i,j,k)=>i+n*(j+m*k);
  const solid=(i,j,k)=>i>=0&&i<n&&j>=0&&j<m&&k>=0&&k<d&&cells[at(i,j,k)];
  for(let j=0;j<m;j++) for(let k=0;k<d;k++) for(let i=0;i<n;i++){
    const x=(i+0.5-n/2)*step,y=(j+0.5)*step,z=(k+0.5-d/2)*step;
    const ripple=p.erosion*(0.5*Math.sin(5*x+offset+2*y)+0.35*Math.cos(7*y+wave+z)+0.35*Math.sin(8*z+angle));
    const outer=Math.hypot(x*0.94,Math.max(0,y-0.75),z*3.1)-2.93;
    const opening=Math.hypot(x+0.13*Math.sin(y+angle),Math.max(0,y-0.55)*p.opening/(p.rise-0.55))-p.opening;
    cells[at(i,j,k)]=Math.max(outer,-opening)+ripple<0 ? 1:0;
  }
  const pos=[],colors=[],normals=[],indices=[];
  for(let j=0;j<m;j++) for(let k=0;k<d;k++) for(let i=0;i<n;i++){
    if(!solid(i,j,k)) continue;
    for(let axis=0;axis<3;axis++) for(const sign of [-1,1]){
      const dir=[0,0,0];dir[axis]=sign;
      if(solid(i+dir[0],j+dir[1],k+dir[2])) continue;
      const start=pos.length/3;
      const band=0.16+0.14*Math.cos(j*step*8+wave)+0.3*(j/m)**2;
      const c=rock.clone().lerp(salt,band).multiplyScalar((0.82+0.25*random())*(j*step<0.44?0.54:1));
      for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
        const q=[i-n/2,j,k-d/2];
        q[axis]+=sign>0?1:0;
        q[(axis+1)%3]+=a;
        q[(axis+2)%3]+=b;
        pos.push(q[0]*step,q[1]*step,q[2]*step);
        normals.push(...dir);colors.push(c.r,c.g,c.b);
      }
      const order=sign>0?[0,1,2,0,2,3]:[0,2,1,0,3,2];
      for(const delta of order) indices.push(start+delta);
    }
  }
  const geo=new T.BufferGeometry();
  for(const [name,array] of [['position',pos],['normal',normals],['color',colors]])
    geo.setAttribute(name,new T.Float32BufferAttribute(array,3));
  geo.setIndex(indices);
  group.add(new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true})));
  return group;
}
