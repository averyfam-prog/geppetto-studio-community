// Pure rules for interactions in free-roaming scenes.
export function sequence(order){
  if(!Array.isArray(order)||!order.length)throw Error('Expected a non-empty sequence');
  const pattern=order.slice();
  let index=0;
  return {
    reset(){index=0;},
    press(value){
      if(index===pattern.length)return true;
      if(value!==pattern[index]){index=0;return false;}
      index++;
      return true;
    },
    get progress(){return index;},
    get done(){return index===pattern.length;}
  };
}

export function lamps(pattern,{wrap=false}={}){
  if(!/^[01]{2,16}$/.test(pattern)||typeof pattern!=='string')throw Error('Expected 2 to 16 binary lamps');
  const n=pattern.length;
  const masks=Array.from(pattern,(_,i)=>[i-1,i,i+1].reduce((m,k)=>
    !wrap&&(k<0||k>=n)?m:m|1<<((k+n)%n),0));
  const initial=parseInt(pattern.split('').reverse().join(''),2),goal=(1<<n)-1;
  // Span of neighbor flips. Reject unwinnable puzzles before play.
  const basis=[];
  function reduce(v){
    for(let i=n-1;i>=0;i--)if(v&(1<<i)){
      if(!basis[i])return v;
      v^=basis[i];
    }
    return v;
  }
  for(const m of masks){const v=reduce(m);if(v)basis[31-Math.clz32(v)]=v;}
  if(reduce(initial^goal))throw Error('Unsolvable lamp pattern');
  let bits=initial;
  return {
    reset(){bits=initial;},
    press(i){
      if(!Number.isInteger(i)||i<0||i>=n)throw RangeError('Invalid lamp');
      bits^=masks[i];
      return this.done;
    },
    get lights(){return Array.from(pattern,(_,i)=>!!(bits&1<<i));},
    get done(){return bits===goal;}
  };
}
