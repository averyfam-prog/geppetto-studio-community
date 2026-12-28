import {CatmullRomCurve3,Vector3} from 'three/webgpu';

const layouts={
  ridge:[[0,78],[0,15],[17,-55],[82,-89],[122,-39],[84,13],[115,88],[63,120],[11,111]],
  sprint:[[0,68],[0,-72],[44,-104],[88,-72],[88,68],[44,103]],
  switchback:[[0,69],[0,-48],[47,-106],[120,-72],[78,-28],[38,5],[94,42],[125,97],[44,116]]
};
export const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const wrap=(x,len)=>((x%len)+len)%len;
export function circuit(layout='ridge',width=13){
  const nodes=Array.isArray(layout)?layout:layouts[layout];
  if(!Array.isArray(nodes)||nodes.length<4||nodes.length>128||
    !nodes.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||
    !Number.isFinite(width)||width<5||width>25) throw Error('Expected a closed driving layout and width 5..25');
  const curve=new CatmullRomCurve3(nodes.map(([x,z])=>new Vector3(x,0,z)),true);
  curve.arcLengthDivisions=2048;
  const length=curve.getLength();
  if(length<60||length>8000) throw Error('Circuit length must be 60..8000 m');
  const n=Math.ceil(length/1.6),step=length/n,pts=curve.getSpacedPoints(n);
  const segments=pts.slice(0,n).map(({x,z},i)=>{
    const a=pts[i+1].x-x,b=pts[i+1].z-z,d=Math.hypot(a,b);
    if(d<0.01)throw Error('Degenerate road segment');
    return {x,z,dx:a/d,dz:b/d,d};
  });
  function at(s,offset=0){
    s=wrap(s,length);
    const i=Math.min(n-1,Math.floor(s/step)),p=segments[i],q=segments[(i+1)%n];
    const t=s/step-i;
    // Interpolate vertex tangents so adjoining ribbons meet at both edges.
    const prev=segments[wrap(i-1,n)];
    const a=p.dx+prev.dx*(1-t)+q.dx*t,b=p.dz+prev.dz*(1-t)+q.dz*t;
    const mag=Math.hypot(a,b)||1,dx=a/mag,dz=b/mag;
    return {x:p.x+p.dx*p.d*t-dz*offset,z:p.z+p.dz*p.d*t+dx*offset,dx,dz,yaw:Math.atan2(dx,-dz),s};
  }
  function nearest(x,z){
    let best=Infinity,s=0,side=0;
    for(let i=0;i<n;i++){
      const p=segments[i],a=x-p.x,b=z-p.z;
      const u=clamp(a*p.dx+b*p.dz,0,p.d);
      const d=(a-u*p.dx)**2+(b-u*p.dz)**2;
      if(d<best){best=d;s=step*(i+u/p.d);side=b*p.dx-a*p.dz;}
    }
    const distance=Math.sqrt(best);
    return {...at(s),distance,offset:Math.sign(side)*distance,onRoad:distance<=width/2};
  }
  // Forward plane crossings in sequence. A respawn must call rebase, never award a gate.
  function progress(count=8){
    if(!Number.isInteger(count)||count<3||count>64)throw Error('Expected 3..64 gates');
    const gates=Array.from({length:count},(_,i)=>at(i*length/count));
    let prev;
    const state={gates,next:1,laps:0,crossings:0,
      reset(p=gates[0]){state.next=1;state.laps=0;state.crossings=0;state.rebase(p);},
      rebase(p){prev={x:p.x,z:p.z};},
      update(p){
        const g=gates[state.next],a=(prev.x-g.x)*g.dx+(prev.z-g.z)*g.dz,
          b=(p.x-g.x)*g.dx+(p.z-g.z)*g.dz;
        const before=prev;
        state.rebase(p);
        if(a>=0||b<0||Math.hypot(p.x-before.x,p.z-before.z)>5)return false;
        const f=a/(a-b),x=before.x+(p.x-before.x)*f,z=before.z+(p.z-before.z)*f;
        if(Math.abs((z-g.z)*g.dx-(x-g.x)*g.dz)>width/2)return false;
        if(!state.next)state.laps++;
        state.crossings++;
        state.next=(state.next+1)%count;
        return true;
      }};
    state.reset();
    return state;
  }
  // Look ahead by travel time, ease off before tight bends and use lane offsets.
  function pace(v,{speed=20,offset=0}={}){
    const p=nearest(v.x,v.z);
    const lead=clamp(6+Math.abs(v.speed)*.53,7,25);
    const q=at(p.s+lead,clamp(offset,-width*.35,width*.35)),r=at(p.s+lead*2);
    const target=Math.atan2(q.x-v.x,v.z-q.z);
    const signed=a=>Math.atan2(Math.sin(a),Math.cos(a));
    const error=signed(target-v.yaw);
    const bend=Math.abs(signed(r.yaw-p.yaw));
    const limit=Math.max(5,Math.min(speed,30/(1+bend*1.16),p.onRoad?80:10));
    return {turn:clamp(error*2.45-v.rate*.12,-1,1),gas:clamp((limit-v.speed)*.65,-1,1)};
  }
  return {length,width,at,nearest,progress,pace};
}
