// Authoring only. Parse original files as data. Never import or evaluate game code.
import {particleSizes,particleIssue,sizeHint,invalidValue,fogDistance} from './effect-limits.js';
import {parse} from 'acorn';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const {contracts,surface,members,unsupported}=JSON.parse(readFileSync(new URL('./contracts.json',import.meta.url)));
const version=readFileSync(new URL('../STUDIO_VERSION',import.meta.url),'utf8').trim();
const own=(obj,k)=>Object.hasOwn(obj,k)?obj[k]:undefined;
const key=n=>n.computed?n.property?.value??n.key?.value:n.property?.name??n.key?.name??n.key?.value;
const field=(obj,k)=>{
  if(obj?.type!=='ObjectExpression')return;
  for(let i=obj.properties.length-1;i>=0;i--){
    const p=obj.properties[i];
    if(key(p)==null)return;
    if(key(p)===k)return p.value;
  }
};
const literal=n=>n?.type==='Literal'?n.value:n?.type==='UnaryExpression'&&n.operator==='-'&&typeof n.argument.value==='number'?-n.argument.value:undefined;
function children(n){
  const result=[];
  for(const k in n){
    const child=n[k];
    if(Array.isArray(child)){
      for(const item of child)if(typeof item?.type==='string')result.push(item);
    }else if(typeof child?.type==='string')result.push(child);
  }
  return result;
}
const fn=n=>['FunctionDeclaration','FunctionExpression','ArrowFunctionExpression'].includes(n?.type);
const dimensions={shoulders:[.85,1.15],waist:[.85,1.15],hips:[.85,1.15],headSize:[.75,1.35],
  reach:[.55,1.4],back:[.78,1.3],height:[.2,10],legs:[.75,1.25],width:[.8,1.3]};

