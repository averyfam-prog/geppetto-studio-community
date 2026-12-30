// Use the same logical keyboard codes for touch and desktop. Sample them
// before simulation so playback works even on a machine without touch.
// Keep Q/E for digital consumers. Partial turns also carry the sampled
// magnitude through the normal sorted input trace, independent of frame rate.
const defaults={
  forward:['KeyW','ArrowUp'],back:['KeyS','ArrowDown'],left:['KeyA'],right:['KeyD'],
  turnLeft:['KeyQ','ArrowLeft'],turnRight:['KeyE','ArrowRight'],
  sprint:['ShiftLeft','ShiftRight'],crouch:['KeyC','ControlLeft','ControlRight'],
  jump:['Space'],activate:['KeyF'],grab:['KeyG'],drop:['KeyX']
};
const labels={jump:'Jump',crouch:'Crouch',activate:'Use',grab:'Grab',drop:'Drop',sprint:'Run'};

export function playerInput(keys){
  const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
  const pressed=(a,b)=>Number(keys.has(a)||keys.has(b));
  let steer=pressed('KeyE','ArrowRight')-pressed('KeyQ','ArrowLeft');
  let lookX=0,lookY=0;
  for(const code of keys){
    const delta=/^Look(-?\d+),(-?\d+)$/.exec(code);
    if(delta){lookX=Number(delta[1])/100000;lookY=Number(delta[2])/100000;}
    if(/^Turn(?:[1-9]|[1-9][0-9])$/.test(code))steer*=Number(code.slice(4))/100;
  }
  return {forward:pressed('KeyW','ArrowUp')-pressed('KeyS','ArrowDown'),right:axis('KeyD','KeyA'),steer,
    lookX,lookY,sprint:!!pressed('ShiftLeft','ShiftRight'),
    crouch:keys.has('KeyC')||!!pressed('ControlLeft','ControlRight'),jump:keys.has('Space'),
    activate:keys.has('KeyF'),grab:keys.has('KeyG'),drop:keys.has('KeyX')};
}

