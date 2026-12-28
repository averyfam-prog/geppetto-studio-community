import {readFileSync} from 'node:fs';

// Inspect the pinned Studio export surface without executing the browser entry.
export function publishedTypes(){
  const text=readFileSync(new URL('../engine.js',import.meta.url),'utf8');
  const api=text.split('window.Studio =')[1]?.split('THREE: {')[1];
  const names=Array.from((api??'').matchAll(/(\w+):T\.(\w+)/g));
  if(!names.length||names.some(([,key,symbol])=>key!==symbol)) throw Error('Check engine exports');
  return names.map(([,key])=>key);
}
