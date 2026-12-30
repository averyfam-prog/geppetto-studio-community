import {readFileSync,writeFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {init} from './project.mjs';
import {compile} from './description.mjs';
export {compile};

export function compose(folder,file){
  const stat=statSync(file);
  if(!stat.isFile()||stat.size>65536)throw Error('Expected a JSON file up to 64 KiB');
  const {template,source}=compile(JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,'')));
  const config=init(folder,template);
  writeFileSync(join(folder,'entry.js'),source);
  return config;
}
const examples={
  voyage:{template:'voyage',title:'Salt Passage',ports:['Amber Bay','Cape Rose'],goods:['Silk','Tea'],captain:'Mara',goal:360,mood:'sunset',flag:'#782b31'},
  story:{template:'story',title:'The Iron Bell',village:{weather:'clear',season:'summer'},steps:[
    {kind:'talk',name:'Sailor',text:['The tide has turned.','Take my bell.'],gives:'Bell'},
    {kind:'order',name:'Chimes',order:[2,3,1],needs:'Bell'},
    {kind:'find',name:'Anchor'}],ending:'The fleet is safe.'},
  race:{template:'race',title:'Pine Road',laps:3,theme:'pine',layout:'ridge'},
  skirmish:{template:'skirmish',title:'Ash Road',difficulty:'easy',range:100,angle:0.6,mood:'overcast'}
};
export function brief(template){
  if(!Object.hasOwn(examples,template))throw Error('Choose story, race, skirmish or voyage');
  const hints={
    voyage:'Supply 2-5 distinct ports and 2-5 goods. Optional captain, goal 150-5000, flag hex color, mood sunset, dawn or daylight. Third-person ports, merchants, sailing, compass, docking and restart included.',
    story:'Use village.weather clear, snow or rain and village.season winter, autumn, summer or spring. Give each speaking character a personal name such as Scout Iris. Use 1-8 steps. Each needs a kind and name. Select only requested steps. Talk has text array of 1-6 pages under 240 characters each. Give items via gives and use the identical string in needs. For an ordered puzzle use kind order and order array (values 1,2,3). For a linked puzzle replace the order step with {"kind":"lights","name":"Lights","pattern":"000"}. Copy the requested initial binary string exactly. For combat add {"kind":"duel","name":"Guard","hits":3}. Use find for discoveries. Ending under 240 characters.',
    race:'Use laps 1-10, theme pine or mesa, layout sprint, switchback or ridge.',
    skirmish:'Use difficulty easy, standard or challenging, range 30-160, angle in radians and mood daylight, dawn, overcast or moonlight.'
  };
  return 'Return one JSON object only without Markdown or code. Follow this exact shape. Replace sample content to match the request. No extra fields.\n'+JSON.stringify(examples[template])+'\n'+hints[template];
}
