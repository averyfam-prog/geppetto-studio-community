import {archipelago,regions} from './archipelago.js';
import {systems} from './systems.js';
import * as T from 'three/webgpu';
import {voyageSaves} from './saves.js';
import {sailingShip,harbor} from './maritime.js';

export function exchange(ports,goods,capacity=8,startingGold=100){
  for(const list of [ports,goods]){
    if(!Array.isArray(list)||list.length<2||list.length>5||new Set(list).size!==list.length||
      list.some(x=>typeof x!=='string'||!x.trim()))throw Error('Expected 2-5 distinct names');
  }
  if(!Number.isInteger(capacity)||capacity<1)throw Error('Expected positive capacity');
  if(!Number.isSafeInteger(startingGold)||startingGold<0)throw Error('Expected nonnegative starting gold');
  let gold=startingGold;
  const cargo=goods.map(()=>0);
  const used=()=>cargo.reduce((a,b)=>a+b,0);
  function price(port,i){
    if(!Number.isInteger(port)||!Number.isInteger(i)||!ports[port]||!goods[i])throw Error('Unknown market');
    return 12+i*3+((port+i)%ports.length)*10;
  }
  function trade(port,i,count){
    const cost=price(port,i)*count;
    if(!Number.isInteger(count)||count===0||used()+count>capacity||gold<cost||cargo[i]+count<0)return false;
    gold-=cost;cargo[i]+=count;return true;
  }
  return {price,trade,used,capacity,cargo,get gold(){return gold;},
    restore(state){
      if(!Number.isSafeInteger(state.gold)||state.gold<0||!Array.isArray(state.cargo)||state.cargo.length!==cargo.length||
        state.cargo.some(x=>!Number.isSafeInteger(x)||x<0)||state.cargo.reduce((a,b)=>a+b,0)>capacity)
        throw Error('Invalid balance or cargo');
      gold=state.gold;cargo.splice(0,cargo.length,...state.cargo);
    },reset(){cargo.fill(0);gold=startingGold;}};
}
export function inReach(point,a,b,radius){
  const x=b.x-a.x,z=b.z-a.z;
  const t=Math.min(1,Math.max(0,((point.x-a.x)*x+(point.z-a.z)*z)/(x*x+z*z||1)));
  return Math.hypot(point.x-a.x-t*x,point.z-a.z-t*z)<=radius;
}

