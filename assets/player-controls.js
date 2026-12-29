// Use the same logical keyboard codes for touch and desktop. Sample them
// before simulation so playback works even on a machine without touch.
// Keep Q/E for digital consumers. Partial turns also carry the sampled
// magnitude through the normal sorted input trace, independent of frame rate.
export function playerInput(keys){
  const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
  const pressed=(a,b)=>Number(keys.has(a)||keys.has(b));
  let steer=pressed('KeyE','ArrowRight')-pressed('KeyQ','ArrowLeft');
  for(const code of keys){
    if(/^Turn(?:[1-9]|[1-9][0-9])$/.test(code))steer*=Number(code.slice(4))/100;
  }
  return {forward:pressed('KeyW','ArrowUp')-pressed('KeyS','ArrowDown'),right:axis('KeyD','KeyA'),steer,
    sprint:keys.has('ShiftLeft'),crouch:keys.has('KeyC'),jump:keys.has('Space')};
}

export function playerControls({touch=true,stick='turn',arrows=false}={}){
  if(!['turn','strafe'].includes(stick))throw RangeError('Expected stick turn or strafe');
  const pointers=new Map(), taps=new Set();
  function read(keys){
    const out=new Set([...keys,...taps]);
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
        el.setPointerCapture(e.pointerId);
        const p={key,turn,x:e.clientX,dx:0,dy:0};
        pointers.set(e.pointerId,p);
        if(key)taps.add(key);
        if(el===pad){pointerId=e.pointerId;move(e);}
      });
      function move(e){
        const p=pointers.get(e.pointerId);
        if(!p||key)return;
        if(turn){p.dx=e.clientX-p.x;return;}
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
    if(touch){
      canvas.style.touchAction='none';
      bind(canvas,null,true);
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
    on(window,'blur',()=>{for(const id of pointers.keys())clear(id);taps.clear();});
    return ()=>{events.abort();pad.remove();pointers.clear();taps.clear();canvas.style.touchAction=old;};
  }
  return {read,attach,consume:()=>taps.clear()};
}
