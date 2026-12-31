// One overlay per game. Native dialogs handle focus, Escape and background isolation.
export function ui(actions,{accent='#ffd38b',ink='#fff9e8',surface='#102437ed',font='system-ui'}={}){
  const root=document.createElement('aside');
  root.dataset.studioUi='';
  const style=document.createElement('style');
  style.textContent=`
  aside[data-studio-ui]{position:fixed;inset:0;pointer-events:none;z-index:40;font:clamp(14px,2vw,17px)/1.4 var(--font);color:var(--ink)}
  [data-studio-ui] [hidden]{display:none!important}
  aside[data-studio-ui]>:is(section,output,nav){position:absolute;max-height:30%;overflow:auto}
  aside[data-studio-ui]>section{left:max(10px,env(safe-area-inset-left));top:max(10px,env(safe-area-inset-top));max-width:48%;white-space:pre-line}
  aside[data-studio-ui]>output{right:10px;top:65px;max-width:36%}
  aside[data-studio-ui]>nav{bottom:max(10px,env(safe-area-inset-bottom));right:max(10px,env(safe-area-inset-right));max-width:46%;display:flex;flex-wrap:wrap;justify-content:end;pointer-events:auto}
  [data-studio-ui] :is(section,output,button,dialog){background:var(--surface);border:1px solid var(--accent);color:var(--ink);border-radius:10px;overflow-wrap:anywhere;padding:.6em}
  [data-studio-ui] button{font:inherit;min-height:44px;min-width:44px;cursor:pointer;margin:2px;touch-action:manipulation}
  [data-studio-ui] button:disabled{opacity:.6}
  [data-studio-ui] dialog{pointer-events:auto;max-width:min(82vw,35em);max-height:75dvh;padding:1.2em}
  [data-studio-ui] dialog::backdrop{background:#081325a8}
  [data-studio-ui] :is(strong,h2){color:var(--accent)}
  `;
  document.head.append(style);
  function node(tag,parent,text=''){
    const el=document.createElement(tag);
    el.textContent=text;parent.append(el);
    return el;
  }
  document.body.append(root);
  for(const [key,value] of Object.entries({accent,ink,surface,font}))root.style.setProperty('--'+key,value);
  const card=node('section',root),title=node('strong',card),body=node('div',card);
  const toast=node('output',root),bar=node('nav',root),modal=node('dialog',root);
  card.hidden=toast.hidden=true;
  toast.setAttribute('role','status');
  bar.setAttribute('aria-label','Game actions');
  modal.dataset.studioUi='';
  const buttons=new Map();
  function refresh(){
    const next=new Set();
    for(const {id,label,shortcut,touch,enabled} of actions.list()){
      if(!touch)continue;
      next.add(id);
      let button=buttons.get(id);
      if(!button){
        button=node('button',bar);
        button.dataset.action=id;
        // A drag on the stick can suppress the next compatibility click.
        // Activate an in-bounds touch release once, retaining native keyboard clicks.
        let touchId=null,released=null;
        const activate=()=>{actions.queue(id);button.blur()};
        button.onpointerdown=e=>{
          released=null;
          touchId=e.pointerType==='touch'?e.pointerId:null;
        };
        button.onpointercancel=()=>{touchId=null};
        button.onpointerup=e=>{
          if(touchId!==e.pointerId)return;
          touchId=null;
          if(button.disabled||!button.contains(document.elementFromPoint(e.clientX,e.clientY)))return;
          released=e.pointerId;activate();
        };
        button.onclick=e=>{
          const duplicate=released!==null&&(e.pointerId===released||e.detail>0);
          released=null;
          if(!duplicate)activate();
        };
        buttons.set(id,button);
      }
      if(button.textContent!==label)button.textContent=label;
      button.disabled=!enabled;
      button.title=shortcut?label+' ('+shortcut+')':label;
    }
    for(const [id,button] of buttons)if(!next.has(id)){button.remove();buttons.delete(id)}
  }
  function show(heading,lines=[],choices=[]){
    modal.replaceChildren();
    modal.setAttribute('aria-label',heading);
    node('h2',modal,heading);
    for(const line of lines)node('p',modal,line);
    for(const {label,action} of choices){
      const button=node('button',modal,label);
      button.disabled=!actions.list().some(b=>b.id===action&&b.enabled);
      button.onclick=()=>{if(actions.queue(action))modal.close()};
    }
    node('button',modal,'Close').onclick=()=>modal.close();
    if(!modal.open)modal.showModal();
  }
  refresh();
  return {refresh,show,close:()=>modal.close(),get paused(){return modal.open},
    help:()=>show('Controls',actions.list().map(a=>[a.label,a.shortcut,a.controller!=null?'Pad '+a.controller:''].filter(Boolean).join('  '))),
    notify(text){toast.textContent=text;toast.hidden=!text},
    card(heading,text){title.textContent=heading;body.textContent=text;card.hidden=!heading&&!text},
    dispose(){modal.close();root.remove();style.remove()}};
}
