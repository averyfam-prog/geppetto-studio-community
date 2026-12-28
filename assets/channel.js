// A level river corridor derived from a centerline. Arc length, signed lateral
// distance and tangent are shared by the mesh, shader and CPU samplers.
export function riverCourse(T,points,{segments=128,cross=12}={}){
  if(!Array.isArray(points)||points.length<2||points.length>128||
     points.some(row=>!Array.isArray(row)||row.length!==3||!row.every(Number.isFinite)||row[2]<=0))
    throw Error('course expects 2..128 points [x,z,fullWidth] with positive width');
  if(!Number.isInteger(segments)||segments<8||segments>1024||
     !Number.isInteger(cross)||cross<2||cross>64)
    throw Error('course requires segments 8..1024 and cross 2..64');
  for(let i=1;i<points.length;i++){
    if(Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1])<1e-5)
      throw Error('Consecutive channel points must be distinct');
  }
  const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)));
  curve.arcLengthDivisions=segments*3;
  const length=curve.getLength(), samples=[];
  const vertices=[],uv=[],tangents=[],indices=[];
  for(let i=0;i<=segments;i++){
    const fraction=i/segments;
    const u=curve.getUtoTmapping(fraction);
    const center=curve.getPoint(u), dir=curve.getTangent(u);
    const start=Math.min(points.length-2,Math.floor(u*(points.length-1)));
    const f=u*(points.length-1)-start;
    const width=points[start][2]*(1-f)+points[start+1][2]*f;
    const {x,z}=center, dx=dir.x,dz=dir.z, s=fraction*length;
    samples.push({x,z,dx,dz,width,s});
    for(let j=0;j<=cross;j++){
      const lateral=(j/cross-0.5)*width;
      vertices.push(x-dz*lateral,0,z+dx*lateral);
      uv.push(s,lateral);
      tangents.push(dx,dz);
      const k=i*(cross+1)+j, n=k+cross+1;
      if(i<segments&&j<cross) indices.push(k,k+1,n,n,k+1,n+1);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('streamDirection',new T.Float32BufferAttribute(tangents,2));
  geometry.computeVertexNormals();
  function sample(x,z,out={}){
    if(!Number.isFinite(x)||!Number.isFinite(z)) throw Error('sampleCourse expects finite x and z');
    let best=Infinity,index=0,ratio=0;
    for(let i=0;i<segments;i++){
      const a=samples[i], b=samples[i+1], dx=b.x-a.x,dz=b.z-a.z;
      const t=T.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/Math.max(1e-10,dx*dx+dz*dz),0,1);
      const rx=x-a.x-t*dx,rz=z-a.z-t*dz;
      const square=rx*rx+rz*rz;
      if(square>=best) continue;
      best=square;
      index=i;
      ratio=t;
    }
    // Construct the tangent and distance only for the winning segment.
    const a=samples[index],b=samples[index+1],t=ratio;
    const rx=x-a.x-t*(b.x-a.x),rz=z-a.z-t*(b.z-a.z);
    const tx=(1-t)*a.dx+t*b.dx,tz=(1-t)*a.dz+t*b.dz;
    const norm=Math.max(1e-8,Math.hypot(tx,tz));
    out.dx=tx/norm;
    out.dz=tz/norm;
    out.along=a.s+t*(b.s-a.s);
    out.across=rz*out.dx-rx*out.dz;
    out.width=a.width+t*(b.width-a.width);
    out.pastStart=index===0&&t===0&&rx*tx+rz*tz<0;
    out.pastEnd=index===segments-1&&t===1&&rx*tx+rz*tz>0;
    out.inside=!out.pastStart&&!out.pastEnd&&Math.abs(out.across)<=out.width*0.5;
    out.bankDistance=out.width*0.5-Math.sqrt(best);
    return out;
  }
  function at(along,across=0,out={}){
    if(!Number.isFinite(along)||!Number.isFinite(across))
      throw Error('courseAt expects finite along and across distances');
    const u=T.MathUtils.clamp(along/length,0,1)*segments;
    const index=Math.min(segments-1,Math.floor(u)), f=u-index;
    const a=samples[index],b=samples[index+1];
    const tx=(1-f)*a.dx+f*b.dx,tz=(1-f)*a.dz+f*b.dz;
    const norm=Math.max(1e-8,Math.hypot(tx,tz));
    out.dx=tx/norm;
    out.dz=tz/norm;
    out.x=a.x+f*(b.x-a.x)-out.dz*across;
    out.z=a.z+f*(b.z-a.z)+out.dx*across;
    out.width=a.width+f*(b.width-a.width);
    out.along=u*length/segments;
    out.across=across;
    out.bankDistance=out.width*0.5-Math.abs(across);
    out.pastStart=along<0;
    out.pastEnd=along>length;
    out.inside=along>=0&&along<=length&&out.bankDistance>=0;
    return out;
  }
  function banks(options={}){
    const {bed='#8b8869',wet='#7a674a',sand='#c5b484',grass='#698550',
      depth=0.8,height=0.65,margin=2.5,roughness=0.22,phase=0}=options;
    if(![bed,wet,sand,grass].every(color=>/^#[0-9a-f]{6}$/i.test(color))||
       ![depth,height,margin,roughness,phase].every(Number.isFinite)||
       Math.min(depth,height,margin)<=0||roughness<0||roughness>1)
      throw Error('banks expects hex colours, positive depth, height and margin, and roughness 0..1');
    const pos=[],rgb=[],faces=[];
    // Coordinates run left to right. Cover the ribbon edges with rising terrain.
    for(let i=0;i<=segments;i++){
      const {x,z,dx,dz,width,s}=samples[i];
      const base=pos.length/3;
      function row(distance,y,color,shade){
        pos.push(x-dz*distance,y,z+dx*distance);
        rgb.push(...new T.Color(color).multiplyScalar(shade).toArray());
      }
      for(const sign of [-1,1]){
        const a=s*3/width+sign*2.7+phase;
        const noise=roughness*(0.5*Math.sin(a)+0.3*Math.sin(a*3.72)+0.2*Math.cos(a*8.14));
        const w=width*0.5;
        const edge=w*0.86;
        const profile=[
          [0.53*w,-depth*0.75,bed],[edge*0.89,-depth*0.17,sand],
          [edge,0,wet],[edge*1.05,0.05*height,wet],
          [w,0.17*height,sand],[w+margin*0.25,height*0.45,grass],
          [w+margin,height*(1+noise*0.62),grass]
        ];
        if(sign<0) profile.reverse();
        else row(0,-depth,bed,0.75);
        for(const [offset,y,color] of profile) row(sign*offset,y,color,1+noise*0.35);
      }
      const count=pos.length/3-base;
      if(i<segments) for(let j=0;j<count-1;j++){
        const k=base+j,n=k+count;
        faces.push(k,k+1,n,n,k+1,n+1);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geo.setIndex(faces);
    geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    // Anchor a prop to the same triangle as the visible bank. Parameter u
    // walks downstream and f runs from the waterline to the outside edge.
    mesh.userData.bankAt=(along,side,f,out)=>{
      if(!Number.isFinite(along)||![1,-1].includes(side)||!Number.isFinite(f)||f<0||f>1)
        throw Error('bankAt expects distance, side -1 or 1 and fraction 0..1');
      const u=T.MathUtils.clamp(along/length,0,1)*segments;
      const row=Math.min(Math.floor(u),segments-1),s=u-row;
      const width=samples[row].width*(1-s)+samples[row+1].width*s;
      const reach=0.07*width+margin;
      const offsets=[0,0.0215*width,0.07*width,0.07*width+0.25*margin,reach];
      const d=f*reach;
      let col=0;
      while(col<3 && d>offsets[col+1]) col++;
      const v=(d-offsets[col])/(offsets[col+1]-offsets[col]);
      const t=side===1?v:1-v;
      const i=row*15+(side===1?10+col:3-col);
      const attr=geo.attributes.position;
      for(const [axis,read] of [['x','getX'],['y','getY'],['z','getZ']]){
        out[axis]=s+t<=1?
          attr[read](i)*(1-t-s)+attr[read](i+1)*t+attr[read](i+15)*s:
          attr[read](i+16)*(t+s-1)+attr[read](i+1)*(1-s)+attr[read](i+15)*(1-t);
      }
      return out;
    };
    return mesh;
  }
  return {geometry,sample,at,banks,length};
}
