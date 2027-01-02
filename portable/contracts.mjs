import {readFileSync} from 'node:fs';
import {root,version} from './config.mjs';
import {join} from 'node:path';
import {catalog} from '../assets/library.js';

const load=name=>JSON.parse(readFileSync(join(root,'assets',name+'.json'),'utf8'));
const {schema,surface,contracts,members,unsupported}=load('contracts');
const cards=new Map(load('api').map(card=>['Studio.'+card.id,card]));
const get=(obj,key)=>Object.hasOwn(obj,key)?obj[key]:undefined;
const examples={
  'Studio.creature':{
    call:"const rig=Studio.creature({body:'fish',moves:['swim']}); scene.add(rig.group); rig.update(tick,'swim');",
    usage:'For a single swimmer move rig.group. Local -Z is the head. Tail joints tail0 through tail3 extend toward +Z. Attach extra fins to the matching joint. Use shoal for a school.'
  },
  'Studio.flight':{
    call:'const pilot=Studio.flight(); ship.speed=8; pilot.step(ship,keys,dt,{floor:(x,z)=>w.groundAt(x,z)+9});',
    usage:'Create pilot once. ship starts with numeric x,y,z,yaw,speed. dt is seconds. step returns the mutated ship and writes vy,bank,pitch,steer,yawRate on it. Heading zero faces -Z. Use controls:{preset:"flight"}. Call pilot.reset() on restart.'
  },
  'Studio.chase':{
    call:'const follow=Studio.chase(camera); follow(ship,{dx:-Math.sin(ship.yaw),dz:-Math.cos(ship.yaw)},dt);',
    usage:'Create once. The return value is a function, not an object with a ship method. Pass true as the fourth argument to snap after reset.'
  },
  'Studio.scenery':{
    call:"const props=Studio.scenery([{kind:'windmill',id:'mill',x:4,y:0,z:-12}]); scene.add(props.group);",
    usage:'Use only Studio.propKinds, unique ids and positive scales. Update with props.update(tick).'
  }
};
const layers=['base','shader','water','world','drive'];

// Exact, case-sensitive lookup. The inventory describes stock engine layers only.
// A missing record does not prove that a project-defined symbol is invalid.
export function contract(query=''){
  const path=query.trim();
  const base={version,schema,path,...(get(examples,path)?{example:examples[path]}:{})};
  if(!path)return {...base,status:'inventory',layers,contracts:Object.keys(contracts),
    cards:[...cards.keys()],members,unsupported,
    exports:Object.fromEntries(layers.map(layer=>[layer,Object.keys(surface).filter(k=>surface[k].layer===layer)])),
    assets:catalog().map(a=>a.id),coverage:'Partial signatures. Layers are cumulative. Project modules are outside this inventory.'};
  const item=get(contracts,path),entry=get(surface,path),card=cards.get(path);
  if(item)return {...base,status:'documented',...entry,...item,
    members:get(members,item.returns),coverage:'Only listed constraints are verified. Other options remain unverified.'};
  if(card)return {...base,status:'guide',...entry,...card};
  if(entry)return {...base,status:'exported',...entry,coverage:base.example?'Runnable usage pattern. Only the illustrated form is covered.':'Name and type only. Signature unverified.'};
  if(get(unsupported,path))return {...base,status:'unsupported',replacement:unsupported[path],
    call:contracts[unsupported[path]].call,scope:'Built-in API only'};
  if(get(members,path))return {...base,status:'inventory',members:members[path]};
  for(const [owner,keys] of Object.entries(members)){
    if(path.startsWith(owner+'.')&&keys.includes(path.slice(owner.length+1)))
      return {...base,status:'member',owner,coverage:'Name only on the sampled return object.'};
  }
  if(path.startsWith('Assets.make/')){
    const asset=catalog().find(a=>path==='Assets.make/'+a.id);
    if(asset)return {...base,status:'documented',parameters:asset.params,registration:{assets:[asset.id]},
      call:"Assets.make('"+asset.id+"',42,{})",context:'Include this asset in the project.'};
  }
  return {...base,status:'unverified',use:'Check project bindings and the pinned guide. Search matches do not establish support.'};
}
