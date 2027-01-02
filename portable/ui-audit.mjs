// Serialized into the inspection browser only. Bounds are CSS pixels.
export function auditUI(){
  const modal=document.querySelector('dialog[open]:modal');
  const controls=[...(modal??document).querySelectorAll('button,[role=button],a[href],input,select,textarea,.studio-player-stick')];
  const problems=[],active=[],labels=new Map();
  const warn=(code,control,hint,other)=>{if(problems.length<40)problems.push({code,control,hint,other})};
  for(const el of controls.slice(0,200)){
    // Chromium can lay out descendants of a collapsed details element on a bounds read.
    if(el.checkVisibility&&!el.checkVisibility())continue;
    const r=el.getBoundingClientRect(),style=getComputedStyle(el);
    if(!r.width||!r.height||style.visibility==='hidden')continue;
    const stick=el.classList.contains('studio-player-stick');
    const label=(el.getAttribute('aria-label')||el.getAttribute('aria-labelledby')?.split(/\s+/).map(id=>document.getElementById(id)?.innerText).join(' ')||
      el.labels?.[0]?.innerText||el.innerText||el.alt||(stick?'Movement stick':'')).trim().slice(0,96);
    const control={label,bounds:[r.x,r.y,r.width,r.height].map(Math.round)};
    if(el.closest('[hidden]')||style.opacity==='0')warn('hidden-control',control,'Remove hidden overrides or disable interaction');
    if(!label)warn('missing-name',control,'Provide an accessible name');
    const scope=el.closest('fieldset,nav,[role=group],section')??document;
    if(!labels.has(scope))labels.set(scope,new Map());
    const names=labels.get(scope);
    if(label&&names.has(label))warn(/^(un)?mute$|^enable audio$/i.test(label)?'duplicate-audio':'ambiguous-name',control,'Distinguish controls in this group',names.get(label));
    names.set(label,control);
    if(r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1)warn('offscreen',control,'Fit controls inside the viewport');
    if(el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2)warn('overflow',control,'Wrap text or increase space');
    if(el.disabled)continue;
    const top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    if(!el.contains(top))warn('obscured',control,'Check stacking, clipping and pointer events');
    for(const previous of active){
      const b=previous.r;
      if(!el.contains(previous.el)&&!previous.el.contains(el)&&Math.min(b.right,r.right)-Math.max(b.left,r.left)>2&&
        Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)>2)warn('overlap',control,'Separate interactive regions',previous.control);
    }
    active.push({el,r,control});
  }
  if(modal&&!modal.contains(document.activeElement))warn('focus-leak',{label:modal.getAttribute('aria-label')},'Move focus inside the active dialog');
  for(const el of document.querySelectorAll('[data-prompt-action]')){
    if((!modal||modal.contains(el))&&el.getClientRects().length&&!active.some(a=>a.el.dataset.action===el.dataset.promptAction))
      warn('inactive-prompt',{label:el.innerText.slice(0,96)},'Provide the prompted action or hide the hint');
  }
  const canvases=[...document.querySelectorAll('body>canvas')].map(c=>c.getBoundingClientRect());
  const area=Math.max(0,...canvases.map(r=>Math.max(0,Math.min(innerWidth,r.right)-Math.max(0,r.left))*
    Math.max(0,Math.min(innerHeight,r.bottom)-Math.max(0,r.top))));
  const coverage=area/(innerWidth*innerHeight);
  const touch=matchMedia('(pointer:coarse)').matches;
  const notes=[];
  if(touch&&canvases.length&&coverage<.5)notes.push({
    code:'small-play-area',fraction:coverage,hint:'Check portrait framing. Consider fit:true for perspective controls or document intentional fixed framing.'
  });
  if(touch&&!active.length&&!modal)notes.push({code:'check-touch-input',
    hint:'No visible interactive controls detected. Verify canvas gestures or a view-only scene.'});
  if(touch)for(const {r,control} of active.slice(0,40)){
    if(r.width<44||r.height<44||r.bottom<innerHeight*.3)
      notes.push({code:'touch-reach',control,hint:'Review target size and reach on a device.'});
  }
  return {notes,viewport:[innerWidth,innerHeight],examined:Math.min(200,controls.length),limited:controls.length>200||problems.length===40,problems};
}
