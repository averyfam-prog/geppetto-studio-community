// Portable, offline workshop interpreter. Keep this factory self-contained:
// workshop projects receive its source along with the editor.
export function sketchTools(){
  const clip=(x,min,max)=>Math.round(Math.max(min,Math.min(max,x))*100)/100;
  const styles={
    explorer:['biped',1.8,'#16786f','#ffcf72'],
    robot:['biped',1.65,'#45668b','#6deee2'],
    fox:['quadruped',1.1,'#c25732','#ffcf72'],
    wolf:['quadruped',1.3,'#68798d','#e7f4ff'],
    cat:['quadruped',.75,'#736180','#ffc7b2'],
    dog:['quadruped',.95,'#b57642','#543531'],
    horse:['quadruped',1.9,'#895340','#392b34']
  };
  function preset(style){
    const [skeleton,height,color,accent]=styles[style];
    return {skeleton,style,height,color,accent,legs:1,width:1,headSize:1,reach:1,back:1};
  }
  const palette={red:'#c7443c',orange:'#e27332',yellow:'#ffd547',gold:'#f1b83b',green:'#348455',
    teal:'#16786f',blue:'#336ed0',navy:'#293e64',purple:'#9059cd',violet:'#7854ca',pink:'#dc7097',
    black:'#252434',white:'#f9f4e6',cream:'#ffe7c5',silver:'#a8b2bf',gray:'#727782',grey:'#727782',
    brown:'#86543d',cyan:'#4adbe0',turquoise:'#26bbac',mint:'#71dbc2',tan:'#c99c6c',rust:'#b94b2c'};
  const items='hair hat scarf glasses mask cape wings backpack dress boots vest beard eyes antenna antlers mane helmet spots star pole belt pants coat'.split(' ');
  function details(input){
    if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Check character details.');
    const out={};
    for(const [key,value] of Object.entries(input)){
      if(items.includes(key)&&typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value))out[key]=value;
      else if(['smile','fluffy','longNeck','bald'].includes(key)&&value===true)out[key]=true;
      else if(key==='hairLength'&&[1,2,3].includes(value))out[key]=value;
      else throw Error('Check character details.');
    }
    return out;
  }
  function edit(text,source){
    const original=source.details??(source.meshMode==='adventure'?{}:source.style==='explorer'?{scarf:source.accent,backpack:'#754233'}:
      source.style==='horse'?{mane:source.accent}:{});
    const body={...source},d={...original},traits=[];
    const defaults={hair:'#543225',eyes:'#286d91',scarf:'#d4383d',hat:'#aa7042',beard:'#543225',
      glasses:'#241c28',boots:'#643624',mask:'#aa283c',cape:'#c53144',wings:'#72ccbf',mane:'#502d20',
      backpack:'#855234',star:'#ffcb30',helmet:'#d4e6f2',antlers:'#76472c',pole:'#9a6637'};
    const animal=body.skeleton==='quadruped';
    const aliases={spectacles:'glasses',antennae:'antenna',shoes:'boots',shirt:'coat',fur:'coat',jacket:'coat',
      trousers:'pants',smiling:'smile',smilingface:'smile',pack:'backpack',moustache:'beard',cap:'hat',eye:'eyes'};
    for(const phrase of text.toLowerCase().replace(/walking (stick|staff)/g,'pole').split(/[,;.]|\band\b|\bthen\b/)){
      const words=phrase.match(/#[a-f0-9]{6}\b|[a-z]+/g)||[];
      if(body.style==='explorer'){
        const broad=words.some(w=>['broad','broader','wide','wider','bigger'].includes(w));
        const narrow=words.some(w=>['slim','slimmer','narrow','narrower','smaller'].includes(w));
        for(const key of ['shoulders','waist','hips']){
          if(!words.includes(key)||broad===narrow)continue;
          body[key]=clip((body[key]??1)+(broad ? .1:-.1),.85,1.15);
          if(body.meshMode!=='adventure')body.meshMode='sculpted';
          traits.push(key+' '+Math.round(body[key]*100)+'%');
        }
      }
      const keys=words.map(w=>Object.hasOwn(aliases,w)?aliases[w]:w)
        .filter(k=>items.includes(k)||k==='smile'||k==='fluffy');
      if(!keys.length)continue;
      const remove=/\b(remove|delete|without|no|take off|lose)\b/.test(phrase);
      const color=words.find(w=>w.startsWith('#')||Object.hasOwn(palette,w));
      const hex=palette[color]||color;
      for(let k of new Set(keys)){
        if(k==='hair'&&animal)k='mane';
        if(animal&&['dress','pants','star','vest','pole','belt'].includes(k))continue;
        if(!animal&&['spots','mane','fluffy'].includes(k))continue;
        if(remove){
          if(k==='coat')continue;
          delete d[k];
          if(k==='hair')d.bald=true;
          if(k==='mane')delete d.hair;
          if(k==='hair'||k==='mane')delete d.hairLength;
          traits.push('removed '+k);continue;
        }
        if(k==='hair'||k==='mane'){
          delete d.bald;
          const n=d.hairLength||1;
          d.hairLength=/\blonger\b/.test(phrase)?Math.min(3,n+1):/\bshorter\b/.test(phrase)?Math.max(1,n-1):
            /\blong\b/.test(phrase)?3:/\bshort\b/.test(phrase)?1:n;
        }
        if(k==='coat'){
          if(!hex)continue;
          body.color=hex;
        }
        if(k==='smile'||k==='fluffy')d[k]=true;
        else d[k]=hex||d[k]||defaults[k]||body.accent;
        traits.push(k==='hair'?['','short hair','shoulder-length hair','long hair'][d.hairLength]:k);
      }
    }
    if(traits.length)body.details=d;
    return {body,traits};
  }
  function describe(text,source){
    const s=text.trim().toLowerCase().replace(/[-–]/g,' ').replace(/long legged/g,'long legs').replace(/short legged/g,'short legs');
    const traits=[];
    let style=s.match(/\b(robot|wolf|cat|fox|dog|horse|explorer)\b/)?.[1];
    if(!style){
      if(/\b(biped|two legs?|two legged|2 legs?|human|person|humanoid|girl|boy|man|woman|hiker|knight|ranger)\b/.test(s))style='explorer';
      if(/\b(animal|four legs?|4 legs?|four legged|quadruped)\b/.test(s))style='fox';
    }
    const body=preset(style||source?.style||'explorer');
    if(source&&body.skeleton===source.skeleton){
      for(const key of ['legs','width','headSize','reach','back'])body[key]=source[key];
      if(!style||style===source.style)Object.assign(body,source);
    }
    if(style)traits.push(style);
    const height=s.match(/\b(\d+(?:\.\d+)?)\s*(cm|m|meters?|metres?)\b/);
    if(height){body.height=clip(Number(height[1])/(height[2]==='cm'?100:1),.65,2.4);traits.push(body.height+' m');}
    else if(/\b(tall|giant|large|huge)\b(?!\s+(?:head|ears|tail|arms|legs))/.test(s)){body.height=body.skeleton==='biped'?2.15:1.6;traits.push('tall');}
    else if(/\b(short|small|little|tiny)\b(?!\s+(?:head|ears|tail|arms|legs))/.test(s)){body.height=body.skeleton==='biped'?1.3:.72;traits.push('short');}
    function set(pattern,key,value){
      const match=s.match(pattern);
      if(match){body[key]=value;traits.push(match[0]);}
    }
    set(/\b(lean|slim|thin|narrow|skinny)\b/,'width',.82);
    set(/\b(stocky|stout|broad|big build|wide|chunky|bulky|plump)\b/,'width',1.26);
    set(/\b(long legs?|lanky|leggy)\b/,'legs',1.24);
    set(/\b(short legs?|stubby legs?)\b/,'legs',.76);
    set(/\b(big|huge|large|oversized|round) head\b/,'headSize',1.32);
    set(/\b(tiny|small) head\b/,'headSize',.78);
    if(body.skeleton==='quadruped'){
      set(/\b(long|bushy) tail\b/,'reach',1.4);
      set(/\b(short|stubby) tail\b/,'reach',.55);
      set(/\blong (body|back)\b/,'back',1.28);
      set(/\bshort (body|back)\b/,'back',.8);
    }else{
      set(/\blong arms?\b/,'reach',1.35);
      set(/\bshort arms?\b/,'reach',.7);
    }
    const colors=s.match(/#[a-f0-9]{6}\b|\b[a-z]+\b/g)?.filter(c=>c.startsWith('#')||Object.hasOwn(palette,c))??[];
    if(colors.length){body.color=palette[colors[0]]??colors[0];traits.push(colors[0]);}
    if(colors[1]){body.accent=palette[colors[1]]??colors[1];traits.push(colors[1]);}
    const extras=edit(text,body);
    if(extras.traits.length){
      Object.assign(body,extras.body);
      traits.push(...extras.traits);
    }
    return {body,traits};
  }

  // Work only from pixels. No sample IDs, path order or user labels reach this function.
  function read({data,width:w,height:h},override='auto'){
    if(!Number.isInteger(w)||!Number.isInteger(h)||w<16||h<16||w*h>1000000||data.length!==4*w*h)throw Error('Invalid image dimensions');
    const mask=new Uint8Array(w*h),q=new Int32Array(w*h);
    const grey=i=>(data[4*i]*3+data[4*i+1]*6+data[4*i+2])/10;
    const edge=[];
    for(let i=0;i<w*h;i+=3)if(i<w*3||i>=w*(h-3)||i%w<3||i%w>=w-3)edge.push(grey(i));
    edge.sort((a,b)=>a-b);
    const paper=edge[Math.floor(edge.length/2)],dark=paper>128;
    for(let i=0;i<mask.length;i++){
      const d=dark?paper-grey(i):grey(i)-paper;
      if(d>Math.max(36,Math.abs(paper-128)*.31)&&data[4*i+3]>90)mask[i]=1;
    }
    // Remove dust and tiny components, keeping disconnected hands and feet.
    let x0=w,y0=h,x1=0,y1=0,pixels=0,r=0,g=0,b=0,paint=0;
    const ink=[0,0,0];
    const offsets=[-w-1,-w,-w+1,-1,1,w-1,w,w+1];
    for(let i=0;i<mask.length;i++){
      if(mask[i]!==1)continue;
      let end=1;q[0]=i;mask[i]=2;
      for(let j=0;j<end;j++){
        const k=q[j];
        for(const offset of offsets){
          const t=k+offset;
          if(mask[t]===1&&Math.abs(t%w-k%w)<=1){mask[t]=2;q[end++]=t;}
        }
      }
      if(end<Math.max(9,w*h*.00015))continue;
      pixels+=end;
      for(let j=0;j<end;j++){
        const k=q[j],x=k%w,y=Math.floor(k/w);
        mask[k]=3;
        x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
        const a=data[4*k],c=data[4*k+1],d=data[4*k+2];
        ink[0]+=a;ink[1]+=c;ink[2]+=d;
        if(Math.max(a,c,d)-Math.min(a,c,d)>50){r+=a;g+=c;b+=d;paint++;}
      }
    }
    const W=x1-x0+1,H=y1-y0+1;
    if(H<h*.16||W<w*.07||pixels<60)return {error:'Draw a larger full figure with a head and separated feet.'};
    if(pixels/(W*H)>.64)return {error:'Too much solid ink. Try a simple outline on plain paper.'};
    // Flood from all edges. Treat enclosed outlines as a single solid limb.
    let end=0;
    function outside(i){if(mask[i]<3){mask[i]=4;q[end++]=i;}}
    for(let x=0;x<w;x++){outside(x);outside(w*(h-1)+x);}
    for(let y=0;y<h;y++){outside(w*y);outside(w*y+w-1);}
    for(let j=0;j<end;j++){
      const i=q[j];
      if(i%w)outside(i-1);
      if((i+1)%w)outside(i+1);
      if(i>=w)outside(i-w);
      if(i<w*(h-1))outside(i+w);
    }
    const rows=[];
    for(let y=y0;y<=y1;y++){
      const runs=[];
      for(let x=x0;x<=x1;x++){
        if(mask[y*w+x]===4)continue;
        const last=runs.at(-1);
        if(last&&x-last[1]<=Math.max(2,W*.016))last[1]=x;
        else runs.push([x,x]);
      }
      rows.push(runs);
    }
    const row=t=>rows[Math.min(H-1,Math.floor(t*H))];
    const span=runs=>runs.length?runs.at(-1)[1]-runs[0][0]+1:0;
    const middle=arr=>arr.length?arr.sort((a,b)=>a-b)[Math.floor(arr.length/2)]:0;
    const band=(lo,hi)=>rows.slice(Math.floor(lo*H),Math.ceil(hi*H));
    const lower=band(.72,.94);
    const votes=lower.map(line=>line.length);
    const two=votes.filter(n=>n===2).length/lower.length;
    const many=votes.filter(n=>n>=3&&n<=5).length/lower.length;
    const aspect=W/H,stance=middle(lower.map(span))/H;
    const central=band(.32,.57);
    const trunk=middle(central.map(line=>Math.max(0,...line.map(([l,r])=>r-l+1))))/H;
    const upper=band(.06,.27).filter(line=>line.length);
    const center=middle(upper.map(line=>(line[0][0]+line.at(-1)[1])/2));
    const bias=Math.abs((center-x0)/W-.5);
    // A raised hand, a walking stick or a bag can cross the lower band.
    // Prefer persistent paired feet for upright figures.
    const four=votes.filter(n=>n>=4&&n<=5).length/lower.length;
    const profile=aspect>1.35&&bias>.15;
    const autoQuad=profile||four>.35||(many>.34&&aspect>.95)||(aspect>1.04&&(stance>.52||trunk>.58))||
      (aspect>.84&&trunk>.48&&bias>.16);
    const uncertain=autoQuad?four<.5:two<.55||aspect>1.05;
    const quad=override==='auto'?autoQuad:override==='quadruped';
    if(override==='auto'&&(many+two<.2||aspect<.14||aspect>3.7))return {error:'Feet are unclear. Separate the legs, or select 2 or 4 legs manually.'};
    // Trace negative space between feet upward to the crotch or belly.
    // Hands, a tail and hiking poles can make the outer silhouette wider.
    const gaps=line=>line.slice(1).map(([right],i)=>({left:line[i][1],right}));
    let split=.85;
    let gap;
    for(let t=.88;t>=.68;t-=.01){
      const line=row(t);
      if(line.length<2||line.length>5)continue;
      const choices=gaps(line);
      const best=choices.sort((a,b)=>(b.right-b.left)-(a.right-a.left))[0];
      if(!gap||best.right-best.left>gap.right-gap.left){gap=best;split=t;}
    }
    for(;gap&&split>.3;split-=.01){
      const mid=(gap.left+gap.right)/2;
      const next=gaps(row(split-.01)).find(g=>g.left<mid&&g.right>mid);
      if(!next||next.right-next.left>1.65*(gap.right-gap.left)+.04*W)break;
      gap=next;
    }
    const legFraction=1-split;
    // Horizontal flat tops and a rectangular chest suggest a boxy shell.
    const dome=band(.13,.29).filter(line=>line.length===1).map(span);
    const typicalHead=middle(dome);
    const boxed=!quad&&trunk>.22&&dome.length>.1*H&&typicalHead>.24*H&&
      middle(dome.map(width=>Math.abs(width-typicalHead)))<.014*H;
    const body=preset(quad?'fox':boxed?'robot':'explorer');
    body.legs=clip(1+(legFraction-(quad ? .4:.44))*1.55,.75,1.25);
    body.width=clip(quad?1+(trunk-.8)*.3:.88+trunk*.87,.8,1.3);
    const headSpan=middle(upper.map(line=>Math.max(...line.map(([l,r])=>r-l+1))))/H;
    body.headSize=clip(headSpan<.065?1:.67+headSpan*(quad?1.22:1.95),.75,1.35);
    if(quad){
      body.back=clip(.58+stance*.61,.78,1.3);
      body.reach=clip(.66+Math.max(0,aspect-stance)*.64,.55,1.4);
    }else{
      body.reach=clip(.76+aspect*.47,.65,1.4);
    }
    if(paint>pixels*.06)body.color='#'+[r,g,b].map(v=>Math.round(v/paint).toString(16).padStart(2,'0')).join('');
    // Retain only normalized measurements, never the source bitmap.
    const limbSpan=middle(lower.filter(line=>line.length>=2).flatMap(line=>line.map(([l,r])=>r-l+1)))/H;
    const drawing={
      literal:0,
      ink:paint>pixels*.06?body.color:'#'+ink.map(v=>Math.round(v/pixels).toString(16).padStart(2,'0')).join(''),
      limb:clip((limbSpan||.08)/.095,.24,1.22),
      torso:clip(trunk/(quad? .86:.25),.38,1.4),
      head:clip((headSpan||.18)/(quad? .3:.265),.62,1.45)
    };
    const typical=middle([...votes]);
    const legRow=lower.find(line=>line.length===typical)||row(.83);
    return {body,drawing,uncertain,detected:autoQuad?'quadruped':'biped',count:middle(votes),
      legFraction:clip(legFraction,0,1),bounds:{x0,x1,y0,y1},split:y0+Math.floor(split*H),
      feet:legRow.map(([l,r])=>[(l+r)/2,y0+rows.indexOf(legRow)])};
  }
  function drawing(value){
    if(!value||typeof value.ink!=='string'||!/^#[a-f0-9]{6}$/i.test(value.ink))throw Error('Invalid drawing color.');
    const out={ink:value.ink};
    for(const [key,min,max] of [['literal',0,100],['limb',.24,1.22],['torso',.38,1.4],['head',.62,1.45]]){
      const n=value[key];
      if(!Number.isFinite(n)||n<min||n>max)throw Error('Invalid drawing measurements.');
      out[key]=n;
    }
    return out;
  }
  function inkColor(base,fit){
    if(!fit?.literal)return base;
    return '#'+[1,3,5].map(i=>{
      const a=parseInt(base.slice(i,i+2),16),b=parseInt(fit.ink.slice(i,i+2),16);
      return Math.round(a+(b-a)*fit.literal/100).toString(16).padStart(2,'0');
    }).join('');
  }
  // Describe the fitted definition, including changes from sliders and edits.
  function summary(body){
    const color=hex=>{
      const names={'#16786f':'teal','#ffcf72':'gold','#45668b':'steel blue','#6deee2':'cyan',
        '#c25732':'rust','#68798d':'gray','#736180':'purple','#b57642':'brown','#895340':'brown'};
      return names[hex]||Object.keys(palette).find(k=>palette[k]===hex)||hex;
    };
    const type=body.style==='explorer'&&body.meshMode?body.meshMode+' explorer':body.style;
    const traits=[color(body.accent)+' trim'];
    const size=(value,small,big)=>{if(value<.91)traits.push(small);else if(value>1.09)traits.push(big);};
    size(body.width,'a lean build','a stocky build');
    size(body.headSize,'a small head','a big head');
    size(body.legs,'short legs','long legs');
    if(body.skeleton==='quadruped')size(body.reach,'a short tail','a long tail');
    else size(body.reach,'short arms','long arms');
    const d=body.details||{};
    for(const [key,value] of Object.entries(d)){
      if(key==='coat'||key==='hairLength')continue;
      const length=key==='hair'?(['','','shoulder-length ','long '][d.hairLength]||''):'';
      const label=key==='longNeck'?'a long neck':key==='fluffy'?'a fluffy tail':key;
      traits.push(typeof value==='string'?length+color(value)+' '+label:label);
    }
    return Math.round(body.height*100)+' cm '+color(inkColor(body.color,body.drawing))+' '+type+' with '+traits.join(', ')+'.';
  }
  return {read,describe,styles,preset,edit,details,summary,drawing,inkColor};
}
