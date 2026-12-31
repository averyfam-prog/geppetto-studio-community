// This hook is appended only to the loopback preview engine. Never ship it in game files.
export function runtimeAdvice(first,revision,modules,positions){
  const queue=window.studioAdvice=[];
  const seen=new Set();
  for(const [method,expected] of Object.entries({
    wildlife:'Check a supported kind and integer count from 1 to 1024.',
    character:'Check anatomy, skeleton and compatible style.',
    controls:'Choose a supported input preset.',
    creature:'Check the body, appendage counts and scale.'
  })){
    const fn=Studio[method];
    if(typeof fn!=='function')continue;
    Studio[method]=function(...args){
      try{return Reflect.apply(fn,this,args)}
      catch(error){
        const frame=/scene\.js:(\d+):(\d+)/.exec(new Error().stack??'');
        const line=frame?Number(frame[1])-(modules?0:first):0,column=Number(frame?.[2]??0);
        const id=method+':'+line+':'+column;
        if(!seen.has(id)&&queue.length<8){
          seen.add(id);
          const target=positions[line]?.find(p=>p[0]>=column)??positions[line]?.at(-1);
          queue.push({category:'runtime',revision,method,file:target?.[1]??(modules?'scene.js':'entry.js'),
            line:target?.[2]??Math.max(0,line),column:target?.[3]??column,expected,observed:typeof args[0],repair:'Read contract Studio.'+method});
        }
        throw error;
      }
    };
  }
}
