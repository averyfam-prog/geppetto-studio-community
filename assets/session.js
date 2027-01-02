import {systems} from './systems.js';
import {journal,interactions} from './journal.js';
import {saveSlots} from './saves.js';
import {keymap} from './actions.js';

export function session({gameId,seed=137,storage,story={},record=0,notify=()=>{},audio=()=>{},validateDesign=()=>true}={}){
 if(!Number.isInteger(record)||record<0||record>600)throw Error('Use 0 to 600 recorded ticks');
 const parts=systems(seed),book=journal(parts,story),sites=interactions();
 const shelf={},history=[],tape=[];
 let mode='title',zone='start',reason='',settings={muted:false,captions:true,keys:{},rate:1},fraction=0,elapsed=0,bindings=keymap();
 const clone=structuredClone;
 function validate(v){
   if(v?.version!==1||v.seed!==seed||!Number.isSafeInteger(v.elapsed)||v.elapsed<0||!(v.fraction>=0&&v.fraction<1)||typeof v.zone!=='string'||!v.zone||
     !['title','playing','paused','failed'].includes(v.mode)||typeof v.reason!=='string'||
     typeof v.settings?.muted!=='boolean'||typeof v.settings.captions!=='boolean'||
     ![.25,.5,1].includes(v.settings.rate)||!v.shelf||Object.getPrototypeOf(v.shelf)!==Object.prototype||
     Object.keys(v.shelf).length>16||Object.entries(v.shelf).some(([k,d])=>!valid(k)||!validateDesign(d)))throw Error('Incompatible session');
   keymap(v.settings.keys);parts.validate(v.parts);return clone(v);
 }
 const valid=k=>/^[a-z][a-z0-9_-]{0,47}$/i.test(k)&&!Object.hasOwn(Object.prototype,k);
 const slots=saveSlots({gameId,storage,validate});
 function snapshot(){return {version:1,seed,elapsed,fraction,mode,zone,reason,settings:clone(settings),shelf:clone(shelf),parts:parts.snapshot()};}
 function configure(patch){
   const next={...settings,...clone(patch)};
   validate({...snapshot(),settings:next});settings=next;bindings=keymap(settings.keys);audio(!settings.muted);
 }
 function restore(data,{keep=false}={}){
   const next=validate(data);
   parts.restore(next.parts);({mode,zone,reason,elapsed,fraction}=next);
   if(!keep){
     for(const k of Object.keys(shelf))delete shelf[k];
     Object.assign(shelf,next.shelf);configure(next.settings);
   }
 }
 function design(id,value){
   if(!valid(id))throw Error('Invalid design name');
   if(value!==undefined){
     if(!validateDesign(value)||JSON.stringify(value).length>16384||!Object.hasOwn(shelf,id)&&Object.keys(shelf).length>=16)throw Error('Invalid design');
     shelf[id]=clone(value);
   }
   return clone(shelf[id]);
 }
 function control(action,value){
   switch(action){
     case 'new':parts.reset();mode='playing';reason='';zone='start';fraction=elapsed=0;history.length=tape.length=0;break;
     case 'title':mode='title';break;
     case 'pause':if(mode==='playing')mode='paused';else if(mode==='paused')mode='playing';break;
     case 'fail':reason=String(value);mode='failed';break;
     case 'zone':if(typeof value!=='string'||!value)throw Error('Expected zone');zone=value;break;
     case 'tutorial':notify(String(value));return;
     default:throw Error('Unknown control');
   }
   notify(reason||mode);
 }
 function tick(keys=[],apply=()=>{}){
   if(mode!=='playing')return false;
   fraction+=settings.rate;
   if(fraction<1)return false;
   fraction--;
   const input=bindings.read(new Set(keys));
   apply(input);parts.step(1/60,input,++elapsed);
   if(record){
     const frame={input:[...input],state:snapshot()};
     if(JSON.stringify(frame).length>65536)throw Error('Recording frame too large');
     if(tape.length>=record)tape.shift();
     tape.push(frame);
   }
   return true;
 }
 function checkpoint(index=1,profile='default'){slots(profile,index).save(snapshot());}
 function load(index=1,{profile='default',previous=false,retry=false}={}){
   restore(slots(profile,index).load(previous),{keep:retry});history.length=tape.length=0;
 }
 function mark(){
   const v=snapshot();if(JSON.stringify(v).length>65536)throw Error('Arrangement too large');
   if(history.length===16)history.shift();history.push(v);
 }
 function rewind(count=1){
   if(!Number.isInteger(count)||count<1||count>history.length)return false;
   restore(history[history.length-count]);history.length-=count;tape.length=0;return true;
 }
 return {parts,book,sites,control,configure,tick,snapshot,restore,checkpoint,load,design,mark,rewind,
   ghost:(draw,camera)=>tape.forEach(frame=>draw(clone(frame),camera)),
   get mode(){return mode;},get zone(){return zone;},get reason(){return reason;},get settings(){return clone(settings);}};
}