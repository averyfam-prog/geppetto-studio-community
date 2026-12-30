import {readFileSync,writeFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {z} from 'zod';
import {validateStory} from '../assets/story.js';
import {init} from './project.mjs';

const label=z.string().trim().min(1).max(64);
const words=z.string().trim().min(1).max(240);
const step=z.object({name:label,kind:z.enum(['talk','find','order','lights','duel']),
  gives:label.optional(),needs:label.optional(),text:z.union([words,z.array(words).min(1).max(6)]).optional(),
  hits:z.number().int().min(1).max(8).optional(),pattern:z.string().optional(),wrap:z.boolean().optional(),
  order:z.array(z.number().int().min(1).max(3)).min(1).max(10).optional()}).strict();
const common={title:label};
const schema=z.discriminatedUnion('template',[
  z.object({...common,template:z.literal('voyage'),ports:z.array(label).min(2).max(5),
    goods:z.array(label).min(2).max(5),captain:label.optional(),goal:z.number().int().min(150).max(5000).optional(),
    mood:z.enum(['sunset','dawn','daylight']).optional(),flag:z.string().regex(/^#[0-9a-f]{6}$/i).optional()}).strict(),
  z.object({...common,template:z.literal('story'),steps:z.array(step).min(1).max(8),ending:words.optional(),
    village:z.object({weather:z.enum(['clear','snow','rain','rainy','snowy']).transform(w=>w==='rainy'?'rain':w==='snowy'?'snow':w).optional(),season:z.enum(['summer','autumn','winter','spring']).optional()}).strict().optional()}).strict(),
  z.object({...common,template:z.literal('race'),layout:z.enum(['ridge','sprint','switchback']).optional(),
    theme:z.enum(['pine','mesa']).optional(),laps:z.number().int().min(1).max(10).optional()}).strict(),
  z.object({...common,template:z.literal('skirmish'),difficulty:z.enum(['easy','standard','challenging']).optional(),
    range:z.number().min(30).max(160).optional(),angle:z.number().min(.01).max(1.5).optional(),
    mood:z.enum(['dawn','daylight','overcast','moonlight']).optional()}).strict()
]);

export function compile(input){
  const result=schema.safeParse(input);
  if(!result.success)throw Error(result.error.issues.slice(0,4).map(e=>e.path.join('.')+' '+e.message).join('\n'));
  const {template,...options}=result.data;
  if(template==='story')validateStory(options);
  if(template==='voyage')for(const name of ['ports','goods']){
    if(new Set(options[name]).size!==options[name].length)throw Error('Use distinct '+name);
  }
  const method=template==='skirmish'?'vehicleCombat':template;
  return {template,source:'Studio.'+method+'('+JSON.stringify(options,null,2).replaceAll('<','\\u003c')+');\n'};
}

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