export function voyageHUD(title,action){
  const root=document.createElement('section');
  root.style.cssText='position:fixed;inset:0;pointer-events:none;color:#fff2da;z-index:5;font:500 clamp(12px,1.25vw,17px)/1.42 system-ui';
  document.body.append(root);
  function panel(css){
    const el=document.createElement('div');root.append(el);
    el.style.cssText='position:absolute;padding:.68em 1em;border:1px solid #e5be786b;border-radius:9px;background:#081b27e8;white-space:pre-line;'+css;
    return el;
  }
  function button(parent,label,cmd){
    const b=document.createElement('button');b.type='button';b.textContent=label;
    b.style.cssText='pointer-events:auto;cursor:pointer;border:1px solid #e3bc73;border-radius:6px;padding:.57em .86em;color:#ffebc3;background:#173041;font:inherit;margin:.18em;min-height:36px';
    b.dataset.action=cmd;
    b.onclick=()=>{b.blur();action(cmd);};parent.append(b);return b;
  }
  const info=panel('top:2%;left:2%;max-width:58%;');
  const chart=document.createElement('canvas');chart.width=chart.height=240;
  chart.style.cssText='position:absolute;right:2%;top:56px;width:min(25vw,21vh,156px)';
  root.append(chart);
  const nav=panel('bottom:3%;right:2%;text-align:center;width:max-content;max-width:65vw');
  // Match the player stick diameter and its 4vw left inset, even with extra actions.
  if(window.matchMedia?.('(pointer: coarse)').matches){
    nav.style.boxSizing='border-box';
    nav.style.maxWidth='calc(92vw - clamp(78px,25vh,126px) - env(safe-area-inset-right))';
    nav.style.right='max(2%, env(safe-area-inset-right))';
    nav.style.bottom='max(3%, env(safe-area-inset-bottom))';
    nav.style.padding='.4em';
  }
  const prompt=button(nav,'','use'),market=button(nav,'Trade','market');
  const reset=button(nav,'Restart','reset');
  reset.title='Start a new voyage';
  const shop=panel('left:50%;top:50%;transform:translate(-50%,-50%);min-width:min(82vw,24em);max-height:75vh;overflow:auto;pointer-events:auto');
  shop.hidden=true;
  const banner=panel('top:7%;left:50%;transform:translateX(-50%);text-align:center;font:clamp(20px,3vw,42px) Georgia;letter-spacing:.05em');
  banner.textContent=title;
  const begin=button(banner,'Begin voyage','use');begin.style.cssText+=';display:block;margin:1em auto 0;font:15px system-ui';
  const ctx=chart.getContext('2d');
  function compass(x,z,yaw){
    ctx.clearRect(0,0,240,240);ctx.save();ctx.translate(120,120);
    ctx.fillStyle='#0a2032cc';ctx.strokeStyle='#efd29c';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(0,0,113,0,7);ctx.fill();ctx.stroke();
    ctx.font='bold 19px Georgia';ctx.textAlign='center';ctx.fillStyle='#ffe1a8';
    ctx.fillText('N',0,-88);ctx.fillText('S',0,101);ctx.fillText('W',-92,7);ctx.fillText('E',92,7);
    const scale=84/Math.max(195,Math.hypot(x,z-125));
    ctx.fillStyle='#d7aa67';ctx.fillRect(-20,-87*scale,40,8);
    ctx.strokeStyle='#f8dfb9';ctx.setLineDash([4,5]);ctx.beginPath();ctx.moveTo(0,-87*scale);
    ctx.translate(x*scale,(z-125)*scale);ctx.lineTo(0,0);ctx.stroke();
    ctx.rotate(yaw);ctx.fillStyle='#7ff2e0';ctx.beginPath();ctx.moveTo(0,-17);
    ctx.lineTo(10,12);ctx.lineTo(0,7);ctx.lineTo(-10,12);ctx.fill();ctx.restore();
  }
  return {dispose:()=>root.remove(),info,nav,shop,prompt,market,button,compass,chart,banner};
}

export function sail(state,input,dt){
  let {yaw,speed,x,z}=state;
  yaw+=dt*1.45*Math.max(-1,Math.min(1,input.steer+input.right));
  speed+=(input.forward*(input.forward>0?17:8)-speed)*(1-Math.exp(-dt*2));
  return {yaw,speed,x:x+Math.sin(yaw)*speed*dt,z:z-Math.cos(yaw)*speed*dt};
}
export function voyageCamera(camera,{x,z,yaw}){
  camera.position.set(x-18*Math.sin(yaw)+5*Math.cos(yaw),9,z+18*Math.cos(yaw)+5*Math.sin(yaw));
  camera.lookAt(x+12*Math.sin(yaw),2,z-12*Math.cos(yaw));
}
export function voyage(options={}){
  return window.Studio.start(ctx=>mountVoyage(ctx,options),{style:'cinematic',controls:{preset:'player',arrows:true,buttons:[]}});
}

export function voyageTransition(camera,lastEye,lastRotation,remaining){
  if(remaining<=0)return 0;
  camera.position.lerp(lastEye,.84*remaining/36);
  camera.quaternion.slerp(lastRotation,.84*remaining/36);
  return remaining-1;
}

export function voyageDock({chart,x,z,yaw,speed,destination,canLand}){
  const site=chart?.nearest(x,z);
  const eligible=site?site.distance(x,z)<=site.radius:Math.hypot(x,z-41)<23;
  return canLand?canLand({x,z,yaw,speed,eligible,site},destination):eligible;
}

