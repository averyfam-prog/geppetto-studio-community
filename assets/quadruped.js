import {Color,Float32BufferAttribute,MeshStandardMaterial} from 'three/webgpu';
import {bindSurface} from './surface.js';
import {contour} from './contour.js';

// Rest proportions in skeleton space. Head geometry is in local head units.
export const animals={
  fox:  {neck:.31,length:.55,muzzle:.345,chest:.173,loin:.106,tail:.125,ear:.192},
  wolf: {neck:.34,length:.62,muzzle:.365,chest:.202,loin:.129,tail:.093,ear:.151},
  cat:  {neck:.285,length:.465,muzzle:.202,chest:.159,loin:.122,tail:.033,ear:.145},
  dog:  {neck:.31,length:.54,muzzle:.31,chest:.191,loin:.137,tail:.045,ear:.19},
  horse:{neck:.57,length:.76,muzzle:.414,chest:.22,loin:.185,tail:.078,ear:.147}
};

export function animalSurface({style,literal,joints,headSize:h,width:w,back,reach,length,thickness,
  shoulders,hips,waist,d,materials,part,paint,extras}){
  const {spine,head,root,tail}=joints,bones=Object.values(joints);
  const horse=style==='horse',cat=style==='cat',dog=style==='dog',fox=style==='fox';
  const {chest,loin,ear}=animals[style],muzzle=d.antlers? .29:animals[style].muzzle;
  const points=[],faces=[];
  function point(x,y,z,bone,other=bone,t=0){
    const v=new Float64Array(3+bones.length);
    v[0]=x;v[1]=y;v[2]=z;
    v[3+bones.indexOf(bone)]+=1-t;
    v[3+bones.indexOf(other)]+=t;
    return points.push(v)-1;
  }
  function join(a,b){
    for(let i=0;i<a.length;i++){
      const k=(i+1)%a.length,loop=[a[i],a[k],b[k],b[i]];
      if(!loop.includes(null))faces.push({loop,material:0});
    }
  }
  function seal(r,bone,reverse=false){
    const loop=reverse?[...r].reverse():r;
    const center=point(...[0,1,2].map(k=>loop.reduce((sum,id)=>sum+points[id][k],0)/loop.length),bone);
    for(let i=0;i<loop.length;i+=2)faces.push({loop:[loop[i],loop[i+1],loop[(i+2)%loop.length],center],material:0});
  }
  // Vertical sections run from the nose to the tail. At each girdle omit
  // two vertices so the legs can share the eight surrounding edges.
  let prev;
  function section(z,y,rx,ry,bone,tilt=0,sockets=false,other=bone,t=0){
    const ring=Array.from({length:16},(_,i)=>{
      if(sockets&&(i===2||i===14))return null;
      const a=i*Math.PI/8,v=-Math.cos(a)*ry;
      return point(rx*Math.sin(a),y+v*Math.cos(tilt),z+v*Math.sin(tilt),bone,other,t);
    });
    if(prev)join(prev,ring);else seal(ring,bone,true);
    return prev=ring;
  }
  const {y:neck,z:hz}=head.position;
  const chin=horse?-.173:cat?-.046:-.077;
  const nose=horse? .095:cat? .053:.071;
  const skull=(z,y,rx,ry,angle=0)=>section(hz+z*h,neck+y*h,rx*h,ry*h,head,angle);
  skull(-muzzle,chin,nose*.59,nose*.51);
  skull(-muzzle*.94,chin,nose,nose*.86);
  skull(-muzzle*.72,chin*.85,nose*1.1,nose);
  skull(-.124,-.023,.119,.12);
  skull(-.055,.002,.156,.156);
  skull(.038,.008,.159,.172,.32);
  skull(.112,-.034,.138,.147,.75);
  const collar=.131*w;
  section(hz+.15*h,neck*.66,collar,.14,head,.88,false,spine,.5);
  section(-.51*back,neck*.43,collar*1.15,.174,spine,.55);

  function girdle(front){
    const z=front?-.33:.33,scale=front?shoulders:hips;
    const radius=chest*w*scale,depth=front?chest*1.2:chest*1.07;
    const base=front? .052:.063;
    const low=section((z-.118)*back,base,radius*.94,depth*.96,spine);
    const mid=section(z*back,base,radius*1.03,depth,spine,0,true);
    const high=section((z+.118)*back,base,radius*.94,depth*.94,spine);
    for(const side of [-1,1]){
      const name=(side<0?'left':'right')+(front?'Front':'Rear');
      const hip=joints[name+'Hip'],knee=joints[name+'Knee'],foot=joints[name+'Foot'];
      const j=side<0?14:2;
      let upper=[high[j],high[j+1],mid[j+1],low[j+1],low[j],low[j-1],mid[j-1],high[j-1]];
      const ring=(y,rx,rz,dz,bone,other,t)=>Array.from({length:8},(_,i)=>{
        const a=i*Math.PI/4;
        return point(hip.position.x+rx*Math.sin(a),y,hip.position.z+rz*Math.cos(a)+dz,bone,other,t);
      });
      // Rear legs taper from the haunch into a raised hock. The existing
      // two-link IK controls ground contact through the foot joint.
      const factor=(.35+.65*thickness)*(cat? .85:1)*Math.sqrt(w);
      for(const [f,r,offset,t] of [[.23,front? .086:.107,0,0],[.36,front? .064:.088,front? .008:-.027,.02],
        [.46,.053,0,.18],[.5,.049,0,.53],[.56,.043,0,.91],[.68,.036,front?0:.056,1],
        [.73,.037,front?0:.053,1],[.86,.028,front?0:.015,1],[.928,.031,0,1]]){
        const radius=r*factor;
        const lower=ring(-length*f,radius,radius*(f<.45?1.38:1.06),offset,hip,knee,t);
        join(lower,upper);upper=lower;
      }
      for(const [y,r,dz] of [[.036,.042,-.01],[.009,.06,-.031],[-.032,.064,-.037],[-.05,.056,-.038],[-.05,.03,-.038]]){
        const lower=ring(y-length,r,r*(horse?1.14:1.45),dz,foot);
        join(lower,upper);upper=lower;
      }
      seal(upper,foot,true);
    }
  }
  girdle(true);
  section(-.084*back,.046,chest*.89*w,chest*1.08,spine);
  section(.073*back,.067,loin*w*waist,loin*1.14,spine);
  girdle(false);
  section(.536*back,.092,.115*w,.13,spine);
  section(.573*back,.121,.065,.063,spine,0,false,tail,.5);
  const brush=d.fluffy?Math.max(.099,animals[style].tail):animals[style].tail;
  for(const [f,r] of [[.09,.48],[.22,.92],[.38,1],[.51,.86],[.61,.48],[.676,.09]]){
    const radius=brush*r;
    section(tail.position.z+reach*f,tail.position.y+(horse?0:.21*f*f),radius,radius,tail);
  }
  seal(prev,tail);
  const mesh=bindSurface({points,faces,bones,materials,root,name:'Adventure quadruped'});
  // Paint the rest surface once. Shared vertices carry markings through
  // every gait, including across the neck, shoulders and hip seams.
  const geometry=mesh.geometry,position=geometry.attributes.position;
  const shades=new Float32Array(position.count*3),base=materials[0].color;
  const tone=new Color(),spot=new Color(d.spots||'#603815');
  const accent=materials[1].color,fade=1-literal;
  const clamp=x=>Math.min(1,Math.max(0,x));
  for(let i=0;i<position.count;i++){
    const y=position.getY(i),z=position.getZ(i)/back,x=Math.abs(position.getX(i));
    const face=(y-neck)/h,depth=(position.getZ(i)-hz)/h;
    tone.copy(base);
    if(depth<.12&&face>-.22){
      if(horse){
        if(depth<-.07&&x/h<.028+Math.max(0,face)*.15)tone.lerp(accent,.78*fade);
        if(depth<-muzzle*.76)tone.multiplyScalar(.42);
      }else{
        const cheeks=clamp((-face-.014)*20+Math.abs(x/h)*1.3)*clamp((.12-depth)*8);
        tone.lerp(accent,cheeks*(cat? .55:.82));
        if(dog&&x/h>.06&&face>-.03)tone.multiplyScalar(.42);
        if(!dog&&x/h<.026&&face>.035)tone.multiplyScalar(.59);
      }
    }else if(z<.54){
      if(!horse)tone.lerp(accent,clamp((-y-.026)*10)*clamp((y+.205)*22)*clamp((.32-z)*3)*.85);
      if(style==='wolf')tone.multiplyScalar(1-.59*clamp((y-.04)*7)*fade);
      if(cat&&!d.spots)tone.multiplyScalar(1-.44*fade*clamp((y-.025)*12)*clamp(Math.sin(z*40+y*6)*4));
      if(d.spots&&y>-.091){
        const u=(z+.03*Math.sin(y*36))*6.8,v=y*8+.2*Math.sin(19*z);
        const r=Math.hypot(u-Math.round(u),v-Math.round(v));
        tone.lerp(spot,clamp((.36-r)*13));
      }
    }else{
      if(horse)tone.lerp(materials[3].color,clamp((z-.54)*12));
      if(fox)tone.lerp(accent,clamp((position.getZ(i)-tail.position.z-.43*reach)*14));
      if(cat)tone.multiplyScalar(1-.42*fade*clamp(Math.sin(position.getZ(i)*36)*5));
    }
    if(y<-length*.78)tone.lerp(cat?accent:materials[2].color,clamp((-y/length-.78)*6)*(horse||fox||cat?1:.32));
    tone.toArray(shades,3*i);
  }
  geometry.setAttribute('color',new Float32BufferAttribute(shades,3));
  geometry.clearGroups();
  mesh.material=new MeshStandardMaterial({vertexColors:true,roughness:.87});
  extras.push(mesh.material);
  const dark=paint('#231a21'),eye=paint(cat?'#93be6b':'#c1853b');
  for(const side of [-1,1]){
    const x=side*.101;
    part(head,dark,x,.024,-.108,.032,.03,.022).rotation.y=-side*.59;
    part(head,d.eyes?paint(d.eyes):eye,x,.024,-.122,.02,.021,.012);
    part(head,dark,x,.025,-.132,cat? .005:.011,.016,.005);
    part(head,paint('#fff8df'),x+.005,.035,-.137,.005,.005,.003);
    if(!horse)part(head,dark,side*.013,chin+.03,-muzzle,.024,.019,.017);
    else part(head,dark,side*.065,chin+.034,-muzzle*.956,.021,.013,.015);
    const pinna=contour(dog?[[-.13,0,0],[-.1,.05,.082],[.014,.043,.1],[.106,.034,.064],[.13,0,0]]:
      [[0,.067,.046],[ear*.38,.057,.035],[ear*.82,.023,.016],[ear,0,0]],extras,14);
    part(head,dog?1:0,side*(dog? .149:.096),dog? .008:.091,.024,1,1,1,pinna).rotation.z=-side*(dog? .12:.31);
    if(!dog)part(head,1,side*.111,.104,-.002,.63,.69,.47,pinna).rotation.z=-side*.31;
    if(cat)for(const sign of [-1,1])part(head,3,side*.149,-.063+sign*.017,-.187,.108,.004,.005).rotation.z=sign*side*.2;
  }
  if(d.smile&&!horse)for(const side of [-1,1]){
    part(head,dark,side*.018,chin-.012,-muzzle-.002,.02,.004,.005).rotation.z=side*.25;
  }
  return mesh;
}
