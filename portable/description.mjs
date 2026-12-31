import {extensionCatalog} from '../assets/extensions.js';
import {bundleLocal,moduleNames} from './local-js.mjs';
import {expand,readData} from './modules.mjs';
import {styles} from '../assets/village/building.js';
import {z} from 'zod';
import {validateStory} from '../assets/story.js';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';

const label=z.string().trim().min(1).max(64);
const words=z.string().trim().min(1).max(240);
const step=z.object({name:label,kind:z.enum(['talk','find','order','lights','duel']),
  gives:label.optional(),needs:label.optional(),text:z.union([words,z.array(words).min(1).max(6)]).optional(),
  hits:z.number().int().min(1).max(8).optional(),pattern:z.string().optional(),wrap:z.boolean().optional(),
  order:z.array(z.number().int().min(1).max(3)).min(1).max(10).optional()}).strict();
const common={title:label};
const compact=[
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
];
const schema=z.discriminatedUnion('template',compact);

export function compile(input){
  const result=schema.safeParse(input);
  if(!result.success)throw Error(result.error.issues.slice(0,4).map(e=>e.path.join('.')+' '+e.message).join('\n'));
  const {template,...options}=result.data;
  if(template==='story')validateStory(options);
  if(template==='voyage')for(const name of ['ports','goods']){
    if(new Set(options[name]).size!==options[name].length)throw Error('Use distinct '+name);
  }
  return emit(template,options);
}

function emit(template,options){
  const method=template==='skirmish'?'vehicleCombat':template;
  return {template,source:'Studio.'+method+'('+JSON.stringify(options,null,2).replaceAll('<','\\u003c')+');\n'};
}


const [voyage,story,race,skirmish]=compact;
const version={schemaVersion:z.literal(1),
  seed:z.int().min(0).max(4294967295).optional().describe('Saved world variation. Omit to inherit the project seed.')};