export function mountVoyage(ctx,{title='Salt Passage',ports=['Amber Bay','Cape Rose'],goods=['Tea','Linen'],
  captain='Morgan',goal=360,flag='#892739',mood='sunset',economy={},ocean={},saveIdentity,
  soundscape=false,quest,setup,createExchange=exchange,docking=voyageDock,transitionCamera=voyageTransition,onMode,environment,materials,layout,decorate,hud=voyageHUD,steer=sail,follow=voyageCamera,marketView,route,canBoard,canLand,
  createShip=sailingShip,createPort=harbor}={}){
  const S=window.Studio,ledger=createExchange(ports,goods,economy.capacity,economy.startingGold);
  const {scene,camera,seed,keyHint=k=>k.replace('Key','')}=ctx;
  const sea=window.Assets.make('open-ocean',seed,{swell:.035,ripples:1.25,foam:1.3,
    reflection:.85,clarity:.6,shallow:'#387580',deep:'#132d48'});
  const water=sea.userData;
  water.fit({width:640,length:640,units:6,level:-1.35});
  water.configure({wavelength:2.6,heading:234,foamWidth:.16,glint:.7,sunlight:'#ffd4a0'});
  const bottom=new T.Mesh(new T.PlaneGeometry(650,650),new T.MeshBasicMaterial({color:0x10394b}));
  bottom.rotation.x=-Math.PI/2;bottom.position.y=-14;scene.add(bottom);
  const wake=window.Assets.make('boat-wake',seed+1,{spread:3,length:12,width:.76});
  const ship=createShip({seed,flag,materials}),coast=new T.Group();
  const kinds=['inn','smithy','cottage','hall'];
  const colors=[0x973734,0x245e98,0x257865,0x704067,0x926321];
  const makeTown=i=>S.village({seed,landscape:false,rows:3,residents:8,kinds,
    architecture:i?Object.fromEntries(kinds.map(k=>[k,{trim:colors[i]}])):{}});
  const town=makeTown(0);
  const sky=new T.Mesh(new T.SphereGeometry(650,48,24),new T.MeshBasicMaterial({side:T.BackSide}));
  sky.userData.studioSky='coast';sky.renderOrder=-100;
  scene.add(sky);
  const portsArt=new Map();
  const chart=layout?archipelago(ports,layout):null;
  const view=camera.clone(),lastEye=camera.position.clone(),lastRotation=camera.quaternion.clone();
  let transition=0;
  const islands=chart&&regions(scene,chart.sites,(site,i,near)=>{
    const root=createPort({materials:near?materials:null,distant:!near,seed:seed+i*59,roof:[0x824630,0x334d67,0x357368,0x8a3847,0x795944][i]});
    if(!near){
      // Reuse the actual skyline and omit lit details and the walkable street at distance.
      for(const child of root.children)if(child.userData.lantern)child.visible=false;
    }
    decorate?.(root,site,i,near);
    return root;
  },{blendTicks:24});
  if(chart){
    const span=Math.max(640,...chart.sites.map(s=>2*Math.max(Math.abs(s.x),Math.abs(s.z))+420));
    water.fit({width:span,length:span,units:6,level:-1.35});
    bottom.scale.setScalar(span/650);
  }
  const bunting=new T.MeshStandardMaterial({side:T.DoubleSide});
  for(const s of [-1,1])for(let i=0;i<4;i++){
    const flag=new T.Mesh(new T.PlaneGeometry(.86,1.62),bunting);
    flag.position.set(s*4.33,2.35,17-14*i);coast.add(flag);
    const pole=new T.Mesh(new T.CylinderGeometry(.05,.078,3.36,6),new T.MeshStandardMaterial({color:0x482921}));
    pole.position.set(s*4.76,1.68,17-14*i);coast.add(pole);
  }
  // Keep the same street plan for collision. Settlements retain separate residents and finishes.
  const towns=new Map([[ports[0],town]]);
  function settlement(i){
    if(!chart)return town;
    const id=ports[i];
    if(!towns.has(id)){
      const district=makeTown(i);
      towns.set(id,district);
      islands.groups[i].near.add(district.group);
    }
    return towns.get(id);
  }
  if(chart)islands.groups[0].near.add(town.group);
  else coast.add(town.group);
  function population(){
    return [...towns].map(([id,t])=>[id,t.people.map(person=>person.snapshot())]);
  }
  function validatePeople(data){
    if(!Array.isArray(data)||data.length>ports.length||new Set(data.map(pair=>pair?.[0])).size!==data.length||
      !data.every(pair=>Array.isArray(pair)&&ports.includes(pair[0])&&(chart||pair[0]===ports[0])&&
        Array.isArray(pair[1])&&pair[1].length===town.people.length&&pair[1].every((s,i)=>town.people[i].validate(s))))
      throw Error('Incompatible settlement');
    return data;
  }
  function restorePeople(data=[]){
    for(const t of towns.values())t.reset();
    for(const [id,list] of data){
      const t=settlement(ports.indexOf(id));
      list.forEach((state,i)=>t.people[i].restore(state));
    }
  }
  function dress(index){
    if(chart){
      const site=chart.sites[index];
      coast.position.set(site.x,0,site.z);coast.rotation.y=site.angle;
      return;
    }
    if(!portsArt.has(index))portsArt.set(index,createPort({materials,seed:seed+index*59,roof:[0x824630,0x334d67,0x357368,0x8a3847,0x795944][index]}));
    for(const [id,g] of portsArt)if(id!==index)coast.remove(g);
    coast.add(portsArt.get(index));
    bunting.color.setHex(colors[index]);
  }
  const sunlight=new T.DirectionalLight(mood==='dawn'?0xffcdad:0xffdfb0,mood==='daylight'?2.3:1.35);
  sunlight.position.set(-40,34,27);
  scene.add(sea,ship,wake,coast,new T.HemisphereLight(0xffead3,0x7b7990,mood==='daylight'?2.1:1.32),sunlight);
  scene.fog=new T.FogExp2(0xe5b897,.0038);
  const weather=environment?S.environment(ctx,{coastal:true,...environment}):null;
  if(weather)water.tune({deep:"#092f3d",shallow:"#2b797a",ripples:weather.settings.roughness*2,reflection:1-weather.settings.roughness*.3});
  const merchant=S.villager({seed:seed+77,trade:'merchant',x:1.8,z:23.5,yaw:Math.PI});
  coast.add(merchant.group);
  const bounds=town.playerOptions();
  for(const s of [-1,1])for(let i=0;i<4;i++)
    bounds.solids.push({x:s*4.76,z:17-14*i,w:.16,d:.16,bottom:0,top:3.36});
  const hero=S.player({...bounds,worldRadius:65,walk:4.5,run:7,
    character:{skeleton:'biped',style:'explorer',meshMode:'adventure'}});
  scene.add(hero.group);
  const p=hero.group.position;
  let port=0,mode='intro',prev=new Set(),orders=[],x=0,z=0,yaw=0,speed=0,visited=0;
  const order=cmd=>orders.push(cmd);
  const ui=hud(title,order);
  if(ui.chart){
    ui.chart.setAttribute('role','img');
    ui.chart.setAttribute('aria-label','Nautical chart');
  }
  const audio=soundscape?window.Assets.sound:null;
  let stride=0;
  function musicScene(){
    audio?.mood(reader?.paused||!ui.shop.hidden?'dialogue':mode==='sea'?'sea':'harbor');
  }
  const parts=systems(seed,{...ctx,ledger,hero,ship,water,town,coast,ui,order});
  const story=quest?S.journal(parts,{optionalSave:true,...quest}):null;
  const reader=quest?S.ui(ctx.actions):null;
  const dialogue=story?.bind(ctx.actions,reader,{touch:false});
  if(story){
    for(const [label,key] of [['Talk','KeyY'],['Journal','KeyJ'],['Inventory','KeyI']]){
      const button=ui.button(ui.nav,label,label.toLowerCase());
      button.title=label+' ('+keyHint(key)+')';
    }
  }
  const log=saveIdentity?voyageSaves(saveIdentity,ports,goods,ledger.capacity,
    ()=>({population:population(),pose:mode==='sea'?{mode,x,y:0,z,yaw,speed}:{mode,x:p.x,y:p.y,z:p.z,yaw:hero.group.rotation.y,speed:0},
      port:ports[port],visited,gold:ledger.gold,goods,cargo:ledger.cargo,...(parts.size?{systems:parts.snapshot()}:{})}),
    state=>orders.push({load:state}),parts.validate,validatePeople):null;
  const saves=log?ui.button(ui.nav,'Saves','saves'):null;
  const contact=new T.Mesh(new T.CircleGeometry(.45,24),new T.MeshBasicMaterial({
    color:0x150f20,transparent:true,opacity:.34,depthWrite:false}));
  contact.rotation.x=-Math.PI/2;scene.add(contact);
  ui.shop.style.zIndex='33';
  if(chart){
    coast.add(hero.group,contact);
    const toggle=ui.button(ui.nav,'Map','map');
    toggle.dataset.chartToggle='';
    toggle.setAttribute('aria-pressed','false');
    ui.chart.style.pointerEvents='none';
  }
  let fullMap=false;
  const next=()=>{
    const destination=route?route(port,ports):(port+1)%ports.length;
    if(!Number.isInteger(destination)||destination<0||destination>=ports.length)throw Error('Invalid destination index');
    return destination;
  };
  function setMode(value){
    if(parts.size)parts.emit('mode',{from:mode,to:value,port:ports[port]});
    if(chart&&mode!=='intro')transition=36;
    if(chart)coast.userData.location=port;
    const from=mode;
    mode=value;ui.shop.hidden=true;
    stride=0;
    settlement(port);
    const sailing=mode==='sea';
    dress(sailing&&!chart?next():port);
    coast.visible=!chart||!sailing;
    hero.group.visible=mode==='port';ship.userData.sails(sailing);wake.visible=sailing;
    wake.userData.reset();
    water.tune({swell:sailing?(ocean.swell??.105):.035,foam:sailing?(ocean.foam??1.95):1.3});
    speed=0;yaw=0;x=sailing?0:-4.65;z=sailing?214:38;
    if(chart){
      const site=chart.sites[port];
      x=site.berth.x;z=site.berth.z;yaw=site.heading;
    }
    if(!sailing){hero.reset();p.set(0,.04,38);}
    musicScene();
    onMode?.({from,mode,port:ports[port],ship,hero,ui});
    ui.banner.hidden=mode!=='intro';
    ui.chart.hidden=!sailing;ui.nav.hidden=mode==='intro';ui.info.hidden=mode==='intro';

  }
  function market(){
    (marketView??voyageMarket)({ui,ledger,ports,goods,port,next});
  }
  setup?.({...ctx,parts,story,ledger,hero,ship,water,town,towns,settlement,coast,ui,order,ports,goods,chart,islands});
  setMode('intro');
  const touch=window.matchMedia?.('(pointer: coarse)').matches;
  const arrows=['ArrowUp','ArrowLeft','ArrowRight'].map((key,i)=>{
    const hint=keyHint(key);
    return hint===key?['\u2191','\u2190','\u2192'][i]:hint;
  });
  const update=(dt,keys,tick)=>{
    if(audio){
      const mood=reader?.paused||!ui.shop.hidden?'dialogue':mode==='sea'?'sea':'harbor';
      if(audio.status().scene!==mood)musicScene();
    }
    if(log?.active()||reader?.paused)return;
    if(chart){lastEye.copy(camera.position);lastRotation.copy(camera.quaternion)}
    const pressed=k=>keys.has(k)&&!prev.has(k);
    if(pressed('KeyR'))orders.push('reset');
    if(story&&ui.shop.hidden&&mode!=='intro'){
      if(pressed('KeyJ'))orders.push('journal');
      if(pressed('KeyI'))orders.push('inventory');
      if(pressed('KeyY'))orders.push('talk');
    }
    if(pressed('Space')||pressed('Enter')||pressed('KeyF'))orders.push('use');
    if(pressed('KeyT')||pressed('Escape')&&!ui.shop.hidden)orders.push('market');
    if(chart&&pressed('KeyM'))orders.push('map');
    const board=()=>canBoard?canBoard(p,port):inReach(p,{x:0,z:30},{x:0,z:45},2.25);
    const arrival=()=>chart?.nearest(x,z);
    const land=()=>docking({chart,x,z,yaw,speed,destination:chart?chart.sites.indexOf(arrival()):next(),canLand});
    for(const cmd of orders){
      if(story&&['talk','journal','inventory'].includes(cmd)){
        if(cmd==='talk'){
          if(!dialogue.talk(quest.start))reader.show('Talk',['No news yet']);
        }else story.show(reader,cmd==='journal'?'Journal':'Inventory');
        orders=[];prev=new Set(keys);return;
      }
      if(cmd==='map'&&chart){
        fullMap=!fullMap;
        ui.chart.width=ui.chart.height=fullMap?520:240;
        ui.chart.style.width=fullMap?'min(72vw,62vh)':'min(25vw,21vh,156px)';
        ui.nav.querySelector('[data-chart-toggle]')?.setAttribute('aria-pressed',String(fullMap));
        continue;
      }
      if(cmd.load){
        const {pose}=cmd.load;
        ledger.restore(cmd.load);port=ports.indexOf(cmd.load.port);visited=cmd.load.visited;
        setMode(pose?.mode??'port');
        if(pose?.mode==='sea')({x,z,yaw,speed}=pose);
        else if(pose){p.set(pose.x,pose.y,pose.z);hero.group.rotation.y=pose.yaw}
        restorePeople(cmd.load.population);
        transition=0;
        parts.restore(cmd.load.systems);
        break;
      }
      if(cmd==='saves'&&mode!=='intro'&&log){
        ctx.actions?.clearPending();orders=[];prev=new Set(keys);log.open();return;
      }
      if(cmd==='reset'){
        parts.reset();restorePeople();ledger.reset();port=visited=0;setMode('port');
        if(chart){
          fullMap=false;ui.chart.hidden=true;ui.chart.width=ui.chart.height=240;
          ui.chart.style.width='min(25vw,21vh,156px)';
          ui.nav.querySelector('[data-chart-toggle]')?.setAttribute('aria-pressed','false');
        }
        break;
      }
      if(mode==='intro'){setMode('port');break;}
      if(mode==='port'&&cmd==='market'){if(ui.shop.hidden)market();else ui.shop.hidden=true;continue;}
      if(!ui.shop.hidden){
        if(cmd==='use')ui.shop.hidden=true;
        else if(/^(buy|sell)\d$/.test(cmd)){
          const buy=cmd.startsWith('buy'),i=+cmd.at(-1);
          if(ledger.trade(port,i,buy?1:-1)){
            audio?.fx('trade',{pitch:buy ? .94 : 1.08});
            if(parts.size)parts.emit(buy?'buy':'sell',{port:ports[port],good:goods[i]});
          }
          market();
        }
        continue;
      }
      if(cmd==='use'){
        if(mode==='sea'&&land()){
          const destination=chart?chart.sites.indexOf(arrival()):next();
          if(destination!==port)visited++;
          port=destination;setMode('port');audio?.fx('dock');
          if(parts.size)parts.emit('dock',{port:ports[port]});
        }
        else if(mode==='port'&&board())setMode('sea');
        else if(mode==='port')market();
      }
    }
    orders=[];prev=new Set(keys);
    const input=hero.input(keys),sailing=mode==='sea';
    if(sailing){
      const before={x,z};
      ({yaw,speed,x,z}=steer({yaw,speed,x,z},input,dt));
      if(chart){
        const limit=Math.min(sea.scale.x*4,sea.scale.z*3)-12;
        if(chart.blocked(x,z)||Math.max(Math.abs(x),Math.abs(z))>limit){x=before.x;z=before.z;speed=0}
      }else{x=Math.max(-110,Math.min(110,x));z=Math.max(45,Math.min(245,z))}
      if(land()&&(!chart||arrival().id!==ports[port])&&speed>0)speed*=.88;
      follow(camera,{x,z,yaw,speed});
      if(!chart)ui.compass(x,z,yaw);
    }else if(mode==='port'){
      const oldX=p.x,oldZ=p.z;
      hero.step(dt,ui.shop.hidden?{...input,jump:false}:{});
      if(Math.abs(p.x)>22||p.z< -38||p.z>45.6||(p.z>25.45&&Math.abs(p.x)>1.72)){
        p.x=oldX;p.z=oldZ;
      }
      if(audio){
        stride+=Math.hypot(p.x-oldX,p.z-oldZ);
        if(stride>=1.6){stride%=1.6;audio.fx(p.z>25?'deck':'gravel',{pitch:.95+.08*Math.sin(tick)})}
      }
      if(chart){
        hero.follow(view,dt);
        coast.updateMatrixWorld(true);
        camera.position.copy(view.position).applyMatrix4(coast.matrixWorld);
        camera.quaternion.copy(coast.quaternion).multiply(view.quaternion);
      }else hero.follow(camera,dt);
    }else{
      camera.position.set(15+Math.sin(tick/260)*4,10.3,58);
      camera.lookAt(-3,4,21);
    }
    if(chart){
      if(transition>0)transition=transitionCamera(camera,lastEye,lastRotation,transition);
      const closest=arrival();
      if(sailing){
        const i=chart.sites.indexOf(closest);
        if(coast.userData.location!==i){dress(i);coast.userData.location=i}
        coast.visible=closest.distance(x,z)<120;
      }else coast.userData.location=port;
      sky.position.copy(camera.position);
      islands.update(camera,sailing?null:ports[port]);
      for(const [i,region] of islands.groups.entries())if(region.detail)settlement(i);
      ui.chart.hidden=!sailing&&!fullMap;
      if(!ui.chart.hidden){
        const here=sailing?{x,z}:chart.sites[port].world(p.x,p.z);
        const bearing=chart.sites[next()].berth;
        const degrees=Math.round(Math.atan2(bearing.x-here.x,here.z-bearing.z)*180/Math.PI+360)%360;
        const description=ports[next()]+', '+Math.round(chart.sites[next()].distance(here.x,here.z))+' metres, bearing '+degrees+' degrees';
        if(ui.chart.getAttribute('aria-label')!==description)ui.chart.setAttribute('aria-label',description);
        chart.draw(ui.chart,here.x,here.z,sailing?yaw:-hero.group.rotation.y-coast.rotation.y,ports[next()],fullMap);
      }
    }
    contact.visible=hero.group.visible;contact.position.set(p.x,.064,p.z);
    if(!chart)town.step(dt,sailing?ship.position:p);
    else for(const [i,region] of islands.groups.entries()){
      if(region.detail)settlement(i).step(dt,sailing||port!==i?region.site.local(x,z):p);
    }
    merchant.step(dt,()=>0);
    // Flag the actual style and surface bounds for automated inspection.
    weather?.step(tick,window.Assets.sound);
    if(weather)ship.userData.wind?.(tick,weather.settings.wind);
    water.update(tick);
    water.floatAt(ship,x,z,tick,{yaw:-yaw,radius:4});
    if(sailing)wake.userData.follow(x-6*Math.sin(yaw),z+6*Math.cos(yaw),tick,sea);
    ui.nav.hidden=mode==='intro'||!ui.shop.hidden;
    ui.prompt.hidden=sailing&&!land();
    const prompt=sailing?'Disembark':board()?'Board ship':'Visit trader';
    ui.market.hidden=sailing||!board();
    if(saves)saves.hidden=false;
    if(ui.prompt.textContent!==prompt)ui.prompt.textContent=prompt;
    const target=ports[next()],progress=ledger.gold>=goal?'Fortune made!':ledger.gold+' / '+goal+' gold';
    const distance=chart?chart.sites[next()].distance(x,z):Math.hypot(x,z-41);
    const status=sailing?'Sail to '+target+'   \u00b7   '+Math.round(distance)+' m':
      ports[port]+'   \u00b7   Captain '+captain+'   \u00b7   '+progress;
    const hint=touch?
      (sailing?(land()?'Tap Disembark':'Steer with the stick  /  Follow the chart'):
        board()?'Trade or board for '+target+'  /  Drag to look':'Walk with the stick  /  Drag to look'):
      sailing?(land()?keyHint('Space')+' to land':arrows[0]+' Sail   '+arrows[1]+' '+arrows[2]+' Steer   \u00b7   Follow the chart'):
      board()?keyHint('KeyT')+' Trade   \u00b7   '+keyHint('Space')+' to sail for '+target+'   \u00b7   '+arrows[0]+' Walk':'Arrows to explore   \u00b7   Return to the pier to sail';
    const label=status+'\n'+hint;
    if(!touch&&mode!=='intro'&&ui.shop.hidden&&!ui.prompt.hidden)ui.info.dataset.promptAction='use';
    else delete ui.info.dataset.promptAction;
    if(ui.info.textContent!==label)ui.info.textContent=label;
    window.gameState={mode,water:water.surfaceInfo(),buildingStyle:town.group.userData.storybook?'storybook':'classic',port:ports[port],destination:target,visited,gold:ledger.gold,cargo:ledger.cargo.slice(),
      x:sailing?x:p.x,z:sailing?z:p.z,heading:sailing?yaw:-hero.group.rotation.y,
      board:mode==='port'&&board(),land:sailing&&land(),market:!ui.shop.hidden,won:ledger.gold>=goal};
    if(chart){
      const pos=sailing?{x,z}:chart.sites[port].world(p.x,p.z);
      Object.assign(window.gameState,{worldX:pos.x,worldZ:pos.z,nearest:arrival().id,fullMap,
        inside:!sailing&&!!settlement(port).locate(p.x,p.z)});
    }
    if(parts.size){
      parts.step(dt,{keys,state:window.gameState},tick);
      window.gameState.systems=parts.snapshot();
    }
  };
  update.parts=parts;
  update.dispose=()=>{
    dialogue?.dispose();reader?.dispose();islands?.dispose();
    for(const t of towns.values())t.dispose();
    merchant.dispose();hero.dispose();weather?.dispose();parts.dispose();ui.dispose?.();log?.dispose();
  };
  return update;
}

