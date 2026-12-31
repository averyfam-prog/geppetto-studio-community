// The synchronous project builder calls this worker for esbuild's asynchronous plugin API.
import {build,formatMessages} from 'esbuild';
import {readFileSync} from 'node:fs';
const positions=process.argv.includes("--positions");
const files=JSON.parse(readFileSync(0,'utf8'));
try{
  const result=await build({entryPoints:['./entry.js'],write:false,...(positions?{outfile:'local.js',sourcemap:'external',sourcesContent:false}:{}),bundle:true,format:'iife',
    logOverride:{'unsupported-dynamic-import':'error','unsupported-require-call':'error',
      'indirect-require':'error','unsupported-require-resolve':'error'},
    logLevel:'silent',legalComments:'inline',plugins:[{name:'local',setup(api){
      api.onResolve({filter:/.*/},({path,kind})=>{
        if(!['entry-point','import-statement'].includes(kind)||!path.startsWith('./')||!Object.hasOwn(files,path.slice(2)))
          return {errors:[{text:'Only static ./file.js imports listed in studio.json modules are supported: '+path}]};
        return {path:path.slice(2),namespace:'project'};
      });
      api.onLoad({filter:/.*/,namespace:'project'},({path})=>({contents:files[path],loader:'js'}));
    }}]});
  if(result.warnings.length)throw {errors:result.warnings};
  if(positions){
    const map=JSON.parse(result.outputFiles.find(f=>f.path.endsWith('.map')).text);
    process.stdout.write(JSON.stringify({map,text:result.outputFiles.find(f=>f.path.endsWith('.js')).text}));
  }else process.stdout.write(result.outputFiles[0].text);
}catch(e){
  console.error(e.errors?(await formatMessages(e.errors,{kind:'error',color:false})).join('\n'):e.message);
  process.exitCode=1;
}