export function analyze(files,{offset=0,original,extensions=[],registration,references}={}){
  const revision=createHash('sha256').update(JSON.stringify(registration?[files,extensions,registration]:[files,extensions])).digest('hex').slice(0,16);
  const findings=[],exports=new Map(),units=[];
  let emptyDraft=false;
  for(const [file,code] of Object.entries(files)){
    const text=original??code;
    function report(node,id,reason,repair,path,confidence='high'){
      const start=node.start+offset,end=node.end+offset;
      const doc=own(contracts,path);
      const point=index=>({line:text.slice(0,index).split('\n').length,column:index-text.lastIndexOf('\n',index-1)});
      findings.push({file,start,end,...point(start),until:point(end),id,reason,repair,path,
        signature:doc?.signature,example:doc?.call,alternatives:doc?.alternatives,confidence,severity:'warning',
        expression:text.slice(start,Math.min(end,start+180)),version,revision});
    }
    let tree;
    try{tree=parse(code,{ecmaVersion:'latest',sourceType:'module',allowHashBang:true})}
    catch(e){
      report({start:e.pos??0,end:(e.pos??0)+1},'JS001',e.message,'Check syntax in the original file.');
      continue;
    }
    if(original!==undefined&&!tree.body.length)emptyDraft=true;
    const scopes=new WeakMap(),writes=[];
    // Defer invalidation until all declarations and shadowing scopes are known.
    function invalidate(n,scope){
      if(!n)return;
      if(n.type==='Identifier'){
        while(scope&&!scope.map.has(n.name))scope=scope.parent;
        scope?.map.set(n.name,null);
      }else if(n.type==='ObjectPattern'){
        for(const p of n.properties)invalidate(p.type==='RestElement'?p.argument:p.value,scope);
      }else if(n.type==='ArrayPattern'){
        for(const p of n.elements)invalidate(p,scope);
      }else if(n.type==='AssignmentPattern')invalidate(n.left,scope);
      else if(n.type==='RestElement')invalidate(n.argument,scope);
    }
    function bind(pattern,value,scope){
      if(!pattern)return;
      if(pattern.type==='Identifier')scope.map.set(pattern.name,value);
      if(pattern.type==='ObjectPattern')for(const p of pattern.properties){
        if(p.type==='RestElement')bind(p.argument,null,scope);
        else bind(p.value,()=>{const base=value?.();return base&&key(p)!=null?base+'.'+key(p):null},scope);
      }
      if(pattern.type==='ArrayPattern')for(const item of pattern.elements)bind(item,null,scope);
      if(pattern.type==='AssignmentPattern')bind(pattern.left,value,scope);
      if(pattern.type==='RestElement')bind(pattern.argument,null,scope);
    }
    const lookup=(name,s)=>s.map.has(name)?s.map.get(name)?.():s.parent?lookup(name,s.parent):
      ['Studio','Assets','Math','THREE','setInterval','setTimeout'].includes(name)?name:null;
    const active=new Set();
    function resolve(n){
      if(!n||active.has(n)||active.size>64)return;
      active.add(n);
      try{
        if(n.type==='Identifier')return lookup(n.name,scopes.get(n));
        if(n.type==='ChainExpression')return resolve(n.expression);
        if(n.type==='MemberExpression'){
          const base=resolve(n.object);
          if(base&&typeof key(n)==='string')return base+'.'+key(n);
        }
        if(n.type==='CallExpression'){
          const name=resolve(n.callee);
          if(name==='Studio.extensions.create'&&typeof literal(n.arguments[0])==='string')return 'extension:'+literal(n.arguments[0]);
          const type=own(contracts,name)?.returns;
          // A returned Three.js instance is not a reference to the global namespace.
          return type?.startsWith('THREE.')?'instance:'+type:type;
        }
      }finally{active.delete(n)}
    }
    function index(n,s,parent){
      if(n.type==='FunctionDeclaration'||n.type==='ClassDeclaration')bind(n.id,null,s);
      if(fn(n)||['Program','BlockStatement','CatchClause','ForStatement','ForOfStatement','ForInStatement','SwitchStatement'].includes(n.type)){
        s={map:new Map(),parent:s,local:fn(n)||n.type==='Program'};
        if(fn(n)){
          bind(n.id,null,s);
          n.params.forEach((p,i)=>bind(p,()=>i===0?n.context:null,s));
        }
        bind(n.param,null,s);
      }
      scopes.set(n,s);
      if(n.type==='AssignmentExpression'||n.type==='ForOfStatement'||n.type==='ForInStatement')
        writes.push([n.left,s]);
      if(n.type==='UpdateExpression')writes.push([n.argument,s]);
      if(n.type==='VariableDeclaration'){
        let target=s;
        if(n.kind==='var')while(!target.local)target=target.parent;
        for(const d of n.declarations){
          const alias=d.id.type==='Identifier'&&['Identifier','MemberExpression'].includes(d.init?.type)&&!target.map.has(d.id.name);
          bind(d.id,n.kind==='const'||alias?()=>resolve(d.init):null,target);
          if(parent?.type==='ExportNamedDeclaration'&&d.id.type==='Identifier'&&n.kind==='const')
            exports.set(file+':'+d.id.name,()=>resolve(d.init));
        }
      }
      if(n.type==='ImportDeclaration')for(const p of n.specifiers){
        const name=n.source.value.replace(/^\.\//,'')+':'+p.imported?.name;
        bind(p.local,()=>exports.get(name)?.(),s);
      }
      for(const c of children(n))index(c,s,n);
    }
    index(tree);
    for(const [node,scope] of writes)invalidate(node,scope);
    units.push(()=>{
      function visit(n,loop=false){
        const call=n.type==='CallExpression'||n.type==='NewExpression';
        const path=call?resolve(n.callee):resolve(n.left??n.argument);
        const args=n.arguments??[],obj=args[0];
        const warn=(id,msg,fix,target=path,confidence)=>report(n,id,msg,fix,target,confidence);
        if(registration&&n.type==='ImportExpression')
          warn('GS405','Dynamic import cannot be verified.','Use a declared static sibling import for bundling.','modules','advisory');
        if(registration&&['ImportDeclaration','ExportNamedDeclaration','ExportAllDeclaration'].includes(n.type)&&n.source){
          const ref=n.source.value;
          if(!ref.startsWith('./')||!registration.modules.includes(ref.slice(2)))
            report(n.source,'GS401','Undeclared module '+ref,'Register a static ./name.js sibling in studio.json modules.','modules');
        }
        if(call&&path==='Assets.make'&&(references||registration)){
          const id=literal(obj);
          if(typeof id==='string')references?.add(id);
          if(registration){
            if(typeof id!=='string')warn('GS404','Dynamic asset ID is unverified.','Check every possible ID against the project manifest.',path,'advisory');
            else{
              const item=registration.items.find(a=>a.id===id),target='Assets.make/'+id;
              if(!item||!registration.assets.includes(id))
                report(obj,'GS402',item?'Asset is not packed: '+id:'Unknown stock asset: '+id,
                  item?'Preview register PROJECT with assets including '+id:'Use discover to select a catalog ID.',target);
              if(item&&args[2]?.type==='ObjectExpression'){
                for(const prop of args[2].properties){
                  const k=key(prop),value=field(args[2],k),v=literal(value);
                  if(k==null||value!==prop.value||v===undefined)continue;
                  const rule=own(item.params,k);
                  const ticks=Array.isArray(rule)&&typeof v==='number'?(v-rule[1])/rule[3]:NaN;
                  const valid=Array.isArray(rule)?Number.isFinite(ticks)&&v>=rule[1]&&v<=rule[2]&&Math.abs(ticks-Math.round(ticks))<=1e-7:
                    !!rule&&typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v);
                  if(!valid)report(value,'GS403','Invalid '+id+'.'+k,Array.isArray(rule)?
                    'Use '+rule[1]+'..'+rule[2]+' step '+rule[3]+'.':rule?'Use #rrggbb.':'Remove the unknown parameter.',target);
                }
              }
            }
          }
        }
        if(call&&path){
          if(path==='Studio.start'&&fn(obj))obj.context='ctx';
          if(['Studio.voyage','Studio.mountVoyage'].includes(path)){
            const setup=field(args.at(-1),'setup');
            if(fn(setup))setup.context='setup';
          }
          const replacement=own(unsupported,path);
          if(replacement)warn('GS102','Unsupported built-in '+path,'Use '+replacement+' in its documented context.',replacement);
          else if(path==='Studio.voyage'&&loop)warn('GS110','Studio.voyage owns its loop.','Return Studio.mountVoyage(ctx,options) from Studio.start.','Studio.mountVoyage');
          else if(path==='Studio.voyage.ship')warn('GS113','Voyage does not expose a ship constructor.','Access ship in the setup callback of Studio.voyage or Studio.mountVoyage.','Studio.voyage');
          else if(path==='Studio.mountVoyage'&&obj?.type==='CallExpression'&&resolve(obj.callee)==='Studio.start')
            report(obj,'GS115','Studio.start does not return the start context.','Return Studio.mountVoyage(ctx,options) from the Studio.start callback.','Studio.mountVoyage');
          else if(path==='Studio.creature().update'&&args[0]?.type!=='SpreadElement'&&
            (['ObjectExpression','ArrayExpression'].includes(args[1]?.type)||args[1]?.type==='Literal'&&typeof args[1].value!=='string'))
            report(args[1],'GS207','Creature motion must be a name.','Pass a motion string from the rig moves. Apply joint offsets after update.','Studio.creature().update','advisory');
          else if(path==='Studio.mountVoyage'&&(!obj||obj.type==='ObjectExpression'||obj.type==='Literal')&&!args.some(a=>a.type==='SpreadElement'))
            warn('GS114','Expected the complete start context.','Keep ctx in Studio.start(ctx=>Studio.mountVoyage(ctx,options)).','Studio.mountVoyage','advisory');
          else if(path==='ctx.random'&&args.length)warn('GS111','random is already seeded.','Use random() or Studio.random(seed).');
          else if(path==='Math.random'||path==='setInterval'||(path==='setTimeout'&&
            !(obj?.body?.callee?.object?.name==='URL'&&key(obj.body.callee)==='revokeObjectURL')))warn('GS112',path+' can break replay.',path==='Math.random'?'Use the seeded random function.':'Use fixed ticks for gameplay.',path,'advisory');
          else if(path.startsWith('THREE.'))warn('GS120','THREE is not a global.','Declare const THREE=Studio.THREE.');
          else if(path.startsWith('Studio.THREE.')&&!own(surface,path)&&path!=='Studio.THREE.MathUtils.clamp'){
            const type=path.split('.').at(-1);
            warn('GS121',type+' is absent from the stock THREE subset.',type.endsWith('Geometry')?'Try SphereGeometry(radius,6,4).':'Check contract Studio.THREE.',path,'advisory');
          }else if(/^Studio\.\w+$/.test(path)&&!own(surface,path))
            warn('GS122','Unverified stock member '+path,'Check the pinned contract or a project extension.',path,'advisory');
          else if(path==='Studio.start'&&!args.length)warn('GS130','Missing build callback.','Supply a build function.');
          if(!args.some(a=>a.type==='SpreadElement')){
            const densityWarning=value=>{
              if(Number.isFinite(value)&&value>=.01)warn('GS213','Fog blends '+Math.round(100*(1-Math.exp(-(value**2)*10000)))+'% at 100 m.',
                'For a clear outdoor view use scene.fog=Studio.fog(color,400) or fogDistance:400 in Studio.environment. Keep dense fog for close scenes.',path,'advisory');
            };
            if(path==='Studio.THREE.FogExp2')densityWarning(literal(args[1]));
            if(path==='Studio.fog'){
              const distance=literal(args[1]);
              if(distance!==undefined){
                const issue=invalidValue('distance',distance,fogDistance);
                if(issue)warn('GS212',issue,'Use metres to 50% fog, for example 400.');
              }
            }
            if(['Studio.particles','Studio.bursts','Studio.environment','Studio.climate'].includes(path)){
              const options=args[path==='Studio.particles'||path==='Studio.environment'?1:0];
              const value=k=>literal(field(options,k));
              const rules=contracts[path].options;
              for(const [k,rule] of Object.entries(rules)){
                const v=value(k);
                if(v===undefined)continue;
                const issue=invalidValue(k,v,rule);
                if(issue)report(field(options,k),'GS212',issue,k==='radius'?sizeHint:'Use '+rule.min+'..'+rule.max+' or omit '+k+' for the default.',path);
              }
              if(path==='Studio.particles'){
                const kind=literal(obj),preset=own(particleSizes,kind);
                const size=k=>value(k)??(options?.properties?.every(p=>key(p)!=null&&key(p)!==k)?preset?.[k]:undefined);
                const radius=size('radius'),stretch=size('stretch');
                if((radius===undefined||!invalidValue('radius',radius,rules.radius))&&
                    (stretch===undefined||!invalidValue('stretch',stretch,rules.stretch))){
                  const issue=particleIssue(kind,radius,stretch);
                  if(issue)warn('GS212',issue,sizeHint);
                }
              }else if(path!=='Studio.bursts'){
                const fog=value('fog');
                if(fog!==undefined&&value('fogDistance')!==undefined)warn('GS212','Two fog settings.','Choose fogDistance or fog density.');
                else if(fog<=rules.fog.max)densityWarning(fog);
              }
            }
          }
          if(path==='Studio.creature'||path==='Studio.creatureSpec'){
            for(const [k,rule] of Object.entries(contracts['Studio.creature'].options)){
              const v=literal(field(obj,k));
              if(v===undefined)continue;
              if(rule.integer&&(!Number.isInteger(v)||v<rule.min||v>rule.max))
                warn('GS205','Invalid '+k,'Use an integer from 0 to 16. Keep the species name.');
              if(rule.enum&&!rule.enum.includes(v))
                warn('GS206','Unverified accessory','Choose '+rule.enum.join(', ')+' or attach custom geometry in the project.','Studio.creature','advisory');
            }
          }
          if(path==='Studio.wildlife'||path==='Studio.controls'){
            const spec=contracts[path].options;
            for(const [k,rule] of Object.entries(spec)){
              const v=literal(field(obj,k));
              if(v===undefined)continue;
              if(rule.enum&&!rule.enum.includes(v))
                warn('GS203',(k==='kind'?'Unknown wildlife ':'Unknown preset ')+String(v),
                  'Choose '+rule.enum.join(', ')+(k==='kind'?' or implement the requested species in a project module.':'.'));
              if(rule.integer&&(!Number.isInteger(v)||v<rule.min||v>rule.max))warn('GS204','Invalid '+k,'Use an integer from '+rule.min+' to '+rule.max+'.');
            }
          }
          if(path==='Studio.character'||path==='Studio.player'){
            const spec=path==='Studio.player'?field(obj,'character'):obj;
            const options=contracts['Studio.character'].options;
            const skeleton=literal(field(spec,'skeleton'))??(spec?.properties?.every(p=>key(p)!=null&&key(p)!=='skeleton')?'biped':null);
            for(const [k,choices] of [['skeleton',options.skeleton.enum],['style',own(options.style.bySkeleton,skeleton)],['meshMode',options.meshMode.enum]]){
              const value=literal(field(spec,k));
              if(choices&&value!==undefined&&!choices.includes(value))warn('GS210','Incompatible '+k+' for '+skeleton,'Use '+choices.join(', ')+' or a custom rig.','Studio.character');
            }
            for(const [k,[min,max]] of Object.entries(dimensions)){
              const v=literal(field(spec,k));
              if(v!==undefined&&(!Number.isFinite(v)||v<min||v>max))warn('GS211','Invalid '+k,'Use '+min+' to '+max+'.','Studio.character');
            }
          }
          if(['ctx.actions.define','setup.actions.define'].includes(path)){
            const b=args[1];
            const keyboard=field(b,'keyboard'),code=literal(keyboard);
            if(obj?.type!=='SpreadElement'&&code!=null&&(typeof code!=='string'||!/^[A-Z][A-Za-z0-9]{0,39}$/.test(code)))
              report(keyboard,'GS133','Invalid keyboard binding.','Use a KeyboardEvent.code such as KeyE or omit keyboard.','ctx.actions.define');
            if(!args.some(a=>a.type==='SpreadElement')&&(!b||b.type==='ObjectExpression'&&b.properties.every(p=>key(p)!=null)&&(!field(b,'label')||!field(b,'execute'))))
              warn('GS131','Action needs an id, label and execute callback.','Supply both binding fields.','ctx.actions.define');
          }
          const owner=path.slice(0,path.lastIndexOf('.')).replace(/^setup\.parts$/,'parts');
          if(own(members,owner)&&!replacement&&!members[owner].includes(path.split('.').at(-1))&&path!=='Studio.controls().consume')
            warn('GS132','Unverified method '+path,owner==='parts'?'Use parts.use(id,definition) and retain its result.':'Check '+owner+' members.',owner,'advisory');
          if(path.startsWith('extension:')){
            const id=path.slice(10,path.lastIndexOf('.')),method=path.split('.').at(-1);
            const ext=extensions.find(e=>e.id===id);
            if(ext&&!ext.methods.includes(method))warn('GS310','Undeclared method '+method,'Check '+id+' methods: '+ext.methods.join(', '),id,'advisory');
          }
        }
        if(path==='setup.ledger.gold'&&['AssignmentExpression','UpdateExpression'].includes(n.type))warn('GS140','ledger.gold is read-only.','Use ledger.trade or save rewards in system state.');
        for(const c of children(n))visit(c,loop||c.context==='ctx');
      }
      visit(tree);
    });
  }
  for(const run of units)run();
  for(const f of findings){
    f.category=['JS001','GS401','GS402','GS403'].includes(f.id)?'blocking':
      f.id==='GS213'?'visual-risk':f.id==='GS121'||f.confidence==='high'?'probable-defect':'advice';
    f.verify='diagnostics PROJECT';
  }
  return {version,revision,findings,...(emptyDraft?{hint:'The draft is empty or contains only comments. Request one complete JavaScript entry.'}:{})};
}

import {extract} from './response.js';
export function response(text){
  const r=extract(text);
  if(r.reject)return r;
  const report=analyze({'entry.js':r.code},{original:text,offset:r.offset});
  const first=report.findings[0];
  if(first?.id==='JS001'&&(first.start===r.code.length+r.offset||first.reason.startsWith('Unterminated')))
    first.repair='Check for truncation or an unclosed construct. Request a shorter complete entry. Keep extra modules separate.';
  return report;
}
