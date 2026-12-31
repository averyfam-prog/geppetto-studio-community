// Self-contained so the packer can embed only the audio-enabled entries.
export function gameAudio({seed=42,context=null,volume=.65,music=.52,effects=.78}={}){
  const styles={
    racing:{title:'Afterburn',bpm:132,base:38,roots:[0,-2,-5,-4],third:[3,4,4,4],
      lead:[12,null,19,15,null,19,22,19,15,null,12,null,10,12,15,19],wave:'triangle',drums:'K.h.h.s.h.K.h.s.'},
    arcade:{title:'Pocket Galaxy',bpm:152,base:41,roots:[0,5,9,7],third:[4,4,3,4],
      lead:[12,16,19,null,24,null,21,19,null,16,19,16,14,null,12,null],wave:'square',drums:'K.h.s.h.K.K.s.h.'},
    adventure:{title:'Lantern Trail',bpm:96,base:43,roots:[0,7,9,5],third:[4,4,3,4],
      lead:[16,null,null,19,21,null,19,null,14,null,12,null,null,14,null,null],wave:'triangle',drums:'K...h...K..h..h.'},
    strategy:{title:'Copper Citadel',bpm:88,base:36,roots:[0,-2,3,-5],third:[3,4,4,3],
      lead:[12,null,19,null,15,null,19,null,22,null,19,15,null,14,null,null],wave:'triangle',drums:'K..h..K.s..hK...'},
    ambient:{title:'Tidal Glass',bpm:68,base:45,roots:[0,-5,-3,-2],third:[3,3,4,4],
      lead:[19,null,null,null,null,24,null,null,null,null,26,null,24,null,null,null],wave:'sine',drums:'................'},
    action:{title:'Red Sector',bpm:144,base:35,roots:[0,0,1,-2],third:[3,3,4,4],
      lead:[12,null,12,15,null,19,null,null,12,15,null,19,18,null,15,null],wave:'sawtooth',drums:'K.hKs.h.KK.hs.hh'}
  };
  // Each layer is [wave, start Hz, end Hz, duration, gain, delay, attack].
  const sounds={
    cannon:[['noise',2400,76,.38,.49],['sine',108,33,.89,.48],['noise',420,60,1.18,.26,.11,.09]],
    parry:[['triangle',1280,1030,.1,.19],['sine',2240,2150,.45,.09],['noise',5400,960,.08,.2]],
    slash:[['noise',720,4700,.14,.23,0,.04],['noise',3400,410,.17,.17,.08]],
    splinter:[['noise',3100,530,.17,.32],['triangle',230,80,.14,.17],['noise',1800,190,.23,.19,.085]],
    dock:[['noise',580,118,.2,.22],['triangle',146,120,.35,.14],['sine',587,587,.8,.09,.21]],
    trade:[['sine',1320,1310,.16,.12],['sine',1760,1755,.23,.12,.075],['noise',3200,1800,.04,.09]],
    deck:[['triangle',140,82,.085,.12],['noise',860,220,.085,.15],['sine',225,170,.12,.046,.025]],
    gravel:[['noise',3200,470,.095,.16],['noise',1750,800,.075,.09,.053]],
    grass:[['noise',2400,440,.14,.1,0,.03],['noise',690,170,.1,.09,.04]],
    select:[['sine',520,750,.075,.22]],
    confirm:[['triangle',660,660,.12,.25],['sine',990,990,.23,.25,.078]],
    cancel:[['triangle',410,190,.18,.23]],
    pickup:[['sine',880,880,.16,.25],['sine',1320,1320,.26,.19,.08],['sine',1760,1760,.28,.12,.14]],
    jump:[['triangle',190,780,.24,.29]],
    land:[['noise',380,110,.14,.4],['sine',128,45,.11,.25]],
    step:[['noise',540,140,.11,.21],['triangle',116,80,.07,.095]],
    splash:[['noise',400,3400,.21,.27],['noise',2600,410,.53,.23,.09],['sine',290,700,.13,.08,.12]],
    boost:[['sawtooth',65,260,.58,.11,0,.09],['noise',340,2400,.69,.23,0,.12]],
    skid:[['noise',820,2150,.42,.25,0,.04],['triangle',870,540,.34,.09,.02,.06]],
    impact:[['sine',170,45,.23,.48],['noise',1800,145,.22,.44],['square',110,60,.073,.085]],
    pulse:[['sawtooth',960,86,.17,.14],['sine',1450,155,.22,.18]],
    hit:[['noise',3800,780,.1,.35],['triangle',600,190,.13,.22]],
    burst:[['noise',1600,70,.87,.6],['sine',118,35,.61,.53],['noise',540,80,.59,.29,.12]],
    shield:[['sine',230,920,.6,.23,0,.11],['sine',350,1380,.58,.11,.03,.12]],
    warning:[['triangle',590,590,.16,.19],['triangle',590,590,.16,.21,.21]],
    checkpoint:[['sine',554,554,.26,.27],['triangle',830,830,.36,.19,.105]],
    victory:[0,4,7,12,16,19].map((n,i)=>['triangle',330*2**(n/12),330*2**(n/12),.54,.22,i*.11]),
    defeat:[0,-3,-5,-7].map((n,i)=>['triangle',293*2**(n/12),285*2**(n/12),.75,.22,i*.24])
  };
  const scenes={explore:[.48,1],harbor:[.34,.86],sea:[.61,1],danger:[.94,1],dialogue:[.16,.38],victory:[.76,1]};
  let scene='explore',duck=1;
  function mood(name){
    if(!Object.hasOwn(scenes,name))throw Error('Unknown music scene '+name);
    scene=name;
    [drive,duck]=scenes[name];
    if(ctx&&!disposed)ramp(buses.music.gain,levels.music*duck,.45);
  }
  function unit(x){
    if(!Number.isFinite(x))throw Error('Expected a finite level');
    return Math.min(1,Math.max(0,x));
  }
  if(!Number.isInteger(seed))throw Error('Expected an integer audio seed');
  const levels={master:unit(volume),music:unit(music),effects:unit(effects)};
  const voices=new Set(),loops=new Map(),buses={};
  let ctx,noise,limiter,ceiling,disposed=false,muted=false,timer,style=null,tick=0,next=0,drive=.62,unbind;
  function gain(to,value){
    const g=ctx.createGain();g.gain.value=value;g.connect(to);return g;
  }
  function init(){
    if(disposed)throw Error('Audio has been disposed');
    if(ctx)return;
    ctx=context??new AudioContext();
    limiter=ctx.createDynamicsCompressor();
    limiter.threshold.value=-11;limiter.knee.value=9;limiter.ratio.value=9;
    limiter.attack.value=.003;limiter.release.value=.18;
    // Leave ordinary levels linear. Catch even the compressor's initial transient.
    ceiling=ctx.createWaveShaper();
    ceiling.curve=Float32Array.from({length:4097},(_,i)=>{
      const x=i/2048-1;
      return Math.abs(x)<.64?x:Math.sign(x)*(.64+.28*Math.tanh((Math.abs(x)-.64)/.28));
    });
    limiter.connect(ceiling);ceiling.connect(ctx.destination);
    buses.master=gain(limiter,muted?0:levels.master);
    buses.music=gain(buses.master,levels.music*duck);
    buses.effects=gain(buses.master,levels.effects);
    noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
    const samples=noise.getChannelData(0);
    let n=seed>>>0;
    for(let i=0;i<samples.length;i++){
      n=(Math.imul(n,1664525)+1013904223)>>>0;
      samples[i]=n/2147483648-1;
    }
  }
  async function unlock(){
    init();
    if(ctx.state!=='running'&&ctx.resume&&!ctx.startRendering)await ctx.resume();
    if(ctx.state==='running'&&style)pump();
    return ctx.state==='running'||!!ctx.startRendering;
  }
  function ramp(p,x,seconds=.025){
    const t=ctx.currentTime;
    if(t===0){p.setValueAtTime(x,0);return;}
    if(p.cancelAndHoldAtTime)p.cancelAndHoldAtTime(t);
    else{p.cancelScheduledValues(t);p.setValueAtTime(p.value,t);}
    p.linearRampToValueAtTime(x,t+seconds);
  }
  function mix(changes){
    for(const [k,x] of Object.entries(changes)){
      if(!Object.hasOwn(levels,k))throw Error('Unknown audio channel '+k);
      levels[k]=unit(x);
      if(ctx)ramp(buses[k].gain,k==='master'&&muted?0:levels[k]*(k==='music'?duck:1));
    }
  }
  function mute(value=true){
    muted=!!value;
    if(ctx)ramp(buses.master.gain,muted?0:levels.master,.009);
  }
  function source(type){
    if(type!=='noise'){
      const osc=ctx.createOscillator();osc.type=type;
      return {node:osc,out:osc,freq:osc.frequency};
    }
    const node=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    node.buffer=noise;node.loop=true;filter.type='bandpass';filter.Q.value=.7;node.connect(filter);
    return {node,out:filter,freq:filter.frequency};
  }
  function spatial(listener,source,{near=2,far=50,occlusion=0,level=1,pitch=1}={}){
    const x=source.x-listener.x,z=source.z-listener.z,y=(source.y??0)-(listener.y??0);
    const yaw=listener.yaw??0,d=Math.hypot(x,y,z);
    if(![d,yaw,near,far,pitch].every(Number.isFinite)||near<0||far<=near||pitch<.25||pitch>4)
      throw Error('Invalid spatial audio parameters');
    const wall=unit(typeof occlusion==='function'?occlusion(listener,source):occlusion);
    const t=unit((d-near)/(far-near));
    return {pan:d?(x*Math.cos(yaw)+z*Math.sin(yaw))/d:0,
      level:unit(level)*(1-t*t*(3-2*t))*(1-.72*wall),pitch,occlusion:wall};
  }
  const cutoff=wall=>Math.min(ctx.sampleRate*.48,20000*Math.pow(.035,wall));
  function play(bus,when,layer,level=1,scale=1,pan=0,wall=0){
    const [wave,f,end,duration,power,delay=0,attack=.005]=layer;
    const at=when+delay,finish=at+duration;
    const {node,out,freq}=source(wave);
    const env=ctx.createGain(),stereo=ctx.createStereoPanner();
    stereo.pan.value=pan;
    freq.setValueAtTime(f*scale,at);
    if(end!==f)freq.exponentialRampToValueAtTime(end*scale,finish);
    env.gain.setValueAtTime(0,at);
    env.gain.linearRampToValueAtTime(Math.max(.00001,power*level),at+attack);
    env.gain.exponentialRampToValueAtTime(Math.max(.00001,power*level*.08),at+attack+(duration-attack)*.64);
    env.gain.exponentialRampToValueAtTime(.00001,finish);
    out.connect(env);
    const filter=wall?ctx.createBiquadFilter():null;
    if(filter){
      filter.type='lowpass';filter.frequency.value=cutoff(wall);
      env.connect(filter);filter.connect(stereo);
    }else env.connect(stereo);
    stereo.connect(buses[bus]);
    const voice={bus,node,env,finish,at};
    voices.add(voice);
    node.onended=()=>{voices.delete(voice);node.disconnect();out.disconnect();env.disconnect();filter?.disconnect();stereo.disconnect();};
    node.start(at);node.stop(finish+.005);
  }
  function silence(bus){
    if(!ctx)return;
    const t=ctx.currentTime;
    for(const v of voices)if(v.bus===bus&&!v.stopped){
      v.stopped=true;
      v.env.gain.cancelScheduledValues(t);
      v.env.gain.setValueAtTime(v.at>t?0:v.env.gain.value,t);
      v.env.gain.linearRampToValueAtTime(0,t+.018);
      v.node.stop(t+.02);
    }
  }
  function fx(id,{level=1,pitch=1,pan=0,occlusion=0}={}){
    if(!Object.hasOwn(sounds,id))throw Error('Unknown effect '+id);
    if(!Number.isFinite(pitch)||pitch<.25||pitch>4||!Number.isFinite(pan))throw Error('Invalid effect pitch or pan');
    if(!ctx||disposed||muted||(!ctx.startRendering&&ctx.state!=='running')||!unit(level))return false;
    let used=0;
    for(const v of voices)if(v.bus==='effects'&&v.finish>ctx.currentTime)used++;
    if(used+sounds[id].length>40)return false;
    for(const part of sounds[id])play('effects',ctx.currentTime,part,unit(level),pitch,Math.max(-1,Math.min(1,pan)),unit(occlusion));
    return true;
  }
  function loop(id,value,{level=1,pan=0,pitch=1,occlusion=0,key=id}={}){
    if(typeof key!=='string'||!key||!Number.isFinite(pan)||!Number.isFinite(pitch)||pitch<.25||pitch>4)
      throw Error('Invalid loop options');
    const strength=unit(level),wall=unit(occlusion);
    if(!['engine','wind','surf'].includes(id))throw Error('Unknown continuous sound '+id);
    const x=unit(value);
    if(!ctx||disposed)return;
    let parts=loops.get(key);
    if(parts&&parts.id!==id)throw Error('Loop key already in use');
    if(!parts&&!x)return;
    if(!parts){
      if(loops.size>=32)return false;
      parts=(id==='engine'?['triangle','sawtooth','noise']:['noise','noise']).map(wave=>{
        const s=source(wave),stereo=ctx.createStereoPanner(),filter=ctx.createBiquadFilter();
        filter.type='lowpass';filter.Q.value=-3;
        const amp=gain(filter,0);
        filter.connect(stereo);stereo.connect(buses.effects);
        s.out.connect(amp);s.node.start();
        s.node.onended=()=>{s.node.disconnect();s.out.disconnect();amp.disconnect();filter.disconnect();stereo.disconnect();};
        return {...s,amp,stereo,filter};
      });
      parts.id=id;loops.set(key,parts);
    }
    const hz=id==='engine'?[42+92*x,85+184*x,130+820*x]:id==='wind'?[220+640*x,980+850*x]:[120+160*x,490+590*x];
    parts.forEach(({amp,freq,node,stereo,filter},i)=>{
      ramp(stereo.pan,Math.max(-1,Math.min(1,pan)));
      ramp(filter.frequency,cutoff(wall));
      ramp(freq,hz[i]*pitch,.065);
      ramp(amp.gain,strength*x*(id==='engine'?[.115,.035,.06][i]:[.16,.08][i]),.045);
      if(!x)node.stop(ctx.currentTime+.25);
    });
    if(!x)loops.delete(key);
  }
  const hz=midi=>440*2**((midi-69)/12);
  function noteTime(s,i){return 15/s.bpm*i;}
  function score(s,i,at){
    const bar=Math.floor(i/16)%8,k=i%16,ch=bar%4;
    const root=s.base+s.roots[ch]+((seed>>>0)%5-2);
    const beat=60/s.bpm,airy=s===styles.ambient,heavy=s===styles.action||s===styles.racing;
    const note=(wave,n,dur,amp,pan=0,attack=.009,delay=0)=>{
      const f=hz(root+n);play('music',at,[wave,f,f,dur*beat,amp,delay,attack],1,1,pan);
    };
    if(!k){
      [12,12+s.third[ch],19,airy?26:24].forEach((n,j)=>
        note('sine',n,airy?7:5,.105,(j-1.5)*.33,airy?.55:.15,j*.019));
    }
    if(k===0||(!airy&&k===8)||(heavy&&k%4===2&&drive>.45))
      note('triangle',k===8?7:0,heavy?.8:2.2,.2);
    // Vary voicing and answer phrases without starting a second scheduler.
    const cycle=Math.floor(i/128),phrase=(Math.imul(cycle+1,2654435761)^seed)>>>0;
    const lyrical=airy||s===styles.adventure;
    if(lyrical&&scene!=='dialogue'&&drive>.25&&k===(phrase%2?10:6)&&bar%2){
      const response=[19,24,24+s.third[ch],31][(phrase+bar)%4];
      note('sine',response,airy?2.8:1.5,.072,bar<4?-.51:.51,.12);
    }
    if(lyrical&&drive>.55&&(k===4||k===12))
      note('triangle',k===4?19:24+s.third[ch],1.2,.046,k===4?.35:-.35,.08);
    const phraseShift=lyrical&&cycle&&bar>=4?(phrase%4)*4:0;
    const pitch=s.lead[(k+phraseShift)%16];
    if(pitch!==null&&(drive>.24||k%4===0)){
      const n=pitch===15||pitch===16?12+s.third[ch]:pitch;
      const shift=bar>=4&&((i+seed)&3)===0?12:0;
      const amp=(s.wave==='square'||s.wave==='sawtooth'?.067:.16)*(.55+.45*drive);
      note(s.wave,n+12+shift,airy?3.2:heavy?.54:1.24,amp,(bar%2?.25:-.25),airy?.1:.012);
      if(!heavy)note('sine',n+12+shift,1.4,amp*.24,.55,.016,beat*.72);
    }
    const drum=s.drums[k];
    if(drive>.14&&drum==='K')play('music',at,['sine',148,42,.24,.47*drive]);
    if(drive>.32&&drum==='s'){
      play('music',at,['noise',3100,800,.15,.27*drive]);
      play('music',at,['triangle',224,126,.13,.13*drive]);
    }
    if(drive>.48&&drum==='h')play('music',at,['noise',7700,4600,.07,.125*drive],1,1,k===6?-.45:.4);
    if(drive>.8&&k%2&&!airy)note('triangle',k%4===1?19:24,.36,.085,.38);
  }
  function pump(){
    if(!style||!ctx||ctx.state!=='running')return;
    const now=ctx.currentTime,s=styles[style],delta=noteTime(s,1);
    if(next<now-.05){
      const missed=Math.ceil((now-next)/delta);
      tick+=missed;next+=missed*delta;
    }
    while(next<now+.16){score(s,tick++,Math.max(next,now));next+=delta;}
  }
  function stopMusic(){
    clearInterval(timer);timer=null;style=null;silence('music');
  }
  function musicStart(id,{intensity=.62}={}){
    if(!Object.hasOwn(styles,id))throw Error('Unknown music style '+id);
    if(!ctx||disposed)throw Error('Call unlock() in a user gesture first');
    drive=unit(scene==='explore'?intensity:scenes[scene][0]);
    stopMusic();style=id;tick=0;next=ctx.currentTime+.025;
    if(ctx.startRendering){
      const end=ctx.length/ctx.sampleRate;
      if(end>90)throw Error('Offline preview limit is 90 seconds');
      while(next<end){score(styles[id],tick++,next);next+=noteTime(styles[id],1);}
    }else{
      pump();
      timer=setInterval(pump,45);
    }
  }
  function stop(){
    stopMusic();silence('effects');
    for(const [key,parts] of loops)loop(parts.id,0,{key});
  }
  function bind(id=null){
    if(disposed||unbind)throw Error('Bind a fresh mixer once');
    if(id!==null&&!Object.hasOwn(styles,id))throw Error('Unknown music style '+id);
    if(document.querySelector?.('[data-studio-audio]'))throw Error('Audio control already bound. Use Assets.sound for the active mixer.');
    const button=document.createElement('button');
    button.setAttribute('data-studio-audio','');
    button.type='button';button.textContent='Enable audio';
    button.style.cssText='position:fixed;top:12px;right:12px;z-index:1000;padding:7px 12px;background:#111b;color:white;border:1px solid #fff5;border-radius:18px;font:600 13px system-ui;cursor:pointer';
    document.body.append(button);
    let ready=false,busy=false,off=false;
    function update(){
      mute(off||document.hidden);
      button.textContent=off?'Unmute':'Mute';
      button.setAttribute('aria-pressed',String(off));
    }
    function detach(){
      window.removeEventListener('pointerdown',begin);
      window.removeEventListener('keydown',begin);
    }
    async function begin(e){
      if(busy||ready||disposed||e?.target===button||e?.repeat||e?.metaKey||e?.ctrlKey||e?.altKey)return;
      busy=true;
      try{
        if(!await unlock()||disposed)return;
        ready=true;detach();update();if(id!==null)musicStart(id);
      }catch{
        button.textContent='Retry audio';
      }finally{busy=false;}
    }
    button.onclick=()=>{
      if(!ready){begin();return;}
      off=!off;update();button.blur();
    };
    window.addEventListener('pointerdown',begin);
    window.addEventListener('keydown',begin);
    document.addEventListener('visibilitychange',update);
    unbind=()=>{detach();document.removeEventListener('visibilitychange',update);button.remove();};
  }
  function dispose(){
    if(disposed)return;
    unbind?.();
    stop();disposed=true;
    if(!ctx)return;
    Object.values(buses).forEach(b=>b.disconnect());limiter.disconnect();ceiling.disconnect();
    if(!context)return ctx.close();
  }
  return {unlock,bind,spatial,mood,fx,loop,mix,mute,stopMusic,stop,dispose,music:musicStart,
    intensity(x){drive=unit(x);},
    styles:Object.entries(styles).map(([id,s])=>({id,title:s.title,bpm:s.bpm})),
    effects:Object.keys(sounds),
    status:()=>({style,scene,muted,intensity:drive,levels:{...levels},voices:voices.size,loops:loops.size,state:disposed?'disposed':ctx?.state??'locked'})};
}
