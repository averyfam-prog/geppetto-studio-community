import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {parseArgs} from 'node:util';
import {z} from 'zod';
import {root} from './config.mjs';

const read=name=>readFileSync(join(root,'specialists',name),'utf8').trim().replaceAll('\r\n','\n');
const ids=z.array(z.string().regex(/^[a-z]+(?:-[a-z]+)*$/)).nonempty().parse(JSON.parse(read('catalog.json')));
export const roleSchema={id:z.enum(ids)};
const signals=['repeated-failure','regression','independent-check','visual','playability','complex'];
export const teamSchema={
  team:z.enum(['automatic','solo','small','full']).optional(),
  scope:z.enum(['fix','feature','game']).optional(),
  budget:z.enum(['lean','balanced','expanded']).optional(),
  signals:z.array(z.enum(signals)).max(signals.length).optional().describe('Current evidence for automatic selection. Omit to start solo.'),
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

function automaticPlan(scope,budget,evidence){
  if(scope==='game'&&budget==='expanded'&&evidence.includes('complex')){
    return {target:'full',reason:'Complex game with parallel work across systems and an expanded budget.'};
  }
  const reviews=[];
  if(evidence.some(x=>['repeated-failure','regression','independent-check'].includes(x)))reviews.push('qa');
  if(evidence.includes('visual'))reviews.push('visual-inspector');
  if(evidence.includes('playability'))reviews.push('playability-reviewer');
  const limit={lean:0,balanced:2,expanded:3}[budget];
  const selected=reviews.slice(0,limit);
  return {
    target:selected.length?'targeted':'solo',selected,deferred:reviews.slice(limit),
    reason:!reviews.length?'Start with one developer. No specialist review requested by the current evidence.':
      !limit?'Lean budget keeps checks in one context.':'Review current issues with '+selected.join(', ')+'.'
  };
}

export function teamSetup(input={}){
  const {team='automatic',scope='feature',budget='balanced',delegation='unknown',signals:evidence=[]}=z.object(teamSchema).strict().parse(input);
  const automatic=team==='automatic';
  const {target,selected=[],deferred=[],reason}=automatic?automaticPlan(scope,budget,evidence):{target:team,reason:'Requested team.'};
  const mode=delegation==='available'?target:'solo';
  const fallback=mode!==target;
  const roles=target==='full'?ids:['producer','gameplay-engineer','qa',...selected.filter(id=>id!=='qa')];
  const separateQA=mode==='small'||mode==='full'||(mode==='targeted'&&selected.includes('qa'));
  const assignments=mode==='solo'?[{owner:'self',roles}]:mode==='targeted'?
    [{owner:'self',roles:roles.filter(id=>!selected.includes(id))},...selected.map(id=>({owner:id,roles:[id]}))]:
    roles.map(id=>({owner:id,roles:[id]}));
  const cost={
    solo:'One context keeps cost and memory low. Self-review can miss shared assumptions.',
    targeted:'Keep one developer. Send only the brief and relevant evidence to each selected reviewer. Each adds context and latency.',
    small:'Separate implementation and QA add context and coordination costs. Run serially to limit peak memory.',
    full:'Nine roles add context, model calls and handoffs. Concurrent work can reduce latency but increases peak memory and quota use.'
  };
  return {
    proposalOnly:true,team,scope,budget,delegation,mode,
    reason:fallback?'Separate workers are '+(delegation==='unknown'?'unconfirmed':'unavailable')+'. Use the '+target+' responsibilities in sequence.':reason,
    ...(automatic?{signals:[...new Set(evidence)],deferred,
      reassess:'Replan with current signals after tests or fixes. Use repeated-failure after two unsuccessful attempts, regression for a broken passing check, independent-check for required QA, visual for rendering issues, playability for unclear controls or pacing, complex for multi-system games with separate workstreams. Drop resolved signals. Close finished reviews and reuse active reviewers within agreed limits.'}:{}),
    hostCheck:'Check actual host tools and permissions for isolated delegation, messaging, scheduling, model choice, lifetime, vision and browser access. Use available only for separate worker contexts. Use only supported features. Keep work sequential when resources are limited.',
    assignments,
    tradeoff:cost[mode],
    ask:mode==='targeted'?'May I ask '+selected.join(', ')+' to review this evidence within your limits, or stay solo?':mode==='solo'?'Shall I use one context and report self-review?':
      'May I use the '+mode+' team, or stay solo for lower cost? Agree on model, time, spend, concurrency and access limits first.',
    workflow:[
      'Honor existing agreements. Before delegating get user agreement on the plan and limits. Studio launches nobody.',
      'Producer records the player brief and success criteria. QA freezes tests from the brief before seeing the implementation.',
      ...(target==='full'?['Creative director and architect agree on the loop and contracts. World, gameplay and character owners coordinate dependencies.']:[]),
      'Use studio_specialist for each needed prompt. Share notes with revision, owned files, contracts, seed, evidence and next step. One editor per file.',
      ...(target==='full'?['Visual inspector and playability reviewer check the integrated build and report evidence and gaps.']:[]),
      ...(target==='targeted'?['Reviewers report evidence only. Check suggestions against supported APIs before changing the game.']:[]),
      ...(deferred.length?['Report outstanding checks for '+deferred.join(', ')+'. Reassess after higher-priority checks.']:[]),
      (separateQA?'Keep QA separate from implementers. Give new QA the original brief before any patch.':'Label QA as self-review.')+' Replay unchanged failures after fixes and check a separate edge case. Report unverified requirements.',
      'Producer reconciles evidence on the final build and closes workers using host controls.'
    ]
  };
}

export function specialistCommand(command,args){
  if(command==='specialists'&&!args.length)return specialists();
  if(command==='specialist'&&args.length===1)return specialist({id:args[0]});
  if(command==='team-setup'){
    const options={signals:{type:'string'},scope:{type:'string'},budget:{type:'string'},delegation:{type:'string'}};
    const {values,positionals}=parseArgs({args,options,allowPositionals:true});
    if(values.signals!==undefined)values.signals=values.signals.split(',');
    if(positionals.length<=1)return teamSetup({...values,team:positionals[0]});
  }
  throw Error('Use specialists, specialist ID or team-setup [automatic|solo|small|full] [options]');
}
