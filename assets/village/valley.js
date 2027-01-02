import {forest} from './foliage.js';
import {BufferGeometry,Float32BufferAttribute,Mesh,MeshLambertMaterial,MeshBasicMaterial,
  Color,SphereGeometry,BackSide,Group,FogExp2,HemisphereLight} from 'three/webgpu';
import {random} from '../../simulation.js';
import {noise,clamp,smooth} from '../world/land.js';
import {room} from '../room.js';
import {range} from '../environment.js';
import {craft,release} from './craft.js';

export function countryside({seed=42,clearing=38,relief=1,trees=440,material,snowCover=false,story=false,season='summer'}={}){
  range('seed',seed,0,4294967295,true);range('clearing',clearing,20,90);
  range('trees',trees,0,1400,true);range('relief',relief,.25,1.65);
  if(!['summer','autumn'].includes(season))throw Error('Unknown season');
  const rng=random(seed),group=new Group(),scenery=craft(),plants=craft(),trunks=[];
  const n=(x,z,f,l)=>noise(seed,x*f,z*f,l);
  const radius=clearing+78;
  function height(x,z){
    const d=Math.hypot(x,z)-clearing;
    if(d<=0)return 0;
    const foothill=smooth(0,42,d)*(1+10*n(x,z,.026,1)+2.4*n(x,z,.074,2)-3);
    const ridge=smooth(63,192,d);
    const alpine=38+108*(1-Math.abs(2*n(x,z,.016,7)-1))+39*n(x,z,.037,5)+13*n(x,z,.123,3);
    return (foothill+ridge*alpine*.65)*relief;
  }
  // Shared height grid with dense meadow samples and coarser distant ridges.
  const N=232,grid=[],colors=[],indices=[];
  const coord=i=>{
    const k=Math.abs(i-N/2);
    return Math.sign(i-N/2)*(k*1.32+Math.max(0,k-75)**2*.135);
  };
  const autumn=season==='autumn';
  const meadow=new Color(autumn?0xb29242:0x64873b),sunlit=new Color(autumn?0xe8c269:0xbcce63);
  const stone=new Color(0x645e6c),snow=new Color(0xfff7ed);
  for(let i=0;i<=N;i++)for(let j=0;j<=N;j++){
    const x=coord(j),z=coord(i),y=height(x,z),h=y/relief;
    grid.push(x,y,z);
    const slope=Math.hypot(height(x+1,z)-y,height(x,z+1)-y);
    const c=meadow.clone().lerp(sunlit,.1+.55*n(x,z,.123,8)+.2*rng())
      .lerp(stone,clamp(smooth(9,38,h)+smooth(1,2.8,slope)))
      .lerp(snow,smooth(65,84,h+20*n(x,z,.078,9)-slope*3));
    if(snowCover){
      const drift=smooth(.08,.63,n(x,z,.14,10));
      c.lerp(snow,(.68+.3*drift)*(1-smooth(.4,1.9,slope)));
    }
    colors.push(c.r,c.g,c.b);
    const k=i*(N+1)+j;
    if(i<N&&j<N)indices.push(k,k+N+1,k+1,k+1,k+N+1,k+N+2);
  }
  // Interpolate the same two triangles as the visible terrain for walkers.
  const axis=Array.from({length:N+1},(_,i)=>coord(i));
  function cell(v){
    let a=0,b=N;
    while(b-a>1){
      const m=(a+b)>>1;
      if(axis[m]<=v)a=m;else b=m;
    }
    return a;
  }
  function ground(x,z){
    const i=cell(x),j=cell(z),k=j*(N+1)+i;
    const u=clamp((x-axis[i])/(axis[i+1]-axis[i])),v=clamp((z-axis[j])/(axis[j+1]-axis[j]));
    const h=t=>grid[t*3+1];
    return u+v<=1?h(k)*(1-u-v)+h(k+1)*u+h(k+N+1)*v:
      h(k+N+2)*(u+v-1)+h(k+1)*(1-v)+h(k+N+1)*(1-u);
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(grid,3));
  geo.setAttribute('color',new Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();
  const surface=geo.toNonIndexed();if(!story)surface.computeVertexNormals();geo.dispose();
  let terrain;
  if(material){
    terrain=material(snowCover?'snow':'grass');
    terrain.vertexColors=true;
    const pos=surface.attributes.position,uv=[];
    for(let i=0;i<pos.count;i++)uv.push(pos.getX(i)/5,pos.getZ(i)/5);
    surface.setAttribute('uv',new Float32BufferAttribute(uv,2));
  }else terrain=new MeshLambertMaterial({vertexColors:true,flatShading:!story});
  const land=new Mesh(surface,terrain);
  land.receiveShadow=true;group.add(land);
  const dome=new SphereGeometry(690,48,32),tones=[];
  const skyTop=new Color(story?0x64578d:0x428ccd),haze=new Color(story?0xffba72:0xffecd1);
  for(let i=0;i<dome.attributes.position.count;i++){
    const t=dome.attributes.position.getY(i)/690;
    const c=haze.clone().lerp(skyTop,story?smooth(.12,.65,t):smooth(-.05,.5,t));
    if(story){
      const alignment=(-.36*dome.attributes.position.getX(i)+.91*dome.attributes.position.getZ(i))/690+.48*t;
      c.lerp(new Color(0xffefbf),Math.pow(Math.max(0,alignment/1.09),14));
    }
    tones.push(c.r,c.g,c.b);
  }
  dome.setAttribute('color',new Float32BufferAttribute(tones,3));
  const background=new Mesh(dome,new MeshBasicMaterial({side:BackSide,vertexColors:true,fog:false}));
  background.userData.studioSky='village';
  group.add(background);
  const sky=story?craft():scenery;
  for(let i=0;i<32;i++){
    const a=rng()*6.283,x=Math.cos(a)*280,z=Math.sin(a)*280,y=82+rng()*67;
    for(let j=0;j<6;j++)sky.part('rock',story?0xffc8ad:0xfff6ee,x+rng()*58,y+rng()*8,z+rng()*27,42+rng()*28,8+rng()*24,36);
  }
  const crowns=[],leaves=random(seed^0x59a26);
  for(let i=0;i<trees;i++){
    const a=rng()*6.283,r=clearing-5+rng()*136,x=Math.cos(a)*r,z=Math.sin(a)*r,y=height(x,z);
    if(Math.abs(x)<5||Math.abs(z)<4||y>57)continue;
    const h=4+rng()*10,w=h*.069;
    trunks.push({x,z,w,d:w});
    scenery.part('barrel',0x633d2c,x,y+h*.24-.4,z,w,h*.61,w);
    const detailed=story&&r<clearing+50;
    if(detailed){
      for(let k=0;k<4;k++){
        const a=k*1.57+i;
        scenery.part('barrel',0x583421,x+Math.cos(a)*h*.057,y+h*(.47+.03*k),
          z+Math.sin(a)*h*.057,w*.28,h*.25,w*.28,-.42,0,-a);
      }
      for(let k=0;k<12;k++){
        const a=k*2.4,d=w+leaves()*1.35;
        const X=x+Math.cos(a)*d,Z=z+Math.sin(a)*d;
        const size=.18+leaves()*.47;
        plants.part('rock',autumn?0xbb7727:0x486533,X,ground(X,Z)+size*.21,Z,size,size*.83,size,.21,0,a);
      }
    }
    if(r<clearing+42&&rng()<.64){
      const leafy=autumn?[0xb44721,0xe89226,0xb69821]:[0x58742a,0x859f35,0x3b692b];
      const leaf=leafy[i%3];
      if(detailed)crowns.push({x,y,z,h,fir:false,color:leaf});
      for(let j=0;j<6;j++){
        const k=j*2.4;
        const shade=.8+rng()*.5;
        if(!detailed)scenery.part('rock',leaf,x+Math.sin(k)*h*.17,y+h*(.63+j*.048),z+Math.cos(k)*h*.15,h*.44,h*.41,h*.47,0,0,k,shade);
      }
    }else if(detailed)crowns.push({x,y,z,h,fir:true,color:0x326443});
    else for(let j=0;j<3;j++){
      const d=h*(.48-.085*j);
      scenery.part('cone',[0x214939,0x2c5e42,0x42743c][j],x,y+h*(.41+.17*j),z,d,h*.59,d);
    }
  }
  for(let i=0;i<2400;i++){
    const x=(rng()*2-1)*radius,z=(rng()*2-1)*radius;
    if(Math.hypot(x,z)<clearing-8||Math.abs(x)<3)continue;
    const y=ground(x,z);
    if(i%12===0){
      const w=.4+rng()*1.6;
      plants.part('rock',0x8d8171,x,y,z,w,w*.72,w*.89,.21,0,i);
    }else for(let j=0;j<4;j++){
      const dx=x+rng()*.76,dz=z+rng()*.76,h=.23+rng()*.36;
      plants.part('cone',0x749326,dx,y+h*.32,dz,.13,h,.11,rng()-.5);
      if(i%4===0)plants.part('rock',[0xffc62c,0xffefe3,0xb471f4][i%3],dx,y+h*.79,dz,.17,.14,.17);
    }
  }
  if(story){
    forest(group,crowns);
    for(let i=0;i<1350;i++){
      const angle=i*2.4,r=clearing-10+leaves()*39;
      const x=Math.cos(angle)*r,z=Math.sin(angle)*r;
      if(Math.abs(x)<6)continue;
      for(let j=0;j<4;j++){
        const X=x+leaves()*.71,Z=z+leaves()*.71,h=.15+.28*leaves();
        plants.part('cone',autumn?0xc3983c:0x849b38,X,ground(X,Z)+h*.42,Z,.065,h,.08,leaves()-.5,0,i);
      }
    }
  }
  const clouds=story?sky.finish(false):null;
  if(clouds){clouds.name='Cloud layer';clouds.userData.studioClouds=true;group.add(clouds);}
  group.add(scenery.finish(),plants.finish(false));
  const sun=room.sun({span:clearing*2.25,resolution:2048,direction:story?[-.36,.48,.91]:[-.63,.84,.41],
    color:story?0xffc584:0xffe3b7,power:story?4:2.42});
  if(story)sun.shadow.radius=2;
  group.add(sun,sun.target,story?new HemisphereLight(0xd5e0ff,0xcfa79c,1.79):new HemisphereLight(0xfff4ec,0xc3a693,1.63));
  const fog=story?new FogExp2(0x9e91ad,.0016):new FogExp2(0xc2dce6,.0019);
  return {group,sun,clouds,height:ground,trunks,radius,fog,dispose(){sun.dispose();release(group);}};
}