export function voyageMarket({ui,ledger,ports,goods,port,next}){
  const el=ui.shop;el.hidden=false;el.replaceChildren();
  const line=document.createElement('strong');
  line.textContent=ports[port]+'   \u00b7   '+ledger.gold+' gold   \u00b7   Hold '+ledger.used()+'/'+ledger.capacity;
  el.append(line);
  const guide=document.createElement('div');
  guide.style.color='#9de5d8';
  const best=goods.findIndex((_,i)=>ledger.price(next(),i)>ledger.price(port,i));
  guide.textContent=best<0?'Sell your cargo here. Wait for a better price to buy.':
    'Harbor trader: '+goods[best]+' earns more at '+ports[next()]+'.';
  el.append(guide);
  goods.forEach((name,i)=>{
    const row=document.createElement('div');row.style.marginTop='.6em';
    row.setAttribute('role','group');row.setAttribute('aria-label',name);
    row.textContent=name+' \u00d7 '+ledger.cargo[i]+'   \u00b7   '+ledger.price(port,i)+' gold   \u00b7   '+ledger.price(next(),i)+' at '+ports[next()]+'\n';
    ui.button(row,'Buy','buy'+i).disabled=ledger.used()===ledger.capacity||ledger.gold<ledger.price(port,i);
    ui.button(row,'Sell','sell'+i).disabled=!ledger.cargo[i];for(const button of row.querySelectorAll('button'))if(button.disabled)button.style.opacity='.46';
    el.append(row);
  });
  ui.button(el,'Leave market','market');
}
