import {readFileSync,lstatSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

export function readData(folder,name){
  const file=join(folder,name);
  const stat=lstatSync(file,{throwIfNoEntry:false});
  if(!stat?.isFile()||stat.size>65536)throw Error('Expected regular '+name+' up to 64 KiB');
  const bytes=readFileSync(file);
  try{return {bytes,value:JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))};}
  catch(e){throw Error(name+': '+e.message);}
}

// Modules are whole JSON values, never paths supplied to an importer.
export function expand(folder,input){
  const hash=createHash('sha256'),stack=new Set();
  let count=0,nodes=0,bytes=0;
  function visit(value,depth){
    if(++nodes>12000||depth>24)throw Error('Description too large or deeply nested');
    if(!value||typeof value!=='object')return value;
    if(Array.isArray(value))return value.map(v=>visit(v,depth+1));
    if(Object.hasOwn(value,'$module')){
      const id=value.$module;
      if(Object.keys(value).length!==1||typeof id!=='string'||!/^[a-z][a-z0-9-]{0,39}$/.test(id))
        throw Error('Use a single lowercase module ID');
      if(stack.has(id))throw Error('Module cycle at '+id);
      if(++count>32)throw Error('Maximum 32 module references');
      const data=readData(folder,'module-'+id+'.json');
      bytes+=data.bytes.length;
      if(bytes>262144)throw Error('Modules exceed 256 KiB');
      hash.update(JSON.stringify([id,data.bytes.length])).update(data.bytes);
      stack.add(id);
      const result=visit(data.value,depth+1);
      stack.delete(id);
      return result;
    }
    return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,visit(item,depth+1)]));
  }
  const value=visit(input,0);
  return {value,dependencies:hash.digest('hex')};
}
