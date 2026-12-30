import {Vector3} from 'three/webgpu';

// A bounded, text-only view of game state. No game code or user strings in HTML.
export function hud({title='OUTRIDER',labels=['Hull','Armor'],hint=''}={}){
  const root=document.createElement('section');
  root.dataset.studioHud='';
  root.style.cssText='position:fixed;inset:0;pointer-events:none;color:#fff;font:700 clamp(11px,1.15vw,16px)/1.4 system-ui;letter-spacing:.08em;text-shadow:0 1px 4px #090f19;z-index:5';
  document.body.append(root);
  function node(parent,css,text=''){
    const el=document.createElement('div');
    el.style.cssText=css;el.textContent=text;parent.append(el);return el;
  }
  const glass='background:linear-gradient(110deg,#0c1925f5,#122030bf);border-left:3px solid #ffbc5c;padding:.8em 1em;';
  const panel=node(root,glass+'position:absolute;left:2%;top:3%;width:clamp(142px,19vw,280px);clip-path:polygon(0 0,100% 0,100% 85%,94% 100%,0 100%)');
  node(panel,'font:italic 900 1.3em system-ui;letter-spacing:.12em;color:#ffce80;margin-bottom:.45em;overflow-wrap:anywhere',title);
  const bars=labels.map((label,i)=>{
    const row=node(panel,'display:grid;grid-template-columns:4em 1fr 3em;gap:.45em;align-items:center;font-size:.86em;margin:.45em 0');
    node(row,'',label);
    const track=node(row,'background:#ffffff26;height:.6em;transform:skew(-16deg)');
    const fill=node(track,'height:100%;transform-origin:left;background:'+(i?'#ff7350':'#6cf7df'));
    const value=node(row,'text-align:right;font-variant-numeric:tabular-nums');
    return {fill,value};
  });
  const status=node(panel,'margin-top:.7em;color:#fff7da;font-size:.86em');
  const alert=node(root,'position:absolute;left:50%;top:5%;transform:translateX(-50%);background:#a92e19ed;padding:.55em 1.4em;text-align:center');
  alert.setAttribute('role','status');
  const footer=node(root,glass+'position:absolute;bottom:4%;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:.88em',hint);
  const result=node(root,glass+'position:absolute;left:50%;top:48%;transform:translate(-50%,-50%);text-align:center;font-size:1.7em;white-space:pre-line');
  const marker=node(root,'position:absolute;transform:translate(-50%,-50%) rotate(45deg);height:.9em;width:.9em;border:2px solid;box-shadow:0 0 9px currentColor');
  const point=new Vector3();
  const set=(el,text)=>{if(el.textContent!==text)el.textContent=text;el.hidden=!text;};
  return {
    update({values=[],message='',warning='',end='',target,camera,locked}){
      bars.forEach(({fill,value},i)=>{
        const n=Math.max(0,Math.min(100,Math.round(values[i]??0)));
        if(value.textContent!==n+'%'){fill.style.transform='scaleX('+n/100+')';value.textContent=n+'%';}
      });
      set(status,message);set(alert,end?'':warning);set(result,end);
      const narrow=innerWidth<780;
      alert.style.top=narrow?'33%':'5%';
      footer.hidden=narrow||!hint||navigator.maxTouchPoints>0;
      marker.hidden=true;
      if(target&&camera&&!end){
        camera.updateMatrixWorld();
        point.copy(target).project(camera);
        if(Math.abs(point.x)<.98&&Math.abs(point.y)<.95&&Math.abs(point.z)<1){
          marker.hidden=false;marker.style.left=50+50*point.x+'%';marker.style.top=50-50*point.y+'%';
          marker.style.color=locked?'#61ffed':'#ffcb74';
        }
      }
    },
    dispose(){root.remove();}
  };
}
