// Curated strokes for repeatable browser tests. Jitter changes the pixels,
// and the reader receives only the flattened image.
function practiceDrawings(){
  const examples=[
    ['Long stride','biped',[
      [134,38,142,21,158,15,175,20,183,39,178,53,161,60,142,55,134,38],
      [158,60,155,82,161,113],[94,109,129,79,157,77,189,81,212,110],
      [115,213,139,162,161,113,181,162,192,216],[114,213,99,214],[191,216,208,217]]],
    ['Boxy bot','biped',[
      [117,28,203,28,203,78,117,78,117,28],[135,47,144,47],[175,47,185,47],[146,64,171,64],
      [160,77,160,89],[116,92,200,90,206,159,114,157,116,92],[113,93,89,113,87,156],
      [201,92,228,104,231,151],[135,158,137,214,120,215],[184,159,182,214,202,214]]],
    ['Waving','biped',[
      [175,44,165,26,141,22,125,43,130,64,152,74,171,66,175,44],
      [150,73,149,114,151,143],[115,141,118,97,152,92,199,84,202,38],
      [202,38,191,18],[202,38,206,14],[202,38,219,22],[119,207,152,142,194,207]]],
    ['Running dog','quadruped',[
      [90,95,80,64,59,54,37,75,13,88,33,102,64,97,82,114,160,117,229,109,257,77,277,71],
      [84,115,68,165,36,195],[106,117,119,168,115,202],[191,114,183,154,165,202],[223,110,250,161,273,190]]],
    ['Low rider','quadruped',[
      [86,114,66,67,41,77,33,97,16,101,34,123,73,129,107,140,224,138,243,123,236,103,86,114],
      [241,119,270,105,285,74],[82,134,73,164],[113,140,106,164],[194,138,189,164],[220,138,228,165]]],
    ['High stepper','quadruped',[
      [48,76,38,69,58,40,71,23,80,37,113,86,169,84,218,79,252,96,258,132],
      [49,75,74,60,100,101,203,98,217,82],[102,100,86,212],[125,100,130,212],[183,97,174,211],[205,95,223,211]]]
  ];
  function draw(ctx,index,seed=1,noise=1,mirror=false){
    const {width:w,height:h}=ctx.canvas;
    let state=seed;
    const rnd=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
    ctx.save();
    ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
    ctx.translate(w/2,h/2);
    ctx.scale(w/320*(mirror?-1:1),h/240);
    ctx.rotate((rnd()-.5)*.13*noise);
    ctx.translate(-160,-120);
    ctx.lineCap=ctx.lineJoin='round';ctx.strokeStyle=['#203655','#864235','#25664d','#202020'][seed%4];
    for(const pts of examples[index][2]){
      ctx.lineWidth=1.7+rnd()*2;
      ctx.beginPath();ctx.moveTo(pts[0],pts[1]);
      for(let i=2;i<pts.length;i+=2){
        const x=pts[i-2],y=pts[i-1],dx=pts[i]-x,dy=pts[i+1]-y;
        const n=Math.ceil(Math.hypot(dx,dy)/6);
        for(let j=1;j<=n;j++)ctx.lineTo(x+j*dx/n+(rnd()-.5)*noise*2.2,y+j*dy/n+(rnd()-.5)*noise*2.2);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  return {examples,draw};
}
function sketchPanel({$,tab,setLiteral,tools,getBody,apply,chooseLook}){
  const {draw,examples}=practiceDrawings();
  const pad=$('#paper'),ctx=pad.getContext('2d',{willReadFrequently:true});
  const W=320,H=240,undo=[];
  const ink=document.createElement('canvas');
  ink.width=W;ink.height=H;
  const pen=ink.getContext('2d',{willReadFrequently:true});
  const snapshot=()=>pen.getImageData(0,0,W,H);
  const remember=()=>{undo.push(snapshot());if(undo.length>20)undo.shift();};
  const field=$('#fit');
  function say(text,warn=false){field.textContent=text;field.dataset.warn=warn?'yes':'no';}
  let pointer,origin,mode='Draw',crop=false,result,prior,oldName,revision=0;
  const gallery=$('#examples');
  for(const [name] of examples)gallery.add(new Option(name));
  const sheets=typeof workshopSheets==='function'?workshopSheets():[];
  const samples=[];
  for(const sheet of sheets){
    sheet.names.forEach((name,index)=>{
      samples.push({sheet,name,index,expected:sheet.labels[index]});
      gallery.add(new Option(name));
    });
  }
  const sampleAt=()=>samples[gallery.selectedIndex-examples.length];
  const nameFor=s=>s[0].toUpperCase()+s.slice(1);
  function drawOverlay(){
    ctx.drawImage(ink,0,0);
    if(!result)return;
    const {x0,x1,y0,y1}=result.bounds;
    ctx.strokeStyle='#308ca0';ctx.lineWidth=1;ctx.setLineDash([4,4]);
    ctx.strokeRect(x0-3,y0-3,x1-x0+6,y1-y0+6);
    const hip=y0+Number($('#hip').value)*(y1-y0)/100;
    ctx.setLineDash([]);ctx.lineWidth=2;ctx.strokeStyle='#db7133';
    ctx.beginPath();ctx.moveTo(x0-4,hip);ctx.lineTo(x1+4,hip);ctx.stroke();
    ctx.fillStyle='#0c9887';
    for(const [x,y] of result.feet){ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill();}
    $('#hipRead').textContent=$('#hip').value+'%';
  }
  let fitVersion=0;
  function invalidate(){
    fitVersion++;
    result=null;$('#corrections').hidden=true;say('');drawOverlay();
  }
  let photo;
  function discardPhoto(){photo?.img.close();photo=null;}
  function clear(){discardPhoto();pen.fillStyle='#fff';pen.fillRect(0,0,W,H);invalidate();}
  clear();
  let erasing=false;
  function enlarge(on){
    $('#drawing').classList.toggle('large',on);
    $('#expand').textContent=on?'Done':'Expand';
  }
  $('#expand').onclick=()=>enlarge(!$('#drawing').classList.contains('large'));
  $('#saveDrawing').onclick=()=>{
    const link=document.createElement('a');
    link.href=ink.toDataURL();link.download='studio-sketch.png';link.click();
  };
  function erase(on){erasing=on;$('#erase').setAttribute('aria-pressed',String(on));}
  $('#erase').onclick=()=>{cropMode(false);erase(!erasing);};
  $('#inkColor').oninput=()=>{cropMode(false);erase(false);};
  function cropMode(on){if(on)erase(false);crop=on;$('#crop').setAttribute('aria-pressed',String(on));}
  $('#clear').onclick=()=>{remember();clear();cropMode(false);erase(false);};
  $('#undo').onclick=()=>{discardPhoto();if(undo.length)pen.putImageData(undo.pop(),0,0);invalidate();};
  $('#crop').onclick=()=>{cropMode(!crop);invalidate();if(crop)say('Drag a rectangle around one character.');};
  const point=e=>{
    const r=pad.getBoundingClientRect();
    return [Math.max(0,Math.min(W,(e.clientX-r.left)*W/r.width)),Math.max(0,Math.min(H,(e.clientY-r.top)*H/r.height))];
  };
  pad.onpointerdown=e=>{
    if(mode!=='Draw'||pointer!=null||e.button!==0)return;
    pointer=e.pointerId;pad.setPointerCapture(pointer);origin=point(e);
    invalidate();
    if(crop)return;
    discardPhoto();remember();
    pen.strokeStyle=erasing?'#ffffff':$('#inkColor').value;
    pen.lineCap=pen.lineJoin='round';pen.lineWidth=erasing?16:3;
    pen.beginPath();pen.moveTo(...origin);pen.lineTo(origin[0]+.1,origin[1]);pen.stroke();drawOverlay();
  };
  pad.onpointermove=e=>{
    if(e.pointerId!==pointer)return;
    const [x,y]=point(e);
    if(crop){
      drawOverlay();
      ctx.lineWidth=2;ctx.strokeStyle='#d66611';
      ctx.strokeRect(...origin,x-origin[0],y-origin[1]);
    }else{
      pen.lineTo(x,y);pen.stroke();drawOverlay();
    }
  };
  function place(img,x,y,w,h){
    pen.fillStyle='#fff';pen.fillRect(0,0,W,H);result=null;
    $('#corrections').hidden=true;say('');
    const scale=Math.min((W-8)/w,(H-8)/h);
    pen.drawImage(img,x,y,w,h,(W-w*scale)/2,(H-h*scale)/2,w*scale,h*scale);
    drawOverlay();
  }
  pad.onpointerup=e=>{
    if(e.pointerId!==pointer)return;
    pointer=null;
    if(!crop)return;
    const [x,y]=point(e),[u,v]=origin;
    const w=Math.abs(x-u),h=Math.abs(y-v);
    cropMode(false);drawOverlay();
    if(w<12||h<12){say('Select a larger area.',true);return;}
    remember();
    const left=Math.min(x,u),top=Math.min(y,v);
    if(photo){
      place(photo.img,(left-photo.left)/photo.scale,(top-photo.top)/photo.scale,w/photo.scale,h/photo.scale);
    }else place(pad,left,top,w,h);
    discardPhoto();
    fit();
  };
  pad.onlostpointercapture=e=>{if(e.pointerId===pointer){pointer=null;drawOverlay();}};
  $('#photo').onclick=()=>$('#imageFile').click();
  $('#imageFile').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';
    if(!file)return;
    fitVersion++;
    const token=++revision;
    try{
      if(file.size>16*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error();
      const image=await createImageBitmap(file);
      if(token!==revision){image.close();return;}
      discardPhoto();remember();
      place(image,0,0,image.width,image.height);cropMode(false);
      const scale=Math.min((W-8)/image.width,(H-8)/image.height);
      photo={img:image,scale,left:(W-image.width*scale)/2,top:(H-image.height*scale)/2};
      say('Fit the whole image, or tap Crop and drag around one character.');
    }catch{say('Use a PNG, JPEG or WebP under 16 MB.',true);}
  };
  const likeness=$('#literal');
  function displayLiteral(){
    const value=likeness.value+'%';
    $('#literalValue').textContent=value;
    likeness.setAttribute('aria-valuetext',value+' literal');
    $('#likeness').hidden=mode!=='Examples'&&mode!=='Draw'&&!getBody().drawing;
  }
  likeness.oninput=()=>{
    displayLiteral();
    setLiteral(likeness.valueAsNumber);
  };
  function use(body,name=nameFor(body.style)){
    if(result)body.drawing={...result.drawing,literal:likeness.valueAsNumber};
    const s=body.skeleton;
    prior={...getBody()};oldName=$('#name').value;
    apply(body,name);
    $('#corrections').hidden=false;
    $('#hipSetting').hidden=!result;
    $('#look').replaceChildren(...Object.keys(tools.styles).filter(k=>tools.styles[k][0]===s).map(k=>new Option(nameFor(k),k)));
    $('#look').value=body.style;
  }
  $('#restore').onclick=()=>{if(prior)apply(prior,oldName);invalidate();};
  $('#tune').onclick=()=>tab(0);
  $('#look').onchange=e=>chooseLook(e.target.value);
  $('#hip').oninput=()=>{
    if(!result)return;
    const body=getBody();
    const value=1-Number($('#hip').value)/100;
    const legs=1+(value-(body.skeleton==='biped' ? .44:.4))*1.55;
    apply({...body,legs:Math.max(.75,Math.min(1.25,Math.round(legs*100)/100))},$('#name').value);
    drawOverlay();
  };
  function fit(){
    enlarge(false);cropMode(false);erase(false);
    const guess=tools.read(snapshot(),$('#force').value);
    invalidate();
    if(guess.error){say(guess.error,true);return;}
    result=guess;
    const b=guess.body,legs=b.skeleton==='biped'?2:4;
    $('#hip').value=Math.round((1-guess.legFraction)*100);
    use(b);drawOverlay();
    const expected=mode==='Examples'?(sampleAt()?.expected??examples[gallery.selectedIndex][1][0].toUpperCase()):null;
    const miss=expected&&expected!==guess.detected[0].toUpperCase();
    const manual=$('#force').value!=='auto';
    const msg=manual?'Manual fit':miss?'Mismatch':guess.uncertain?'Check this fit':'Estimated';
    const compare=expected?' · expected '+(expected==='B'?2:4):'';
    say(msg+' · '+legs+' legs'+compare+'. '+guess.count+' separate marks in the lower band. Orange line = hip estimate.',!manual&&(miss||guess.uncertain));
  }
  const cached=typeof workshopVision==='function'?workshopVision():{};
  function applyVision(fit,pixels,local,source){
    const {style,details={}}=typeof fit==='string'?{style:fit}:fit;
    const preset=tools.preset(style);
    const guess=tools.read(pixels,preset.skeleton);
    if(guess.error){say(guess.error,true);return;}
    const body=guess.body;
    // Give unpainted samples contrasting wardrobe colors so related
    // characters are easy to tell apart on the trail.
    const index=gallery.selectedIndex;
    const swatches=['#16786f','#526993','#b34658','#ad643b','#85539a','#3582a6','#cf7436','#3f8756'];
    const example=mode==='Examples';
    if(body.color===tools.preset(body.style).color){
      body.color=example&&style==='explorer'?swatches[index%swatches.length]:preset.color;
    }
    Object.assign(body,{style,height:preset.height,accent:preset.accent});
    body.details=tools.details(details);
    // A multicolour drawing's average ink can combine distinct garments.
    if(details.coat)guess.drawing.ink=body.color=details.coat;
    $('#force').value='auto';
    result=guess;
    $('#hip').value=Math.round((1-guess.legFraction)*100);
    use(body,example?gallery.options[index].text:nameFor(style));drawOverlay();
    say(source+' · '+nameFor(style)+' · '+(body.skeleton==='biped'?2:4)+' legs. Local fit · '+nameFor(local.body.style)+'.');
  }
  // Only an explicitly enabled HTTPS workshop advertises this action.
  const route=document.querySelector('meta[name="studio-vision"]')?.content;
  if(route){
    const button=document.createElement('button');
    button.id='visionFit';
    button.textContent='Ask Geppetto · Send sketch to LAN';
    $('#drawing').append(button);
    button.onclick=async()=>{
      if(pointer!=null)return;
      enlarge(false);cropMode(false);erase(false);
      const pixels=snapshot(),local=tools.read(pixels);
      if(local.error){say(local.error,true);return;}
      const version=++fitVersion,before=JSON.stringify(getBody()),name=$('#name').value;
      const current=()=>version===fitVersion&&before===JSON.stringify(getBody())&&
        name===$('#name').value&&document.body.classList.contains('editing')&&!$('#create').hidden;
      button.disabled=true;
      say('Reading this sketch on the local network…');
      try{
        const response=await fetch(route,{method:'POST',headers:{'Content-Type':'application/octet-stream'},
          body:pixels.data,redirect:'error',signal:AbortSignal.timeout(35000)});
        if(!response.ok)throw Error();
        const fit=await response.json();
        if(!current())return;
        if(!Object.hasOwn(tools.styles,fit.style)){say('No clear character. Try cropping to one figure.',true);return;}
        applyVision(fit,pixels,local,'Vision');
      }catch{
        if(current())say('Vision unavailable. Fit sketch still works offline.',true);
      }finally{
        button.disabled=false;
        if(field.textContent.startsWith('Reading this sketch'))say('Fit canceled. Try again.');
      }
    };
  }
  $('#fitSketch').onclick=fit;
  $('#force').onchange=fit;
  function paintExample(target,index,img){
    const item=samples[index-examples.length];
    if(!item){draw(target,index,17+index,1.25);return;}
    const row=Math.floor(item.index/4),w=img.width/4,r=item.sheet.rows;
    const h=img.height*(r[row+1]-r[row]),scale=Math.min((W-8)/w,(H-8)/h);
    target.fillStyle='white';target.fillRect(0,0,W,H);
    target.drawImage(img,item.index%4*w,img.height*r[row],w,h,(W-w*scale)/2,(H-h*scale)/2,w*scale,h*scale);
  }
  const decoded=new Map();
  function imageFor(index){
    const sheet=samples[index-examples.length]?.sheet;
    if(!sheet)return null;
    if(!decoded.has(sheet)){
      const img=new Image();img.src=sheet.src;
      decoded.set(sheet,img.decode().then(()=>img));
    }
    return decoded.get(sheet);
  }
  async function example(){
    fitVersion++;
    const token=++revision;
    $('#force').value='auto';
    const index=gallery.selectedIndex;
    try{
      const img=await imageFor(index);
      if(token!==revision)return;
      paintExample(pen,index,img);
      const style=cached[gallery.options[index].text];
      if(!Object.hasOwn(tools.styles,style?.style??style)){fit();return;}
      invalidate();
      const pixels=snapshot();
      applyVision(style,pixels,tools.read(pixels),'Saved vision fit');
    }catch{say('Example unavailable.',true);}
  }
  $('#runTrials').onclick=async()=>{
    const button=$('#runTrials'),panel=$('#results');
    if(!panel.hidden){button.textContent='Run tests';panel.hidden=true;return;}
    panel.hidden=false;panel.replaceChildren();
    button.disabled=true;
    const scratch=document.createElement('canvas');
    scratch.width=W;scratch.height=H;
    const target=scratch.getContext('2d',{willReadFrequently:true});
    const summary=document.createElement('strong');panel.append(summary);
    let hits=0,uncertain=0;
    try{
      for(let i=0;i<gallery.length;i++){
        paintExample(target,i,await imageFor(i));
        const reading=tools.read(target.getImageData(0,0,W,H));
        const expected=examples[i]?.[1][0].toUpperCase()??samples[i-examples.length].expected;
        const prediction=reading.detected?.[0].toUpperCase();
        const match=prediction===expected;
        hits+=Number(match);uncertain+=Number(!!reading.uncertain);
        const row=document.createElement('button');
        row.textContent=(match?'✓ ':'× ')+gallery.options[i].text+' · '+(prediction?prediction==='B'?'2 legs':'4 legs':'retry')+(reading.uncertain?' ?':'');
        row.style.color=match?(reading.uncertain?'#ffd38e':'#9ae9cc'):'#ffae8a';
        row.onclick=()=>{gallery.selectedIndex=i;example();$('aside').scrollTop=0;};
        panel.append(row);
        summary.textContent=hits+' / '+(i+1)+' body types matched · '+uncertain+' flagged for review';
        if(i%5===0)await new Promise(resolve=>requestAnimationFrame(resolve));
      }
      const note=document.createElement('small');
      note.textContent='Synthetic examples only. This scores two versus four legs, not proportions or species. Tap a row to inspect it.';
      summary.after(note);
    }catch{summary.textContent='Could not read a test image.';}
    finally{button.disabled=false;button.textContent='Hide tests';}
  };
  $('#editExample').onclick=()=>{
    if(own)undo.push(own);
    own=snapshot();change('Draw');fit();
  };
  gallery.onchange=example;
  for(const [button,dx] of [['prev',-1],['next',1]])$('#'+button).onclick=()=>{
    gallery.selectedIndex=(gallery.selectedIndex+dx+gallery.length)%gallery.length;example();
  };
  const ideas=['A short stocky blue robot with gold trim and a big head','A lean silver wolf with long legs and a bushy tail',
    'A little orange cat with a long tail','A tall green explorer with a yellow scarf and long arms','A 185 cm brown horse with a black mane'];
  let idea=-1,lastBody,generated='',draft='';
  const brief=$('#brief');
  function sync(){
    const body=getBody(),style=nameFor(body.style),name=$('#name').value.trim();
    if(body.drawing)likeness.value=body.drawing.literal;
    displayLiteral();
    const model=body.style==='explorer'?nameFor(body.meshMode)+' ':'';
    $('#currentCharacter').textContent=(name&&name!==style?name+' · ':'')+model+style+' · '+Math.round(body.height*100)+' cm';
    const signature=JSON.stringify(body);
    if(signature===lastBody)return;
    lastBody=signature;
    if(brief.value!==generated&&brief.value.trim())draft=brief.value;
    generated=tools.summary(body);
    brief.value=generated;
    $('#resumeDraft').hidden=!draft;
    // A different body loaded outside Create invalidates the previous fit.
    if($('#create').hidden){
      if(mode==='Examples')change('Describe');
      else invalidate();
      history.length=0;$('#undoEdit').disabled=true;
    }
  }
  $('#resumeDraft').onclick=()=>{
    const previous=brief.value;
    brief.value=draft;draft=previous===generated?'':previous;
    $('#resumeDraft').hidden=!draft;
    brief.focus();
  };
  function describe(){
    const request=brief.value.trim();
    if(request===generated){say('This character is already in the preview.');return;}
    if(/^(?:please )?(?:add|give|remove|take off|make|change|put|delete)\b/i.test(request)&&tools.edit(request,getBody()).traits.length){
      brief.value=generated;change('Edit');editBox.value=request;editActive();return;
    }
    const {body,traits}=tools.describe($('#brief').value,$('#modify').checked?getBody():null);
    if(!traits.length){say('Try a supported character, size or color.',true);return;}
    brief.value=generated;result=null;use(body);say('Matched · '+traits.join(' · '));
  }
  $('#makeText').onclick=describe;
  $('#idea').onclick=()=>{
    if(brief.value!==generated&&brief.value.trim())draft=brief.value;
    idea=(idea+1)%ideas.length;brief.value=ideas[idea];describe();
  };
  const editBox=$('#editText'),history=[];
  function editActive(){
    const current=getBody(),name=$('#name').value;
    const {body,traits}=tools.edit(editBox.value,current);
    if(!traits.length){say('Try “add a red scarf”, “make the hair longer” or “remove the hat”.',true);return;}
    history.push({body:{...current},name});
    if(history.length>20)history.shift();
    invalidate();apply(body,name);
    $('#undoEdit').disabled=false;
    say('Updated '+name+' · '+traits.join(' · '));
    editBox.value='';editBox.blur();
  }
  $('#editActive').onclick=editActive;
  editBox.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)editActive();};
  $('#undoEdit').onclick=()=>{
    const last=history.pop();
    if(last){invalidate();apply(last.body,last.name);say('Undid last edit.');}
    $('#undoEdit').disabled=!history.length;
  };
  for(const button of document.querySelectorAll('[data-edit]'))button.onclick=()=>{
    editBox.value=button.dataset.edit;editActive();
  };
  const modes={Edit:$('#editMode'),Draw:$('#sketchMode'),Describe:$('#promptMode'),Examples:$('#testMode')};
  let own;
  function change(next){
    if(mode==='Draw')own=snapshot();
    mode=next;displayLiteral();revision++;discardPhoto();erase(false);
    cropMode(false);$('#force').value='auto';
    for(const [key,el] of Object.entries(modes))el.setAttribute('aria-pressed',String(key===mode));
    $('#words').hidden=next!=='Describe';
    $('#editingTools').hidden=next!=='Edit';
    $('#drawing').hidden=next==='Describe'||next==='Edit';
    if(next!=='Edit'){history.length=0;$('#undoEdit').disabled=true;}
    $('#galleryRow').hidden=$('#trialTools').hidden=next!=='Examples';
    if(next!=='Examples'){$('#results').hidden=true;$('#runTrials').textContent='Run tests';}
    $('#drawTools').hidden=$('#drawingHint').hidden=next!=='Draw';
    if(next==='Draw'&&own)pen.putImageData(own,0,0);
    invalidate();
    if(next==='Examples')example();
  }
  for(const [key,el] of Object.entries(modes))el.onclick=()=>change(key);
  change('Draw');
  $('#name').oninput=sync;
  sync();
  return sync;
}
