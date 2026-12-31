// These two functions ship without the authoring tools. Keep them self-contained.
export function encounter(spec,c){
  const {goals,mode,hazards}=spec;
  const walk=mode==='walk',air=mode==='glide';
  const maxDistance=Math.max(...goals.map(g=>g.d))+3;
  const bag=c.player.items??=[];
  const index=c.local.index??0;
  const previous=c.local.position??goals[index-1];
  const state={index,x:previous?.x??0,d:previous?.d??0,h:previous?.h??6,
    lights:parseInt(goals[index]?.lights??'0',2),phase:'idle',phaseTick:0,near:false,
    elapsed:0,active:false,failed:'',cleared:index===goals.length,hits:0,tick:0,cooldown:0,bag};
  const target=()=>{
    const g=goals[state.index];
    if(!g)return null;
    return {...g,x:g.x+(g.kind==='strike'?1.25*Math.sin(state.tick/42):0)};
  };
  let held=0;
  function step(keys){
    const k=code=>Number(keys.has(code));
    if(state.cleared){
      if(k('Enter'))spec.next?c.travel(spec.next):c.restart();
      return;
    }
    if(k('KeyR')){state.retry=true;return;}
    if(state.failed)return;
    state.tick++;
    const buttons=k('Digit1')|k('Digit2')<<1|k('Digit3')<<2|k('Digit4')<<3;
    const tap=buttons&~held;
    held=buttons;
    state.near=false;
    const dx=k('ArrowRight')-k('ArrowLeft'),dy=k('ArrowUp')-k('ArrowDown');
    if(walk||dy>0)state.active=true;
    if(!state.active)return;
    // A restored checkpoint gives the player time to read the objective.
    const limit=goals[state.index].seconds;
    if(state.elapsed||!walk||dx||dy||k('Space')||tap)state.elapsed++;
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
    if(distance>(g.kind==='strike'||g.kind==='duel'?2.6:walk?1.2:2.65)){
      state.phase='idle';state.phaseTick=0;
      if(!walk)state.failed='Missed target';
      return;
    }
    state.near=true;
    if(g.needs&&!bag.includes(g.needs)){state.failed='Missing '+g.needs;return;}
    if(g.kind==='lanterns'){
      // Switches flip their lamp and immediate neighbours, from left to right.
      for(let i=0;i<4;i++)if(tap&(1<<i))state.lights^=[12,14,7,3][i];
      if(state.lights!==15)return;
    }
    if(g.kind==='duel'){
      if(state.phase==='idle'){state.phase='windup';state.phaseTick=0;}
      state.phaseTick++;
      if(state.phase==='windup'){
        if(state.phaseTick>=84){
          if(!k('ShiftLeft')&&!k('ShiftRight'))state.failed='Guard with Shift';
          else{state.phase='stunned';state.phaseTick=0;}
        }
        return;
      }
      if(state.phaseTick>90){state.phase='idle';return;}
      if(k('ShiftLeft')||k('ShiftRight')||!k('Space'))return;
      state.phase='idle';state.phaseTick=0;
      if(++state.hits<(g.hits??1))return;
    }
    if(['use','beacon','strike','house'].includes(g.kind)){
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
    state.lights=parseInt(goals[state.index]?.lights??'0',2);
    state.near=false;
    c.checkpoint();
  }
  return {state,step,target};
}

export function renderJourney({scene,camera,random,campaign:c,keyHint},s){
  const T=Studio.THREE,{state:p,step,target}=Studio.encounter(s,c);
  const air=s.mode==='glide',water=s.mode==='sail',walk=s.mode==='walk';
  const [sky,ground,leaf,stone]={
    blossom:[0xffd2af,0x669685,0xf297af,0x695978],
    cavern:[0x191940,0x2b3860,0x22f2db,0x504694],
    grove:[0xffe0a2,0x709653,0x166353,0x425465],
    alpine:[0x98dffa,0x528d98,0x236374,0x597697],
    coast:[0xffdea9,0x84a95d,0x187264,0x586481],
    harbor:[0xffb080,0x945537,0x244952,0x51495a],
    dusk:[0xf59d81,0x826179,0x413d62,0x58517a]
  }[s.biome];
  const night=s.biome==='cavern',spring=s.biome==='blossom';
  scene.background=new T.Color(sky);
  scene.fog=new T.Fog(sky,air?38:17,air?160:74);
  scene.add(new T.HemisphereLight(night?0x98d9ff:0xfff4da,night?0x9275fc:0xb2b4dd,night?1.25:1.7));
  const sun=new T.DirectionalLight(night?0x827bff:0xffdfb0,night?1.2:2.1);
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
  if(walk&&!pier)put('box',night?0x47558c:spring?0xf2be95:0xc5a373,0,-.04,-length/2,4,.06,length+30);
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
      if(night){
        put('orb',stone,k*16,h*.5,0,5,h,5,g);
        for(let j=0;j<3;j++){
          const crystal=put('gem',j===0?0x91faff:0x9264ff,k*(10+random()*3),1.2,random()*2,.44,1+random()*3,.62,g,false);
          crystal.rotation.z=k*(random()-.5);
        }
        put('cone',stone,k*10,12,0,3,5+random()*6,3,g).rotation.x=Math.PI;
        put('box',0x292649,0,16,0,36,5,4,g);
      }else if(spring){
        put('box',0x543144,x,h*.37,0,.52,h*.74,.52,g).rotation.z=k*.14;
        for(let j=0;j<4;j++){
          put('orb',[0xed729e,0xffb3c3,0xffd4dc,0xc95785][j],x-k*j,h*.7+j*.42,j%2,2.9,1.6,2.3,g);
        }
        put('orb',0x3c897a,k*(9+random()*3),.42,0,1.4,.8,1.4,g);
      }else if(!air&&!pier){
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
  const motes=[];
  if(night||spring){
    for(let i=0;i<85;i++){
      const dot=put(night?'orb':'gem',night?0x81fff1:0xffc4dc,0,0,0,.045,.095,.045,scene,false);
      motes.push({dot,x:random()*22-11,y:random()*9,z:random()*42});
    }
  }
  const avatar=group(),body=group(avatar);
  body.position.y=water?.5:0;
  let rig;
  if(s.hero){
    const animal=['fox','cat'].includes(s.hero);
    rig=Studio.character({style:s.hero,skeleton:animal?'quadruped':'biped',
      meshMode:s.hero==='robot'?'classic':'adventure',color:s.cloak,accent:'#ffd686',height:animal?1.4:1.97});
    body.add(rig.group);
  }else{
  put('box',0x233145,0,.6,0,.65,1.2,.45,body);
  put('box',0xffbd83,0,1.49,0,.64,.64,.62,body);
  put('orb',0x532f28,0,1.78,.02,.52,.34,.48,body);
  put('cone',s.cloak,0,.78,.19,.67,1.22,.37,body);
  put('box',s.cloak,0,1.22,0,.94,.24,.68,body);
  put('gem',0xffd453,0,.91,.52,.15,.23,.09,body,false);
  }
  if(night)avatar.add(new T.PointLight(0x8fdffe,28,12));
  put('orb',0x24203a,0,.005,0,.57,.012,.43,avatar,false);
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
    if(v.kind==='house'){
      const roof=v.building==='observatory'?0x264972:0xa84438;
      put('box',0xf2c17b,0,1.95,-4.4,5.8,3.95,4.3,g);
      for(const x of [-2.75,-.88,.88,2.75])put('box',0x57323a,x,1.95,-2.2,.16,4,.18,g);
      for(const x of [-1.84,1.84]){
        put('box',0x53323f,x,1.9,-2.14,1.3,1.45,.18,g);
        put('box',0xffdf8c,x,1.9,-2.03,1.1,1.22,.1,g,false);
        for(const [w,h] of [[.09,1.36],[1.17,.09]])put('box',0x543142,x,1.9,-1.95,w,h,.1,g);
      }
      put('box',0x211735,0,1.42,-2.14,1.75,2.84,.18,g);
      g.door=group(g);g.door.position.set(-.8,0,-2);
      put('box',0x624147,.8,1.4,0,1.62,2.8,.15,g.door);
      put('orb',color,1.36,1.4,.16,.13,.13,.13,g.door,false);
      put('box',0x633038,0,3.91,-4.4,6.6,.22,5,g);
      if(v.building==='observatory'){
        put('orb',roof,0,4,-4.4,3,2.6,2.7,g);
        put('circle',color,0,5.2,-4.4,2.65,2.65,2.65,g,false).rotation.x=1.57;
        put('gem',color,0,7,-4.4,.35,.75,.35,g,false);
      }else{
        put('cone',roof,0,5.13,-4.4,4.45,2.6,3.6,g).rotation.y=Math.PI/8;
        put('box',0x664340,1.8,5.1,-5,.6,2.5,.6,g);
      }
      if(v.building==='mill'){
        g.rotor=group(g);g.rotor.position.set(0,4.8,-1.48);
        for(let j=0;j<4;j++){
          const arm=group(g.rotor);arm.rotation.z=j*Math.PI/2;
          put('box',0x523544,0,1,0,.15,2.25,.14,arm);
          put('box',0xffedaf,.21,1.57,0,.5,1.26,.12,arm);
        }
      }
      put('circle',color,0,.05,0,1.25,1.25,1.25,g,false).rotation.x=Math.PI/2;
    }else if(v.kind==='lanterns'){
      g.bulbs=[];
      put('box',stone,0,.32,-1.8,5.9,.65,.96,g);
      for(let j=0;j<4;j++){
        const x=(j-1.5)*1.42;
        put('box',0x352744,x,1.2,-1.8,.16,1.7,.16,g);
        put('orb',0x261e36,x,2,-1.8,.63,.71,.63,g);
        g.bulbs.push(put('orb',color,x,2,-1.8,.66,.75,.66,g,false));
        put('cone',0x512849,x,2.8,-1.8,.73,.49,.73,g);
      }
      put('circle',color,0,.05,0,1.2,1.2,1.2,g,false).rotation.x=Math.PI/2;
    }else if(v.kind==='beacon'){
      for(let j=0;j<5;j++)put('box',j%2?0xbc453d:0xfff1d4,0,.64+j*1.28,-3,2.2,1.28,2.2,g);
      put('box',stone,0,6.5,-3,3,.35,3,g);
      put('cone',0x992d35,0,8.8,-3,2,1.4,2,g);
      put('circle',color,0,.05,0,1.22,1.22,1.22,g,false).rotation.x=Math.PI/2;
      g.lamp=put('orb',0xffda61,0,7.45,-3,1,1,1,g,false);
      g.light=new T.PointLight(0xffba4c,30,14);
      g.light.position.set(0,7.3,-1.8);g.add(g.light);
    }else if(v.kind==='strike'||v.kind==='duel'){
      if(v.kind==='duel'){
        g.warning=put('circle',0xff4421,0,.06,0,2.58,2.58,2.58,g,false);
        g.warning.rotation.x=Math.PI/2;
        g.stars=put('circle',0x78fff9,0,3.33,0,1,1,1,g,false);
        g.stars.rotation.x=Math.PI/2;
      }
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
  const touch=matchMedia('(pointer: coarse)').matches;
  const buttons=new Map();
  if(touch){
    hud.style.maxWidth='min(80vw,26rem)';hud.style.padding='8px 12px';
    const bar=document.createElement('nav');
    bar.setAttribute('aria-label','Journey actions');
    bar.style.cssText='position:fixed;right:max(3vw,env(safe-area-inset-right));bottom:max(5vh,env(safe-area-inset-bottom));display:flex;flex-wrap:wrap-reverse;justify-content:end;gap:5px;max-width:48vw;z-index:25';
    document.body.append(bar);
    for(const [code,label] of [['Space','Use'],['ShiftLeft','Guard'],['Enter','Continue'],['KeyR','Retry'],
      ...[1,2,3,4].map(i=>['Digit'+i,'Lamp '+i])]){
      const b=document.createElement('button');
      b.type='button';b.dataset.playerKey=code;b.textContent=label;
      b.style.cssText='background:#0a203be8;color:white;min-width:48px;min-height:46px;border:1px solid #ffc35e;border-radius:9px;padding:5px 10px;touch-action:none;user-select:none';
      buttons.set(code,b);bar.append(b);
    }
  }
  window.statusGame=()=>({...p,zone:s.id,target:target()});
  let last='',lastX=0,lastD=0;
  function draw(){
    const g=target(),y=air?p.h:0;
    avatar.position.set(p.x,y,-p.d);
    if(rig){
      const dx=p.x-lastX,dd=p.d-lastD;
      if(walk&&(dx||dd))body.rotation.y=Math.atan2(-dx,dd);
      rig.step(1/60,{forward:walk?Math.min(5,60*Math.hypot(dx,dd)):0,crouch:p.phase==='windup'});
      lastX=p.x;lastD=p.d;
    }else body.rotation.z=walk?.05*Math.sin(p.d*4):0;
    for(const {dot,x,y,z} of motes){
      dot.position.set(x+Math.sin(y+p.tick*.023),night?y*.55+.4*Math.cos(p.tick*.035+x):(y+9-p.tick*.019%9)%9,7-z-p.d);
      dot.rotation.z=x+p.tick*.04;
    }
    camera.position.set(p.x,y+(walk?10:air?3.1:6),-p.d+(walk?9:10));
    camera.lookAt(p.x,y+.6,-p.d-(walk?3:10));
    strips.forEach((strip,i)=>{
      const spacing=air?5:3;
      strip.position.z=-spacing*(i+36*Math.floor((p.d/spacing+30-i)/36));
    });
    markers.forEach((m,i)=>{
      m.visible=i>=p.index&&(i===p.index||!walk);
      if(m.door){
        m.visible=i===p.index||i<p.index&&p.d<s.goals[i].d+1;
        m.door.rotation.y=i<p.index?-1.5:0;
        if(m.rotor)m.rotor.rotation.z=p.tick*.014;
      }
      if(m.bulbs)m.bulbs.forEach((b,j)=>b.visible=!!(p.lights&(8>>j)));
      if(m.warning){
        m.warning.visible=p.phase==='windup';
        m.stars.visible=p.phase==='stunned';
        m.rotation.z=m.stars.visible?.28:0;
        m.position.y=m.warning.visible?.18*Math.sin(p.tick*.3):0;
      }
      if(m.lamp){
        m.visible=true;
        m.lamp.visible=m.light.visible=i<p.index;
      }
      if(i===p.index)m.position.x=g.x;
    });
    const dx=g?g.x-p.x:0,dy=air&&g?g.h-p.h:0;
    const hint=Math.abs(dx)>1?(dx<0?'Left':'Right'):Math.abs(dy)>1?(dy>0?'Climb':'Dive'):walk&&g&&p.d>g.d+1?'Back':'Ahead';
    let controls=!walk&&!p.active?'Up to start':hint+'  /  Arrows'+(['use','beacon','strike','house'].includes(g?.kind)?' + Space':'');
    if(g?.kind==='lanterns'&&p.near)controls='Light all four  /  Press 1, 2, 3 or 4\nEach flips itself and its neighbors\n'+[8,4,2,1].map((b,i)=>(i+1)+(p.lights&b?' ON':' off')).join('    ');
    if(p.phase==='windup')controls='Hold Shift to guard!';
    if(p.phase==='stunned')controls='Release Shift and press Space!';
    if(touch){
      const playing=!p.failed&&!p.cleared;
      const action=['use','beacon','strike','duel','house'].includes(g?.kind);
      for(const [key,b] of buttons){
        b.hidden=key==='Enter'?!p.cleared:key==='KeyR'?p.cleared:!playing||
          !(key==='Space'?action:key==='ShiftLeft'?g?.kind==='duel':g?.kind==='lanterns'&&p.near);
      }
      const use=buttons.get('Space');
      const label=['strike','duel'].includes(g?.kind)?'Strike':'Use';
      if(use.textContent!==label)use.textContent=label;
      controls=controls.replace('Up to start','Push stick up to start').replace('Arrows','Stick')
        .replace('Hold Shift','Hold Guard').replace('Release Shift','Release Guard')
        .replace('press Space','tap '+label).replace('+ Space','+ '+label).replace('Press 1','Tap lamp 1');
    }else controls=controls.replace('Space',keyHint('Space')).replace('Shift',keyHint('ShiftLeft'));
    const text=[s.game+'  /  '+s.title,p.failed?p.failed+'  /  '+(touch?'Tap Retry':keyHint('KeyR')+' to retry'):p.cleared?
      (s.next?'Chapter complete':'Victory')+'  /  '+(touch?'Tap Continue':keyHint('Enter')+(s.next?' to continue':' to replay')):
      (p.index+1)+'/'+s.goals.length+'  '+g.label+(['strike','duel'].includes(g.kind)?'  '+((g.hits??1)-p.hits)+' HP':''),
      !p.failed&&!p.cleared?controls:'',
      g?.seconds&&!p.failed?'Time left  /  '+Math.ceil(g.seconds-p.elapsed/60)+' s':'',
      p.bag.length?'Inventory  /  '+p.bag.join(', '):''].filter(Boolean).join('\n');
    if(last!==text)hud.textContent=last=text;
  }
  draw();
  return (dt,keys)=>{
    if(touch){
      keys=new Set(keys);
      for(const [code,arrow] of [['KeyA','ArrowLeft'],['KeyD','ArrowRight'],['KeyW','ArrowUp'],['KeyS','ArrowDown']])
        if(keys.has(code))keys.add(arrow);
    }
    step(keys);if(p.retry){location.reload();return;}draw();
  };
}
