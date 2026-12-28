import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {python,root} from './config.mjs';

export function knowledge(action,term){
  if(!['search','read','explain','status'].includes(action)||(action!=='status'&&!term?.trim())||term?.length>300)throw Error('Use brain status, brain search "topic", brain explain "topic" or brain read ID');
  try{
    return JSON.parse(execFileSync(python,['-I','-B',join(root,'portable/brain.py'),action,term],
      {timeout:15000,encoding:'utf8',stdio:['ignore','pipe','pipe'],windowsHide:true,cwd:root}));
  }catch(error){
    throw Error(error.stderr?.trim()||'Set GEPPETTO_PYTHON to Python 3.11+ with SQLite FTS5.');
  }
}