export function playerControls({touch=true,stick='turn',arrows=false,bindings={},
  buttons=['jump','crouch','activate','grab','drop'],look=true,pointerLock=false,
  sensitivity=.003,touchSensitivity=.006,invertY=false}={}){
  if(!bindings||typeof bindings!=='object'||Array.isArray(bindings))throw Error('Invalid player bindings');
  const mapping={...defaults,...bindings};
  const claimed=new Set();
  const reserved=new Set();
  for(const [name,list] of Object.entries(mapping)){
    if(!Object.hasOwn(defaults,name)||!Array.isArray(list)||list.some(k=>typeof k!=='string'||!k))
      throw Error('Invalid player binding for '+name);
    if(!Object.hasOwn(bindings,name))continue;
    for(const code of defaults[name])reserved.add(code);
    for(const code of list){
      if(claimed.has(code))throw Error('Duplicate player binding '+code);
      claimed.add(code);
      if(Object.values(defaults).some(keys=>keys.includes(code)))reserved.add(code);
    }
  }
  if(!Array.isArray(buttons)||buttons.some(b=>!Object.hasOwn(labels,b)))throw Error('Invalid player buttons');
  for(const n of [sensitivity,touchSensitivity])if(!Number.isFinite(n)||n<0||n>1)throw RangeError('Invalid sensitivity');
  let dx=0,dy=0;
  function aim(x,y,scale){
    dx+=x*scale;
    dy+=y*scale*(invertY?-1:1);
  }
  function consume(){taps.clear();dx=dy=0;}
  if(!['turn','strafe'].includes(stick))throw RangeError('Expected stick turn or strafe');
  const overrides=Object.entries(bindings);
  const pointers=new Map(), taps=new Set();
  function read(keys){
    const out=new Set(keys);
    for(const code of reserved)out.delete(code);
    for(const [name,list] of overrides){
      if(list.some(code=>keys.has(code)))out.add(defaults[name][0]);
    }
    for(const code of taps)out.add(code);
    if(dx||dy)out.add('Look'+Math.round(dx*100000)+','+Math.round(dy*100000));
    let strength=100;
    let digital=['KeyQ','KeyE','ArrowLeft','ArrowRight'].some(code=>out.has(code));

    for(const p of pointers.values()){
      if(p.key){out.add(p.key);continue;}
      if(p.turn){
        if(Math.abs(p.dx)>10){digital=true;out.add(p.dx>0?'KeyE':'KeyQ');}
        continue;
      }
      if(stick==='strafe'){
        if(Math.abs(p.dx)>.32)out.add(p.dx>0?'KeyD':'KeyA');
        if(Math.hypot(p.dx,p.dy)>.84)out.add('ShiftLeft');
      }else{
        const x=Math.abs(p.dx);
        if(x>.20){
          out.add(p.dx>0?'KeyE':'KeyQ');
          strength=Math.max(1,Math.min(100,Math.round((x-.20)*125)));
        }
        if(Math.abs(p.dy)>.84)out.add('ShiftLeft');
      }
      if(Math.abs(p.dy)>.32)out.add(p.dy>0?'KeyS':'KeyW');
    }
    if(!digital&&strength<100)out.add('Turn'+strength);
    return out;
  }
  function attach(canvas){
    const events=new AbortController();
    const on=(el,type,fn)=>el.addEventListener(type,fn,{signal:events.signal});
    const old=canvas.style.touchAction;
    const bar=document.createElement('div');
    bar.className='studio-player-actions';
    bar.style.cssText='position:fixed;right:max(4%,env(safe-area-inset-right));bottom:max(6%,env(safe-area-inset-bottom));display:flex;flex-wrap:wrap-reverse;justify-content:end;gap:6px;max-width:min(58vw,250px);z-index:20';
    const pad=document.createElement('div'),nub=document.createElement('div');
    pad.style.cssText='position:fixed;left:4%;bottom:6%;width:clamp(78px,25vh,126px);aspect-ratio:1;border-radius:50%;background:#10283188;box-shadow:inset 0 0 0 2px #ffffff70;touch-action:none;user-select:none;z-index:20';
    nub.style.cssText='position:absolute;inset:30%;border-radius:50%;background:#fff1bf;pointer-events:none';
    pad.append(nub);
    let pointerId;
    function clear(id){
      pointers.delete(id);
      if(pointerId===id){pointerId=null;nub.style.transform='';}
    }
    function bind(el,key,turn=false){
      on(el,'pointerdown',e=>{
        if(e.button!==0||el===pad&&pointerId!=null)return;
        if(turn&&(!touch&&e.pointerType!=='mouse'||!look&&e.pointerType==='mouse'))return;
        // Capture before requesting lock. Chromium rejects capture while
        // a lock is pending, even before pointerLockElement changes.
        if(document.pointerLockElement!==el)el.setPointerCapture(e.pointerId);
        if(turn&&e.pointerType==='mouse'&&pointerLock&&look&&!document.pointerLockElement&&canvas.requestPointerLock){
          try{canvas.requestPointerLock()?.catch(()=>{});}catch{} // Drag remains available.
        }
        const p={key,turn,x:e.clientX,y:e.clientY,dx:0,dy:0};
        pointers.set(e.pointerId,p);
        if(key)taps.add(key);
        if(el===pad){pointerId=e.pointerId;move(e);}
      });
      function move(e){
        const p=pointers.get(e.pointerId);
        if(!p||key)return;
        if(turn){
          if(!look){p.dx=e.clientX-p.x;return;}
          if(document.pointerLockElement!==canvas)
            aim(e.clientX-p.x,e.clientY-p.y,e.pointerType==='mouse'?sensitivity:touchSensitivity);
          p.x=e.clientX;p.y=e.clientY;
          return;
        }
        const r=pad.getBoundingClientRect();
        p.dx=2*(e.clientX-r.left)/r.width-1;
        p.dy=2*(e.clientY-r.top)/r.height-1;
        const scale=.32*r.width/Math.max(1,Math.hypot(p.dx,p.dy));
        nub.style.transform='translate('+p.dx*scale+'px,'+p.dy*scale+'px)';
      }
      on(el,'pointermove',move);
      for(const name of ['pointercancel','pointerup','lostpointercapture'])on(el,name,e=>clear(e.pointerId));
    }
    for(const button of document.querySelectorAll('[data-player-key]'))bind(button,button.dataset.playerKey);
    if(look||touch)bind(canvas,null,true);
    if(look&&pointerLock)on(document,'mousemove',e=>{
      if(document.pointerLockElement===canvas)aim(e.movementX,e.movementY,sensitivity);
    });
    if(touch){
      canvas.style.touchAction='none';
      for(const name of new Set(buttons)){
        const code=defaults[name][0];
        if(document.querySelector('[data-player-key="'+code+'"]'))continue;
        const button=document.createElement('button');
        button.type='button';
        button.textContent=labels[name];
        button.dataset.playerKey=code;
        button.style.cssText='min-width:52px;min-height:46px;padding:0 10px;border:1px solid #fff9;border-radius:18px;background:#102831dd;color:#fff1bf;font:600 14px system-ui;touch-action:none;user-select:none';
        bind(button,code);
        on(button,'click',e=>{if(e.detail===0)taps.add(code);});
        bar.append(button);
      }
      if(bar.childElementCount&&window.matchMedia('(any-pointer: coarse)').matches)document.body.append(bar);
      if(arrows&&window.matchMedia('(pointer: fine)').matches){
        pad.style.cssText='position:fixed;bottom:5%;left:3%;display:grid;grid-template-columns:repeat(3,46px);gap:4px;z-index:20';
        pad.replaceChildren();
        for(const [name,label,cell,icon] of [
          ['Up','Walk forward','1 / 2',0x2191],['Left','Turn left','2 / 1',0x2190],
          ['Down','Walk backward','2 / 2',0x2193],['Right','Turn right','2 / 3',0x2192]]){
          const b=document.createElement('button');
          b.type='button';
          b.style.cssText='height:46px;border:1px solid #fff9;border-radius:12px;background:#102831bb;color:#fff1bf;font:24px system-ui;cursor:pointer;user-select:none;touch-action:none';
          b.style.gridArea=cell;
          b.setAttribute('aria-label',label);
          b.textContent=String.fromCodePoint(icon);
          b.dataset.playerKey='Arrow'+name;
          bind(b,b.dataset.playerKey);
          on(b,'click',e=>{if(e.detail===0)taps.add(b.dataset.playerKey);});
          pad.append(b);
        }
      }else bind(pad);
      document.body.append(pad);
      // The example can hide the stick while choosing a character.
      pad.className='studio-player-stick';
    }
    function release(){for(const id of pointers.keys())clear(id);consume();}
    on(window,'blur',release);
    on(document,'visibilitychange',()=>{if(document.hidden)release();});
    return ()=>{
      events.abort();pad.remove();bar.remove();release();canvas.style.touchAction=old;
      if(pointerLock&&document.pointerLockElement===canvas)document.exitPointerLock();
    };
  }
  return {read,attach,consume};
}
