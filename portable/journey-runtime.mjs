// These two functions ship without the authoring tools. Keep them self-contained.
export function encounter(spec,c){
  const {goals,mode,hazards}=spec;
  const walk=mode==='walk',air=mode==='glide';
  const maxDistance=Math.max(...goals.map(g=>g.d))+3;
  const bag=c.player.items??=[];
  const index=c.local.index??0;
  const previous=c.local.position??goals[index-1];
  const state={index,x:previous?.x??0,d:previous?.d??0,h:previous?.h??6,
    elapsed:0,active:false,failed:'',cleared:index===goals.length,hits:0,tick:0,cooldown:0,bag};
  const target=()=>{
    const g=goals[state.index];
    if(!g)return null;
    return {...g,x:g.x+(g.kind==='strike'?1.25*Math.sin(state.tick/42):0)};
  };
  function step(keys){
    const k=code=>Number(keys.has(code));
    if(state.cleared){
      if(k('Enter'))spec.next?c.travel(spec.next):c.restart();
      return;
    }
    if(k('KeyR')){state.retry=true;return;}
    if(state.failed)return;
    state.tick++;
    const dx=k('ArrowRight')-k('ArrowLeft'),dy=k('ArrowUp')-k('ArrowDown');
    if(walk||dy>0)state.active=true;
    if(!state.active)return;
    // A restored checkpoint gives the player time to read the objective.
    const limit=goals[state.index].seconds;
    if(state.elapsed||!walk||dx||dy||k('Space'))state.elapsed++;
    if(limit&&state.elapsed>limit*60){state.failed='Time expired';return;}
    const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
    state.x=clamp(state.x+dx*(walk?.08:.14),-9,9);
    if(air)state.h=clamp(state.h+dy*.14,2,14);
    state.d=clamp(state.d+(walk?dy*.08:air?.13:dy<0?.06:.11),0,maxDistance);
    if(hazards.some(p=>Math.hypot(p.x-state.x,p.d-state.d)<1.55)){
      state.failed='Collision';return;
    }
    const g=target(),distance=Math.hypot(state.x-g.x,walk?state.d-g.d:air?state.h-g.h:0);
    if(!walk&&state.d<g.d)return;
    if(distance>(g.kind==='strike'?2.6:walk?1.2:2.65)){
      if(!walk)state.failed='Missed target';
      return;
    }
    if(g.needs&&!bag.includes(g.needs)){state.failed='Missing '+g.needs;return;}
    if(['use','beacon','strike'].includes(g.kind)){
      if(!k('Space')||state.tick<state.cooldown)return;
      state.cooldown=state.tick+20;
      if(++state.hits<(g.hits??1))return;
    }
    if(g.consume)bag.splice(bag.indexOf(g.needs),1);
    state.elapsed=0;
    if(g.gives&&!bag.includes(g.gives))bag.push(g.gives);
    state.hits=0;
    c.local.position={x:state.x,h:state.h,d:state.d};
    c.local.index=++state.index;
    state.cleared=state.index===goals.length;
    c.checkpoint();
  }
  return {state,step,target};
}

