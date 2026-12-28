// Authoring only. The same short sentence is the portable record of the look.
// Do not include local paths, executable code, debug layers or a test buoy.
export function waterPrompt(id,seed,mood,changes){
  const tweaks=Object.entries(changes).map(([key,value])=>key+'='+value);
  return 'Use the '+id+' waterscape with '+mood+' lighting, seed '+seed+
    (tweaks.length?', '+tweaks.join(', '):'')+'.';
}

export function readWaterPrompt(text,records,api){
  const invalid='Paste the sentence from Copy prompt, including its final period.';
  if(typeof text!=='string'||text.length>4096) throw Error(invalid);
  const match=/^Use the ([a-z0-9-]+) waterscape with (natural|dawn|noon|overcast|moonlight) lighting, seed (\d{1,10})([^\r\n]*)\.$/.exec(text.trim());
  if(!match) throw Error(invalid);
  const [,id,mood,digits,tail]=match;
  const seed=Number(digits);
  if(seed>4294967295) throw Error('Seed must be between 0 and 4294967295.');
  const item=records.find(r=>r.id===id&&r.category==='water');
  if(!item) throw Error('This guide does not include '+id+'.');
  const params=Object.create(null);
  if(tail){
    if(!tail.startsWith(', ')) throw Error(invalid);
    for(const pair of tail.slice(2).split(', ')){
      const change=/^([a-zA-Z][a-zA-Z0-9]*)=(#[0-9a-fA-F]{6}|-?\d+(?:\.\d+)?)$/.exec(pair);
      if(!change) throw Error(invalid);
      const [,name,value]=change;
      if(Object.hasOwn(params,name)) throw Error('Duplicate parameter '+name);
      params[name]=value.startsWith('#')?value:Number(value);
    }
  }
  const checked=api.snap(id,params);
  for(const [key,value] of Object.entries(checked)){
    if(value!==params[key]) throw Error('Try '+key+'='+value+' to match the slider steps.');
  }
  return {id,seed,mood,params:checked};
}
