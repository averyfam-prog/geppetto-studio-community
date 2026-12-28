// Use the same logical keyboard codes for touch and desktop. Sample them
// before simulation so playback works even on a machine without touch.
export function playerControls({touch=true}={}){
  const pointers=new Map(), taps=new Set();
  function read(keys){
    const out=new Set([...keys,...taps]);

    for(const p of pointers.values()){
      if(p.key){out.add(p.key);continue;}
      if(p.turn){
        if(Math.abs(p.dx)>10)out.add(p.dx>0?'KeyE':'KeyQ');
        continue;
      }
      if(Math.abs(p.dx)>.32)out.add(p.dx>0?'KeyD':'KeyA');
      if(Math.abs(p.dy)>.32)out.add(p.dy>0?'KeyS':'KeyW');
      if(Math.hypot(p.dx,p.dy)>.84)out.add('ShiftLeft');
    }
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
    let stick;
    function clear(id){
      pointers.delete(id);
      if(stick===id){stick=null;nub.style.transform='';}
    }
    function bind(el,key,turn=false){
      on(el,'pointerdown',e=>{
        if(e.button!==0||el===pad&&stick!=null)return;
        el.setPointerCapture(e.pointerId);
        const p={key,turn,x:e.clientX,dx:0,dy:0};
        pointers.set(e.pointerId,p);
        if(key)taps.add(key);
        if(el===pad){stick=e.pointerId;move(e);}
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
      bind(pad);
      document.body.append(pad);
      // The example can hide the stick while choosing a character.
      pad.className='studio-player-stick';
    }
    on(window,'blur',()=>{for(const id of pointers.keys())clear(id);taps.clear();});
    return ()=>{events.abort();pad.remove();pointers.clear();taps.clear();canvas.style.touchAction=old;};
  }
  return {read,attach,consume:()=>taps.clear()};
}