export function renderJourney({scene,camera,random,campaign:c},s){
  const T=Studio.THREE,{state:p,step,target}=Studio.encounter(s,c);
  const air=s.mode==='glide',water=s.mode==='sail',walk=s.mode==='walk';
  const [sky,ground,leaf,stone]={
    grove:[0xffe0a2,0x709653,0x166353,0x425465],
    alpine:[0x98dffa,0x528d98,0x236374,0x597697],
    coast:[0xffdea9,0x84a95d,0x187264,0x586481],
    harbor:[0xffb080,0x945537,0x244952,0x51495a],
    dusk:[0xf59d81,0x826179,0x413d62,0x58517a]
  }[s.biome];
  scene.background=new T.Color(sky);
  scene.fog=new T.Fog(sky,air?38:17,air?160:74);
  scene.add(new T.HemisphereLight(0xfff4da,0xb2b4dd,1.7));
  const sun=new T.DirectionalLight(0xffdfb0,2.1);
  sun.position.set(-9,13,5);scene.add(sun);
  const shapes={box:new T.BoxGeometry(),cone:new T.ConeGeometry(1,1,7),
    gem:new T.OctahedronGeometry(),orb:new T.IcosahedronGeometry(1,1),
    circle:new T.TorusGeometry(1,.065,8,40)};
  const mats=new Map();
  function put(kind,color,x,y,z,w,h=w,d=w,parent=scene,lit=true){
    const key=color+':'+lit;
    if(!mats.has(key))mats.set(key,lit?new T.MeshStandardMaterial({color}):new T.MeshBasicMaterial({color}));
    const mesh=new T.Mesh(shapes[kind],mats.get(key));
    mesh.scale.set(w,h,d);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  const group=(parent=scene)=>{const g=new T.Group();parent.add(g);return g;};
  const length=Math.max(...s.goals.map(g=>g.d))+100;
  if(!(walk&&s.biome==='harbor'))put('box',water||air?0x168da2:ground,0,air?-15:-.55,-length/2,180,1,length+60);
  const pier=walk&&s.biome==='harbor';
  if(pier){
    put('box',0x197c90,0,-1,-length/2,180,.8,length+60);
    put('orb',0xffdb7c,16,8,-42,5,5,5,scene,false);
  }
  if(walk&&!pier)put('box',0xc5a373,0,-.04,-length/2,4,.06,length+30);
  if(water)for(const k of [-1,1])put('box',ground,k*31,0,-length/2,42,1,length+60);
  // Recycle a fixed set of scenery strips even on long courses.
  const strips=[];
  for(let i=0;i<36;i++){
    const g=group();strips.push(g);
    if(pier){
      for(let j=0;j<3;j++)put('box',j===1?0xb87148:0xc78656,0,-.15,j,20,.3,.98,g);
      for(const side of [-1,1]){
        put('box',0x573427,side*9.8,.36,0,.32,2,.32,g);
        put('orb',0xffcc58,side*9.8,1.4,0,.21,.28,.21,g,false);
        put('box',0xffce92,side*(12+random()*14),-.57,0,random()*3,.03,.16,g);
        if(i%4===0){
          const x=side*(13+random()*4);
          put('box',0x593036,x,-.4,0,2,1,5,g);
          put('box',0x593036,x,2,0,.14,5,.14,g);
          put('cone',0xffefd1,x,2,0,1,4,1.7,g);
        }
      }
    }
    for(const k of [-1,1]){
      const x=k*(11+random()*6),h=3+random()*8;
      if(!air&&!pier){
        put('box',0x624033,x,h*.22,0,.45,h*.44,.45,g);
        for(let j=0;j<3;j++)put('cone',j===2?0x479574:leaf,x,h*(.48+j*.21),0,h*(.33-j*.06),h*.61,h*(.33-j*.06),g);
        put('orb',stone,k*(10+random()*2),.3,-1,1.3,1,1.4,g);
      }
      const height=h*3;
      put('cone',stone,k*36,height/2-6,0,16,height,16,g);
      if(air||s.biome==='alpine')put('cone',0xfff6e7,k*36,height*.9-6,0,3.5,height*.22,3.5,g);
      if(air)put('orb',0xffffff,k*(14+random()*15),random()*16,-1,6,1.3,3,g);
      else if(water)put('box',0xa4f6ef,k*random()*9,-.025,0,.9,.025,.14,g);
      else if(!pier)for(let j=0;j<3;j++)put('gem',j===0?0xffba4a:0xfff3cf,k*(3+random()*6),.18,random()*3,.12,.27,.12,g);
    }
  }
  const avatar=group(),body=group(avatar);
  body.position.y=water?.5:0;
  put('box',0x233145,0,.6,0,.65,1.2,.45,body);
  put('box',0xffbd83,0,1.49,0,.64,.64,.62,body);
  put('orb',0x532f28,0,1.78,.02,.52,.34,.48,body);
  put('cone',s.cloak,0,.78,.19,.67,1.22,.37,body);
  put('box',s.cloak,0,1.22,0,.94,.24,.68,body);
  put('gem',0xffd453,0,.91,.52,.15,.23,.09,body,false);
  for(const k of [-1,1]){
    if(air){
      put('box',s.cloak,k*1.6,2.2,.1,3.4,.12,1.6,avatar).rotation.y=-k*.24;
      put('box',0xffdf91,k*2.5,2.21,.36,.36,.15,1.65,avatar).rotation.y=-k*.24;
      put('box',0x483129,k*.65,1.6,0,.08,1.5,.08,avatar).rotation.z=-k*.5;
    }
    if(water)put('box',0xf2aa55,k*.95,.55,0,.18,.55,4,avatar);
  }
  if(water)put('box',0x84472a,0,.2,0,2,.55,4.2,avatar);
  const markers=s.goals.map((v,i)=>{
    const g=group(),color=v.color??0xffcd49;
    g.position.set(v.x,air?v.h:0,-v.d);
    if(v.kind==='beacon'){
      for(let j=0;j<5;j++)put('box',j%2?0xbc453d:0xfff1d4,0,.64+j*1.28,-3,2.2,1.28,2.2,g);
      put('box',stone,0,6.5,-3,3,.35,3,g);
      put('cone',0x992d35,0,8.8,-3,2,1.4,2,g);
      put('circle',color,0,.05,0,1.22,1.22,1.22,g,false).rotation.x=Math.PI/2;
      g.lamp=put('orb',0xffda61,0,7.45,-3,1,1,1,g,false);
      g.light=new T.PointLight(0xffba4c,30,14);
      g.light.position.set(0,7.3,-1.8);g.add(g.light);
    }else if(v.kind==='strike'){
      put('orb',color,0,1.45,0,1.1,1.36,.9,g);
      for(const k of [-1,1]){
        put('cone',0xffeace,k*.68,2.65,0,.26,.94,.27,g);
        put('orb',0xff432b,k*.35,1.8,.83,.16,.11,.09,g,false);
        put('box',stone,k*1.15,1,0,.48,1.4,.65,g);
      }
    }else if(air||v.kind==='gate'||v.kind==='ring'){
      put('circle',color,0,air?0:1.6,0,3.1,3.1,3.1,g,false);
      if(!air)for(const k of [-1,1])put('box',stone,3.4*k,2,0,.8,5,.9,g);
    }else{
      put('circle',color,0,.05,0,1.22,1.22,1.22,g,false).rotation.x=Math.PI/2;
      put('gem',color,0,1.2,0,.44,.8,.44,g,false);
    }
    return g;
  });
  for(const v of s.hazards){
    put('orb',stone,v.x,.36,-v.d,1.35,1.5,1.35);
    put('cone',0xff5938,v.x,2,-v.d,.42,1,.42);
  }
  const hud=document.createElement('div');
  hud.style.cssText='position:fixed;left:3%;top:5%;max-width:42vw;background:#0a203be8;color:white;padding:16px 21px;border-left:4px solid #ffc35e;border-radius:6px;white-space:pre-line;font:600 clamp(12px,1.3vw,19px)/1.55 system-ui;pointer-events:none';
  document.body.append(hud);
  window.statusGame=()=>({...p,zone:s.id,target:target()});
  let last='';
  function draw(){
    const g=target(),y=air?p.h:0;
    avatar.position.set(p.x,y,-p.d);
    body.rotation.z=walk?.05*Math.sin(p.d*4):0;
    camera.position.set(p.x,y+(walk?10:air?3.1:6),-p.d+(walk?9:10));
    camera.lookAt(p.x,y+.6,-p.d-(walk?3:10));
    strips.forEach((strip,i)=>{
      const spacing=air?5:3;
      strip.position.z=-spacing*(i+36*Math.floor((p.d/spacing+30-i)/36));
    });
    markers.forEach((m,i)=>{
      m.visible=i>=p.index&&(i===p.index||!walk);
      if(m.lamp){
        m.visible=true;
        m.lamp.visible=m.light.visible=i<p.index;
      }
      if(i===p.index)m.position.x=g.x;
    });
    const dx=g?g.x-p.x:0,dy=air&&g?g.h-p.h:0;
    const hint=Math.abs(dx)>1?(dx<0?'Left':'Right'):Math.abs(dy)>1?(dy>0?'Climb':'Dive'):walk&&g&&p.d>g.d+1?'Back':'Ahead';
    const text=[s.game+'  /  '+s.title,p.failed?p.failed+'  /  R to retry':p.cleared?
      (s.next?'Chapter complete  /  Enter to continue':'Victory  /  Enter to replay'):
      (p.index+1)+'/'+s.goals.length+'  '+g.label+(g.kind==='strike'?'  '+((g.hits??1)-p.hits)+' HP':''),
      !p.failed&&!p.cleared?(!walk&&!p.active?'Up to start':hint+'  /  Arrows'+(g.kind==='use'||g.kind==='beacon'||g.kind==='strike'?' + Space':'')):'',
      g?.seconds&&!p.failed?'Time left  /  '+Math.ceil(g.seconds-p.elapsed/60)+' s':'',
      p.bag.length?'Inventory  /  '+p.bag.join(', '):''].filter(Boolean).join('\n');
    if(last!==text)hud.textContent=last=text;
  }
  draw();
  return (dt,keys)=>{step(keys);if(p.retry){location.reload();return;}draw();};
}
