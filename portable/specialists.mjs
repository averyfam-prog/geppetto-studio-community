import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {parseArgs} from 'node:util';
import {z} from 'zod';
import {root} from './config.mjs';

const read=name=>readFileSync(join(root,'specialists',name),'utf8').trim().replaceAll('\r\n','\n');
const ids=z.array(z.string().regex(/^[a-z]+(?:-[a-z]+)*$/)).nonempty().parse(JSON.parse(read('catalog.json')));
export const roleSchema={id:z.enum(ids)};
export const teamSchema={
  team:z.enum(['automatic','solo','small','full']).optional(),
  scope:z.enum(['fix','feature','game']).optional(),
  budget:z.enum(['lean','balanced','expanded']).optional(),
  delegation:z.enum(['unknown','unavailable','available']).optional()
};

export function specialist({id}){
  return read(roleSchema.id.parse(id)+'.md');
}
export function specialists(){
  return ids.map(id=>{
    const [heading,,summary]=specialist({id}).split('\n');
    return {id,name:heading.slice(2),summary};
  });
}

export function teamSetup(input={}){
  const {team='automatic',scope='feature',budget='balanced',delegation='unknown'}=z.object(teamSchema).strict().parse(input);
  const automatic=scope==='fix'||budget==='lean'?'solo':scope==='game'&&budget==='expanded'?'full':'small';
  const target=team==='automatic'?automatic:team;
  const mode=delegation==='available'?target:'solo';
  const fallback=mode!==target;
  const roles=target==='full'?ids:['producer','gameplay-engineer','qa'];
  const cost={
    solo:'One context keeps cost and memory low. Self-review can miss shared assumptions.',
    small:'Separate implementation and QA add context and coordination costs. Run serially to limit peak memory.',
    full:'Nine roles add context, model calls and handoffs. Concurrent work can reduce latency but increases peak memory and quota use.'
  };
  return {
    proposalOnly:true,team,scope,budget,delegation,mode,
    reason:fallback?'Separate workers are '+(delegation==='unknown'?'unconfirmed':'unavailable')+'. Use the '+target+' responsibilities in sequence.':
      team!=='automatic'?'Requested team.':automatic==='solo'?'A fix or lean budget favors one context.':
      automatic==='full'?'An expanded game budget supports design and specialist reviews.':'Separate building and testing for this scope.',
    hostCheck:'Check actual host tools and permissions for isolated delegation, messaging, scheduling, model choice, lifetime, vision and browser access. Use available only for separate worker contexts. Use only supported features. Keep work sequential when resources are limited.',
    assignments:mode==='solo'?[{owner:'self',roles}]:roles.map(id=>({owner:id,roles:[id]})),
    tradeoff:cost[mode],
    ask:mode==='solo'?'Shall I use one context and report self-review?':
      'May I use the '+mode+' team, or stay solo for lower cost? Agree on model, time, spend, concurrency and access limits first.',
    workflow:[
      'Honor existing agreements. Before delegating get user agreement on the plan and limits. Studio launches nobody.',
      'Producer records the player brief and success criteria. QA freezes tests from the brief before seeing the implementation.',
      ...(target==='full'?['Creative director and architect agree on the loop and contracts. World, gameplay and character owners coordinate dependencies.']:[]),
      'Use studio_specialist for each needed prompt. Share notes with revision, owned files, contracts, seed, evidence and next step. One editor per file.',
      ...(target==='full'?['Visual inspector and playability reviewer check the integrated build and report evidence and gaps.']:[]),
      (mode==='solo'?'Label QA as self-review.':'Keep QA separate from implementers.')+' Replay unchanged failures after fixes and check a separate edge case. Report unverified requirements.',
      'Producer reconciles evidence on the final build and closes workers using host controls.'
    ]
  };
}

export function specialistCommand(command,args){
  if(command==='specialists'&&!args.length)return specialists();
  if(command==='specialist'&&args.length===1)return specialist({id:args[0]});
  if(command==='team-setup'){
    const options={scope:{type:'string'},budget:{type:'string'},delegation:{type:'string'}};
    const {values,positionals}=parseArgs({args,options,allowPositionals:true});
    if(positionals.length<=1)return teamSetup({...values,team:positionals[0]});
  }
  throw Error('Use specialists, specialist ID or team-setup [automatic|solo|small|full] [options]');
}