const color=z.string().regex(/^#[0-9a-f]{6}$/i);
const building=z.strictObject({
  kind:z.enum(styles).optional(),plaster:color.optional(),roof:color.optional(),trim:color.optional(),
  storeys:z.int().min(1).max(2).optional(),pitch:z.number().min(.45).max(1.35).optional(),
  door:z.number().min(1.6).max(2.5).optional(),furnished:z.boolean().optional()
});
const prefabId=z.string().regex(/^[a-z][a-z0-9-]{0,39}$/).refine(id=>id!=='constructor'&&id!=='prototype');
const village=story.shape.village.unwrap().extend({
  rows:z.int().min(1).max(5).optional(),residents:z.int().min(0).max(30).optional(),
  trees:z.int().min(0).max(440).optional(),
  prefabs:z.record(prefabId,building).optional(),
  plots:z.record(z.string().regex(/^(?:[0-9]|10)$/),building.extend({prefab:prefabId.optional()})).optional()
});
const topic=z.string().regex(/^[a-z][a-z0-9_-]{0,31}$/i).refine(k=>!Object.hasOwn(Object.prototype,k));
const flags=z.record(topic,z.boolean()),counts=z.record(topic,z.int());
const goals=z.record(topic,z.enum(['open','done','failed']));
const condition=z.strictObject({needs:counts.optional(),flags:flags.optional(),standing:counts.optional(),objectives:goals.optional()});
const effect=z.strictObject({when:condition.optional(),items:counts.optional(),objectives:goals.optional(),
  flags:flags.optional(),standing:counts.optional(),note:words.optional(),ending:words.optional(),once:topic.optional()});
const dialogue=z.strictObject({text:words,when:condition.optional(),
  choices:z.array(effect.extend({label,next:topic.optional()})).max(12).optional()});
const quest=z.strictObject({start:topic,nodes:z.record(topic,z.array(dialogue).min(1).max(16)),
  rules:z.record(topic,effect).optional()});
const point=z.strictObject({x:z.number(),z:z.number()});
const chart=z.strictObject({ports:z.array(point.extend({angle:z.number().optional(),radius:z.number().positive().optional()})),
  landmarks:z.array(point.extend({id:label})).optional(),routes:z.array(z.array(label).min(2)).optional()});
const registry={
  voyage:voyage.extend({...version,soundscape:z.boolean().optional(),quest:quest.optional(),layout:chart.optional(),
    goods:voyage.shape.goods.default(['Tea','Linen']),
    captain:label.default('Morgan'),goal:voyage.shape.goal.default(360),
    mood:voyage.shape.mood.default('sunset'),flag:voyage.shape.flag.default('#892739'),
    economy:z.strictObject({
      startingGold:z.int().min(12).max(4999).default(100).describe('Gold at start and restart. Must be below goal.'),
      capacity:z.int().min(1).max(100).default(8).describe('Total cargo units')
    }).prefault({}),
    ocean:z.strictObject({
      foam:z.number().min(0).max(2).default(1.95).describe('Foam intensity at sea'),
      swell:z.number().min(0).max(.5).default(.105).describe('Swell at sea in world units')
    }).prefault({})
  }),
  story:story.extend({...version,village:village.optional(),ending:words.default('Journey complete')}),
  race:race.extend({...version,layout:race.shape.layout.default('sprint'),
    theme:race.shape.theme.default('pine'),laps:race.shape.laps.default(1)}),
  skirmish:skirmish.extend({...version,difficulty:skirmish.shape.difficulty.default('standard'),
    mood:skirmish.shape.mood.default('dawn'),range:skirmish.shape.range.default(95).describe('Metres'),
    angle:skirmish.shape.angle.default(.65).describe('Radians')})
};
export const gameTemplates=Object.keys(registry);
export function starter(template){
  if(!Object.hasOwn(registry,template))throw Error('Choose '+gameTemplates.join(', '));
  const sample={
    voyage:{title:'Salt Passage',ports:['Amber Bay','Cape Rose']},
    story:{title:'The Bell',steps:[{kind:'find',name:'Bell'}]},
    race:{title:'Pine Road'},skirmish:{title:'Ash Road'}
  };
  return {schemaVersion:1,template,...sample[template]};
}
export function gameSchema(template,path=''){
  const example=starter(template);
  let field=z.toJSONSchema(registry[template],{io:'input'});
  let value=resolveGame(example);
  for(const key of path?path.split('.'):[]){
    if(Object.hasOwn(field.properties??{},key))field=field.properties[key];
    else if(field.items&&/^\d+$/.test(key))field=field.items;
    else if(typeof field.additionalProperties==='object'&&new RegExp(field.propertyNames?.pattern??'').test(key))
      field=field.additionalProperties;
    else throw Error('Choose '+Object.keys(field.properties??{}).join(', '));
    value=value?.[key];
  }
  return {...field,...(value===undefined?{}:{examples:[path?value:example]}),reload:'rebuild'};
}

function diagnostic(template,issue){
  const path=issue.path.join('.');
  if(issue.code==='unrecognized_keys'){
    const parent=issue.path.reduce((node,key)=>node?.properties?.[key]??node?.items,
      z.toJSONSchema(registry[template],{io:'input'}));
    return [path,issue.keys[0]].filter(Boolean).join('.')+': choose '+Object.keys(parent?.properties??{}).join(', ');
  }
  const bound=issue.code==='too_small'?issue.minimum:issue.code==='too_big'?issue.maximum:undefined;
  const hint=issue.origin==='number'&&bound!==undefined?' Try '+bound+'.':'';
  return (path||'game.json')+': '+issue.message+hint;
}
export function resolveGame(input){
  if(typeof input?.template!=='string'||!Object.hasOwn(registry,input.template))
    throw Error('template: choose '+gameTemplates.join(', '));
  const parsed=registry[input.template].safeParse(input);
  if(!parsed.success)throw Error(parsed.error.issues.slice(0,4).map(i=>diagnostic(input.template,i)).join('\n')+
    '\nExample '+JSON.stringify(starter(input.template)));
  const game=parsed.data;
  if(game.template==='story'){
    validateStory(game);
    const v=game.village;
    if(v?.plots){
      const rows=Math.max(v.rows??3,Math.ceil(game.steps.length/2)+1);
      for(const [id,plot] of Object.entries(v.plots)){
        if(Number(id)>rows*2)throw Error('village.plots.'+id+': no such plot');
        const {prefab,...local}=plot;
        if(prefab&&!Object.hasOwn(v.prefabs??{},prefab))throw Error('village.plots.'+id+'.prefab: unknown '+prefab);
        v.plots[id]={...(prefab?v.prefabs[prefab]:{}),...local};
      }
    }
    if(v)delete v.prefabs;
  }
  if(game.template==='voyage'){
    for(const key of ['ports','goods']){
      const index=game[key].findIndex((name,i)=>game[key].indexOf(name)!==i);
      if(index>=0)throw Error(key+'['+index+']: use a distinct name');
    }
    if(game.layout){
      const {ports,landmarks=[],routes=[]}=game.layout;
      const names=new Set([...game.ports,...landmarks.map(p=>p.id)]);
      if(ports.length!==game.ports.length||names.size!==ports.length+landmarks.length||
        routes.some(r=>r.some(id=>!names.has(id))))throw Error('layout: check ports, landmarks and route names');
    }
    if(game.quest){
      const {nodes,start}=game.quest;
      if(!Object.hasOwn(nodes,start))throw Error('quest.start: unknown dialogue');
      for(const line of Object.values(nodes).flat()){
        const labels=new Set(['Close']);
        for(const c of line.choices??[]){
          if(labels.has(c.label)||c.next&&!Object.hasOwn(nodes,c.next))throw Error('quest: duplicate choice or unknown dialogue');
          labels.add(c.label);
        }
      }
    }
    if(game.goal<=game.economy.startingGold)throw Error('goal: expected at least '+(game.economy.startingGold+1)+' gold');
  }
  return game;
}

export function describe(folder,expanded=false,config=JSON.parse(readFileSync(join(folder,'studio.json'),'utf8'))){
  if(config.source!=='game.json')throw Error('Expected source game.json in studio.json');
  if(existsSync(join(folder,'entry.js')))throw Error('Remove ambiguity between entry.js and game.json');
  const input=readData(folder,'game.json').value;
  const game=resolveGame(expand(folder,input).value);
  if(config.template!==game.template)throw Error('template: expected '+config.template+' from studio.json');
  return expanded?game:input;
}

export function projectEntry(folder,config){
  const {gameId,gameVersion,saveSchemaVersion}=config;
  if(gameId!==undefined&&(typeof gameId!=='string'||!/^[a-z0-9][a-z0-9-]{0,62}$/.test(gameId)||
    /^(?:(?:con|aux|nul|prn)(?:-|$)|(?:com|lpt)\d$)/.test(gameId)))
    throw Error('studio.json gameId must be a non-reserved lowercase ID of 1-63 letters, digits or hyphens');
  if(gameVersion!==undefined&&(typeof gameVersion!=='string'||!/^\d+\.\d+\.\d+$/.test(gameVersion)))
    throw Error('studio.json gameVersion must use major.minor.patch');
  if(saveSchemaVersion!==undefined&&(!Number.isSafeInteger(saveSchemaVersion)||saveSchemaVersion<1))
    throw Error('studio.json saveSchemaVersion must be a positive safe integer');
  moduleNames(config);
  if(config.extensions!==undefined&&(config.mode!=='world'||config.source!==undefined))throw Error('Use a JavaScript world for extensions');
  if(config.source==='game.json'){
    const {schemaVersion,template,seed,...options}=describe(folder,true,config);
    if(template==='voyage'&&config.gameId)
      options.saveIdentity={gameId:config.gameId,schema:config.saveSchemaVersion??1};
    const pin=seed===undefined?'':'Studio.defaults={...Studio.defaults,seed:'+seed+'};\n';
    return pin+emit(template,options).source;
  }
  if(config.source!==undefined||existsSync(join(folder,'game.json')))
    throw Error('Ambiguous source. Choose entry.js or declare source game.json in studio.json');
  const declared=extensionCatalog(config.extensions);
  const prelude=declared.length?'Studio.extensions=Studio.registry('+JSON.stringify(declared.map(({description,example,...runtime})=>runtime))+');\n':'';
  return prelude+(config.modules!==undefined?bundleLocal(folder,config):readFileSync(join(folder,'entry.js'),'utf8'));
}
