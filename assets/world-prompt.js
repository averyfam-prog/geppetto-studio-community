export function readWorldPrompt(text){
  const match=/^Use (Swiss Alps|Old Forest|River Country), (daylight|dawn|overcast|moonlight), seed (\d{1,10}), (\d{1,3})% clouds, (\d{1,3})% trees, horizon ([0-7]), start (-?\d{1,6}) m(, isometric)?\.?$/i.exec(String(text).trim());
  if(!match) throw Error('Paste a complete World Atlas sentence.');
  const [,name,mood,seed,clouds,density,horizon,start]=match;
  if(+seed>0xffffffff||+clouds>100||+density>200||Math.abs(start)>100000)
    throw Error('Check the seed, percentages and start distance.');
  return {id:name.toLowerCase().replace(' ','-'),seed:+seed,start:+start||0,...(match[8]?{isometric:true}:{}),
    options:{mood:mood.toLowerCase(),clouds:+clouds/100,density:+density/100,horizon:+horizon}};
}
export function worldPrompt({id,seed,start,options,isometric}){
  const name=id.split('-').map(s=>s[0].toUpperCase()+s.slice(1)).join(' ');
  const result='Use '+name+', '+options.mood+', seed '+seed+', '+
    Math.round(options.clouds*100)+'% clouds, '+Math.round(options.density*100)+
    '% trees, horizon '+options.horizon+', start '+Math.round(start)+(isometric?' m, isometric.':' m.');
  readWorldPrompt(result);
  return result;
}
export function worldEntry(text){
  const {id,seed,start,options,isometric}=readWorldPrompt(text);
  return [
    '// Pack with node assets/cli.js world entry.js fresh-folder',
    'Studio.start(({scene,camera})=>{',
    '  const w=Assets.world("'+id+'",'+seed+','+JSON.stringify(options)+').userData;',
    '  w.mount(scene,camera);',
    ...(isometric?[
      '  const p=w.routeAt('+start+');',
      '  const focus=w.mapView(camera,p.x,p.z,w.tile*2);'
    ]:['  w.frame(camera,'+start+');','  const focus=camera.position;']),
    '  w.update(0,focus);',
    '  return (dt,keys,tick)=>w.update(tick,focus);',
    isometric?'},{orthographic:true});':'});'
  ].join('\n');
}
