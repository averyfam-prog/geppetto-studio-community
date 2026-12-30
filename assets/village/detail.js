import {Group,LOD} from 'three/webgpu';
import {random} from '../../simulation.js';
import {craft} from './craft.js';

// Channel-independent decoration never enters the village collision index.
// Keep coordinates local so LOD distances track each cluster, not the origin.
export function verge({seed,edge,head,roadEnd,roadWidth,houses,material,season}){
  const rng=random(seed^0x54657272),group=new Group();
  group.name='Street borders';group.userData.studioBorders=true;
  const greens=season==='autumn'?[0xb8812c,0xe3a436,0x958338]:[0x577331,0x8da73b,0x99ae45];
  const flowers=[0xffb532,0xffe9c4,0xd36040,0xabb3fd];
  for(const side of [-1,1])for(let z=head+2;z<roadEnd;z+=9){
    const x=side*(roadWidth/2+.4),cluster=new LOD();
    cluster.position.set(x,0,z);
    const blades=craft(material,c=>c===0x887058?'soil':null);
    for(let i=0;i<115;i++){
      const dz=rng()*9,wz=z+dz;
      if(wz>roadEnd||houses.some(h=>Math.abs(h.door.z-wz)<1.58))continue;
      const d=rng()*(edge-roadWidth/2-.2),dx=side*(d-.4);
      const h=.08+.26*rng();
      if(d<.46){
        blades.part('rock',0x887058,dx,.005,dz,.18+rng()*.32,.038,.38,.04,0,i);
        if(i%4===0)blades.part('rock',0x958679,dx,.045,dz,.14,.09,.15,0,0,i);
      }
      for(let k=-1;k<=1;k++)
        blades.part('cone',greens[i%3],dx+k*.046,h*.42,dz,.055,h,.08,k*.42,.26*rng(),i);
      if(i%6===0){
        for(let k=0;k<5;k++){
          const a=k*Math.PI*.4;
          blades.part('rock',flowers[i/6%4],dx+.045*Math.cos(a),h,dz+.045*Math.sin(a),.073,.04,.07);
        }
        blades.part('ball',0xe29927,dx,h+.022,dz,.051,.04,.051);
      }
    }
    const tuft=blades.finish(false);
    tuft.name='Wind grass';
    cluster.addLevel(tuft,0);
    cluster.addLevel(new Group(),33,.12);
    group.add(cluster);
  }
  return group;
}

export function cottageDetail(m,seed,a,b,H,mid,sign,paint){
  const rng=random(seed^(sign===1?987:234));
  for(let row=0;row<(H>4?2:1);row++){
    const y=1.72+row*2.85;
    for(const k of [-1,1])for(let j=-3;j<=3;j++)
      m.part('box',paint,mid+k*.96,y+j*.126,b+.245,.34,.076,.053,0,.22,0,.7+rng()*.35);
  }
  // Moss under the sill and hanging growth along the outer corner.
  const patina=random(seed^(sign===1?618:223));
  for(let i=0;i<13;i++){
    const x=mid+(patina()-.5)*1.46;
    const w=.06+patina()*.17;
    m.part('rock',i%2?0x777132:0x525924,x,.054,b+.27+patina()*.15,w,.04+patina()*.11,w*.87,0,0,i);
  }
  for(let i=0;i<9;i++){
    const y=H-.37-i*.14;
    m.part('rock',i%3?0x37492c:0x677237,sign*(a-.29+patina()*.18),y,b+.22,.2,.23,.12,0,0,i);
  }
  // Ivy climbs a corner and wraps around the sill, clear of the doorway.
  for(let i=0;i<80;i++){
    const t=i/80,dy=.15+t*(H-.28),x=sign*(a-.17-.25*Math.sin(t*8)-rng()*.31);
    const w=.09+.18*rng();
    m.part('rock',i%3?0x50753b:0x809539,x,dy,b+.25,w,w*.94,.11,.45,0,.32,.65+.5*rng());
    if(i%11===0)m.part('ball',0xe99566,x,dy,b+.32,.1,.1,.09);
  }
  for(let i=0;i<24;i++)
    m.part('rock',0x61753d,mid+(rng()-.5)*1.55,.12+rng()*.16,b+.26,.21,.14,.17);
}
