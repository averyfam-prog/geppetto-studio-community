// One village controller per game. Story callbacks receive only public kit objects.
export function quest(setup,{style='cinematic',village={},character={},sword=true}={}){
  const S=window.Studio;
  return S.start(ctx=>{
    const {scene,camera,seed,keyHint=k=>k.replace('Key','')}=ctx;
    const town=S.village({seed,...village});
    scene.add(town.group);
    scene.fog=town.fog;
    const hero=S.player({...town.playerOptions(),walk:3,
      character:{skeleton:'biped',style:'explorer',meshMode:'adventure',...character}});
    scene.add(hero.group);
    const position=hero.group.position;
    position.copy(town.start);
    const panel=document.createElement('aside');
    panel.style.cssText='position:fixed;top:3%;left:3%;max-width:min(68vw,30em);background:#151727dd;color:#fff1ce;padding:.7em 1em;border-radius:9px;font:clamp(14px,2vw,18px)/1.4 Georgia;white-space:pre-line;pointer-events:none';
    panel.setAttribute('aria-live','polite');
    const touch=window.matchMedia?.('(pointer: coarse)').matches;
    const buttons=document.createElement('div');
    buttons.style.cssText='position:fixed;bottom:5%;right:3%;display:flex;flex-wrap:wrap-reverse;justify-content:end;gap:5px;max-width:48vw';
    document.body.append(panel,buttons);
    for(const [code,label] of [['Space','Talk'],['KeyJ','Journal'],['KeyR','Reset'],['KeyG','Guard'],['KeyF','Slash']]){
      if(!sword&&['KeyG','KeyF'].includes(code))continue;
      const b=document.createElement('button');
      b.dataset.playerKey=code;
      b.textContent=touch?label:label+' '+keyHint(code);
      b.style.cssText='touch-action:none;min-height:44px;background:#141524dc;border:1px solid #e0b36c;border-radius:8px;color:#ffe1a5;padding:8px;font:14px Georgia';
      buttons.append(b);
    }
    const sites=[],notes=new Set(),pages=[];
    let journal=false;
    let dialog='',previous=new Set(),objective='';
    const api={...ctx,town,hero,position,
      duel(point,options){
        const fight=S.encounter(options);
        return {...fight,step(dt,input){
          return fight.step(dt,{...input,near:api.inReach(point,2.6,-1),facing:api.inReach(point)});
        }};
      },
      site(label,point,interact,radius=2.25,enabled=()=>true){sites.push({label,point,interact,radius,enabled});},
      say(...lines){pages.length=0;pages.push(...lines.flat().map(String));dialog=pages.shift()??'';},
      note(text){notes.add(String(text));},
      goal(text){objective=String(text);},
      inReach(point,range=2.6,cosine=.35){
        const x=point.x-position.x,z=point.z-position.z,d=Math.hypot(x,z);
        if(!Number.isFinite(d)||d>range||!d||hero.heading.dx*x+hero.heading.dz*z<cosine*d)return false;
        const count=Math.ceil(d/.12);
        for(let i=1;i<count;i++)if(town.blocked(position.x+x*i/count,position.z+z*i/count,.1))return false;
        return true;
      }};
    const story=setup(api)??{};
    return (dt,keys,tick)=>{
      const pressed=key=>keys.has(key)&&!previous.has(key);
      const restart=pressed('KeyR');
      if(restart){
        town.reset();hero.reset();position.copy(town.start);
        dialog='';journal=false;notes.clear();pages.length=0;story.reset?.();
      }
      const toggle=pressed('KeyJ')&&!restart&&!dialog;
      if(toggle)journal=!journal;
      const paused=!!dialog||restart||journal||toggle;
      const input=paused?{}:hero.input(keys);
      input.jump=false;
      const ready=!paused&&keys.has('KeyG'),attack=!paused&&keys.has('KeyF');
      if(sword)input.action={name:'sword',ready,attack};
      hero.step(dt,input);
      const house=town.step(paused?0:dt,position);
      let target,best=Infinity;
      for(const s of sites){
        if(!s.enabled())continue;
        const p=s.point,d=Math.hypot(p.x-position.x,p.z-position.z);
        if(d<s.radius&&d<best&&town.locate(p.x,p.z)===house){best=d;target=s;}
      }
      if(!restart&&!toggle&&!journal&&(pressed('Space')||pressed('Enter'))){
        if(dialog)dialog=pages.shift()??'';
        else target?.interact();
      }
      const guard=sword&&ready&&!hero.melee.active;
      if(!paused&&!dialog)story.step?.(dt,{keys,tick,house,guard,contact:hero.melee.contact});
      hero.follow(camera,dt,{snap:restart});
      const prompt=target?.label??'';
      const text=journal?['Journal',objective,...notes,touch?'Tap Journal to close':keyHint('KeyJ')+' to close'].join('\n'):dialog?dialog+(touch?'\nTap Talk to continue':'\n'+keyHint('Space')+' to continue'):objective+(prompt?(touch?'\nTalk  /  ':'\n'+keyHint('Space')+'  /  ')+prompt:'');
      if(panel.textContent!==text)panel.textContent=text;
      panel.hidden=!text;
      window.gameState={x:position.x,z:position.z,yaw:hero.group.rotation.y,house:house?.id??null,
        dialog,prompt,objective,journal,notes:[...notes],guard,contact:hero.melee.contact,story:story.state?.()??{}};
      previous=new Set(keys);
    };
  },{style,shadows:true,controls:{preset:'player',arrows:true,buttons:[]}});
}
