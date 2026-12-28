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

export function humanSurface({adventure,thickness=1,joints,width:w,headSize:h,reach,length,shoulders,waist,hips,materials}){
  const points=[],faces=[],bones=Object.values(joints),{spine,pelvis,head,root}=joints;
  const shirt=0,pants=1,skin=2,shoes=3;
  function point(x,y,z,bone,other=bone,t=0){
    const v=new Float64Array(3+bones.length);
    if(adventure){
      if(bone===spine){
        y*=1.33;
        const chest=Math.exp(-((y-.252)**2)/.004);
        x*=.92+.22*chest;
        z*=.72+.15*chest;
      }else if(bone===pelvis){
        z*=.77;
        if(y>0)y*=1.33;
      }else if(/Shoulder|Elbow|Hand/.test(bone.name)){
        y+=.066;
        const dist=(.267-y)/reach;
        const bulk=.76+.18*Math.exp(-((dist-.052)**2)/.002);
        const axis=Math.sign(x)*(Math.abs(joints.leftShoulder.position.x)+.022);
        x=axis+(x-axis)*bulk;
        z*=bulk;
      }else if(/Hip|Knee/.test(bone.name)){
        const axis=Math.sign(x)*Math.abs(joints.leftHip.position.x);
        x=axis+(x-axis)*.91;
        z*=.85;
      }else if(/Foot/.test(bone.name)){
        const axis=Math.sign(x)*Math.abs(joints.leftHip.position.x);
        x=axis+(x-axis)*.78;
        z*=.91;
      }
    }
    if(thickness!==1){
      if(/Shoulder|Elbow/.test(bone.name)){
        const axis=Math.sign(x)*(Math.abs(joints.leftShoulder.position.x)+(adventure? .022:.029));
        x=axis+(x-axis)*thickness;
        z*=thickness;
      }else if(/Hip|Knee/.test(bone.name)){
        const axis=Math.sign(x)*Math.abs(joints.leftHip.position.x);
        x=axis+(x-axis)*thickness;
        z*=thickness;
      }else if(thickness<1&&/Foot|Hand/.test(bone.name)){
        const foot=bone.name.endsWith('Foot');
        const axis=Math.sign(x)*(foot?Math.abs(joints.leftHip.position.x):Math.abs(joints.leftShoulder.position.x)+.026);
        const scale=.36+.64*thickness;
        x=axis+(x-axis)*scale;
        z*=scale;
        if(foot)y=-length-.04+(y+length+.04)*scale;
      }
    }
    v[0]=x;v[1]=y;v[2]=z;
    v[3+bones.indexOf(bone)]+=1-t;
    v[3+bones.indexOf(other)]+=t;
    return points.push(v)-1;
  }
  function ring(n,x,y,z,rx,rz,bone,other,t,sockets=false){
    return Array.from({length:n},(_,i)=>{
      if(sockets&&(i===3||i===9))return null;
      const a=i*2*Math.PI/n;
      return point(x+rx*Math.sin(a),y,z+rz*Math.cos(a),bone,other,t);
    });
  }
  function connect(lo,hi,material){
    lo.forEach((v,i)=>{
      const j=(i+1)%lo.length,loop=[v,lo[j],hi[j],hi[i]];
      if(!loop.includes(null))faces.push({loop,material});
    });
  }
  function cap(loop,bone,material,top=false){
    if(!top)loop=[...loop].reverse();
    const xyz=[0,1,2].map(k=>loop.reduce((sum,id)=>sum+points[id][k],0)/loop.length);
    const c=point(...xyz,bone);
    for(let i=0;i<loop.length;i+=2)faces.push({loop:[loop[i],loop[i+1],loop[(i+2)%loop.length],c],material});
  }
  const seat=ring(12,0,-.022,.006,.142*w*hips,.098,pelvis);
  let prev=seat;
  function row(y,x,z,depth,bone,mat,other,t,hole=false){
    const next=ring(12,0,y,z,x,depth,bone,other,t,hole);
    connect(prev,next,mat);
    return prev=next;
  }
  row(.02,.144*w*hips,.004,.097,pelvis,pants,spine,.2);
  row(.048,.122*w*waist,0,.084,pelvis,pants,spine,.65);
  row(.085,.119*w*waist,0,.082,spine,shirt);
  row(.122,.134*w,-.004,.094,spine,shirt);
  const low=row(.151,.142*w*shoulders,-.005,.106,spine,shirt);
  const mid=row(.201,.164*w*shoulders,-.003,.107,spine,shirt,spine,0,true);
  const high=row(.24,.154*w*shoulders,0,.087,spine,shirt);
  row(.249,.091,0,.069,spine,shirt);
  row(.254,.063,0,.058,spine,shirt);
  row(.26,.054,0,.052,spine,skin,head,.35);
  // The chin projects forward while the nape rises behind it.
  const profile=adventure?[
    [-.128,.067,-.048,.076],[-.117,.086,-.046,.098],[-.095,.099,-.035,.115],
    [-.07,.104,-.026,.126],[-.043,.119,-.013,.139],[-.019,.128,-.006,.145],
    [.003,.121,-.004,.145],[.031,.123,-.009,.151],[.064,.124,0,.153],
    [.103,.115,.007,.137],[.137,.086,.012,.105],[.154,.037,.014,.05]
  ]:[[-.106,.073,-.026,.075],[-.09,.105,-.033,.109],
    [-.054,.133,-.017,.145],[-.021,.146,-.005,.16],[.019,.143,0,.164],
    [.07,.146,.006,.149],[.116,.117,.01,.12],[.146,.068,.01,.073],[.152,.029,.01,.031]];
  for(const [dy,rx,z,rz] of profile){
    const r=row(head.position.y+dy*h,rx*h,z*h,rz*h,head,skin);
    if(dy<-.053)for(let i=0;i<12;i++){
      const p=points[r[i]],front=-Math.cos(i*Math.PI/6);
      p[1]-=(adventure? .014:.023)*front*h;
      if(i===6)p[2]-=.01*h;
    }
  }
  cap(prev,head,skin,true);
  const bridge=point(0,-.067,.002,pelvis);
  for(const side of [-1,1]){
    const prefix=side<0?'left':'right',joint=s=>joints[prefix+s];
    const hip=joint('Hip'),knee=joint('Knee'),foot=joint('Foot');
    let upper=side>0?[...seat.slice(0,7),bridge]:[seat[0],bridge,...seat.slice(6)];
    const x=hip.position.x;
    for(const [f,rx,rz,offset,weight] of [[.15,.068,.082,0,0],[.27,.063,.072,0,0],
      [.415,.05,.052,0,.03],[.49,.048,.049,-.004,.42],[.55,.04,.044,0,.93],
      [.65,.046,.057,.012,1],[.79,.039,.044,.009,1],[.92,.029,.036,.002,1]]){
      const lower=ring(8,x,-length*f,offset,rx*Math.min(w*hips,1.15),rz,hip,knee,weight);
      connect(lower,upper,pants);upper=lower;
    }
    for(const [y,rx,z,rz] of [[.042,.041,-.008,.052],[.025,.056,-.036,.088],
      [-.019,.061,-.042,.105],[-.04,.057,-.042,.102],[-.04,.044,-.042,.088]]){
      const lower=ring(8,x,-length+y,z,rx,rz,foot);
      connect(lower,upper,shoes);upper=lower;
    }
    cap(upper,foot,shoes);
    const arm=joint('Shoulder'),elbow=joint('Elbow'),hand=joint('Hand');
    const j=side>0?3:9;
    upper=[mid[j-side],high[j-side],high[j],high[j+side],mid[j+side],
      low[j+side],low[j],low[j-side]];
    if(side<0)upper=[upper[0],...upper.slice(1).reverse()];
    const ax=arm.position.x;
    for(const [dist,rx,rz,t] of [[.035,.054,.057,0],[.077,.05,.053,0],[.131,.039,.042,.06],
      [.159,.036,.04,.5],[.188,.039,.042,.96],[.23,.034,.036,1],[.263,.024,.026,1]]){
      const lower=ring(8,ax+side*.029,.201-dist*reach,0,rx,rz,arm,elbow,t);
      if(dist===.035)for(const id of lower)points[id][1]+=(points[id][0]-ax)*side*.52;
      connect(lower,upper,shirt);upper=lower;
    }
    for(const [y,rx,rz] of [[.028,.027,.036],[0,.033,.047],[-.035,.029,.041],[-.049,.016,.026]]){
      const lower=ring(8,ax+side*.026,.201-.301*reach+y*Math.min(1,reach),0,rx,rz,hand);
      connect(lower,upper,skin);upper=lower;
    }
    cap(upper,hand,skin);
  }

  const surface=refine(refine({points,faces}));
  const xyz=[],indices=[],weights=[],triangles=materials.map(()=>[]);
  for(const v of surface.points){
    if(adventure&&v[1]>.325&&v[2]<0){
      // Sculpt the bridge, nostrils, cheeks, sockets and lips after subdivision.
      const x=Math.abs(v[0])/h,y=(v[1]-head.position.y)/h;
      const bump=(cx,cy,sx,sy)=>Math.exp(-(((x-cx)/sx)**2+((y-cy)/sy)**2));
      v[2]-=h*(.036*bump(0,-.036,.019,.022)+.016*bump(0,-.007,.014,.044)
        +.012*bump(.019,-.043,.012,.01)+.009*bump(.062,-.03,.037,.018)
        -.009*bump(.049,.003,.034,.017)+.005*bump(.045,.03,.04,.012)
        +.006*bump(0,-.079,.039,.011));
    }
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
  triangles.forEach((list,i)=>{g.addGroup(index.length,list.length,i);index.push(...list);});
  g.setIndex(index);
  g.computeVertexNormals();
  const mesh=new SkinnedMesh(g,materials);
  mesh.name=adventure?'Adventure body':'Sculpted body';
  mesh.castShadow=true;
  mesh.frustumCulled=false;
  root.add(mesh);
  root.updateWorldMatrix(true,true);
  mesh.bind(new Skeleton(bones));
  return mesh;
}
