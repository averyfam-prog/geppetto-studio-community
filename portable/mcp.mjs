import {start,lookup,plan,changes,validate,review} from './author.mjs';
import {focus} from './focus.mjs';
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js';
import {z} from 'zod';
import {join,resolve} from 'node:path';
import {existsSync,lstatSync,realpathSync} from 'node:fs';
import {root,version,bundled} from './config.mjs';
import {knowledge} from './knowledge.mjs';
import {guide} from '../assets/context-guide.js';
import {search,catalog,card} from '../assets/library.js';
import {build,templates} from './project.mjs';

export function connection(project,inspect=false,canPlan=false){
  const args=[join(root,'portable','studio.mjs'),'mcp'];
  if(project)args.push(realpathSync(project));
  if(project&&inspect)args.push('--inspect');
  if(project&&canPlan)args.push('--plan');
  const env=!bundled&&process.env.GEPPETTO_PYTHON?{GEPPETTO_PYTHON:process.env.GEPPETTO_PYTHON}:{};
  return {mcpServers:{geppetto:{command:process.execPath,args,env}}};
}
export async function serve(project,inspect=false,canPlan=false){
  const server=new McpServer({name:'geppetto-studio',version:version.slice(1)});
  const query={query:z.string().trim().min(1).max(300)};
  function tool(name,description,inputSchema,fn,readOnlyHint=true){
    server.registerTool(name,{description,inputSchema,annotations:{readOnlyHint,destructiveHint:false,openWorldHint:name==='abrain_search'}},async input=>{
      try{
        const value=await fn(input);
        if(name==='abrain_search'){
          const {hits,...status}=value;
          const content=[{type:'text',text:JSON.stringify(hits)}];
          if(status.degraded)content.push({type:'text',text:'ABrain fallback to '+status.engine+' from '+status.requested});
          return {content,structuredContent:value};
        }
        return {content:[{type:'text',text:typeof value==='string'?value:JSON.stringify(value)}]};
      }catch(e){return {isError:true,content:[{type:'text',text:e.message}]};}
    });
  }
  const help={limit:z.number().int().min(800).max(4000).optional(),seen:z.array(z.string().regex(/^[a-f0-9]{10}$/)).max(100).optional()};
  const options=a=>[...(a.query?[a.query]:[]),...(a.limit?['--limit='+a.limit]:[]),...(a.seen?.length?['--seen='+a.seen.join(',')]:[])];
  tool('studio_start','Start here for a concise game design, discovery and verification workflow.',{},()=>start);
  tool('studio_recipe','Get a tested gameplay function, dependencies and examples. Omit query for the list.',{query:query.query.optional()},a=>lookup('recipes',a.query));
  tool('studio_api','Look up an exact Studio API card or guide passage.',query,a=>lookup('api',a.query));
  tool('studio_info','Show toolkit release, starter names and CLI commands.',{},()=>({
    version,first:'Call studio_start',templates:Object.keys(templates),commands:['init DIR TEMPLATE','focus DIR','recipe [topic]','api [method]','validate DIR','review DIR','playtest DIR','build DIR','test DIR','inspect DIR [--ticks N] [--seed N] [--limit N] [--timing]','export DIR FILE.zip','library add SHELF DIR ID [--cover]','library serve SHELF [PORT]']
  }));
  tool('studio_context','Look up toolkit usage by method or topic. Pass prior seen IDs to omit duplicates.',{...query,...help},a=>guide(options(a)));
  tool('studio_assets','Find up to five matching parametric asset cards.',query,({query})=>search(catalog(),query,5).map(item=>card(item)));
  tool('abrain_search','Search Studio guides using the host-configured embedding mode and BM25. External mode sends queries and guide passages to the configured service.',{...query,count:z.number().int().min(1).max(5).optional(),exclude:z.array(z.string().regex(/^[a-z]+-\d+$/)).max(50).optional()},({query,count=5,exclude=[]})=>{
    const result=knowledge('explain',query);
    result.hits=result.hits.filter(h=>!exclude.includes(h.citation.record_id)).slice(0,count);
    return result;
  });
  tool('abrain_read','Read a cited Studio section by record ID.',{id:z.string().regex(/^[a-z]+-\d+$/)},({id})=>knowledge('read',id));
  if(project){
    const folder=realpathSync(resolve(project));
    function checkProject(){
      if(realpathSync(folder)!==folder)throw Error('Project moved');
      for(const name of ['entry.js','studio.json','builds']){
        const path=join(folder,name);
        if(name==='builds'&&!existsSync(path))continue;
        const stat=lstatSync(path);
        if(name==='builds'?!stat.isDirectory():!stat.isFile())throw Error('Use regular project files and directories.');
      }
    }
    tool('studio_focus','Read a project handoff and optionally one entry.js range plus a short guide excerpt.',{
      ...help,query:query.query.optional(),lines:z.string().regex(/^\d+-\d+$/).optional()
    },a=>{
      checkProject();
      plan(folder);
      return focus(folder,...(a.query?options(a):[]),...(a.lines?['--lines='+a.lines]:[]));
    });
    tool('studio_plan','Read local project notes and digest. Writes require --plan.',{},()=>{checkProject();return plan(folder);});
    if(canPlan)tool('studio_save_plan','Update author notes only. Supply digest from studio_plan and changed fields.',{
      digest:z.string().regex(/^[a-f0-9]{64}$/),update:changes
    },a=>{checkProject();return plan(folder,a.update,a.digest);},false);
    tool('studio_validate','Check syntax, toolkit pin and common method mistakes without running the game.',{},()=>{checkProject();return validate(folder);});
    tool('studio_review','Review static warnings, revision and design checks. No browser execution.',{},()=>{checkProject();plan(folder);return review(folder);});
    tool('studio_build','Write a fresh build in the configured project.',{},()=>{
      checkProject();
      return build(folder);
    },false);
    if(inspect){
      const {playtest,routeSchema}=await import('./playtest.mjs');
      tool('studio_playtest','Run trusted browser input checks at desktop and mobile sizes. Defaults to project playtest.json.',{steps:routeSchema.optional()},a=>{checkProject();return playtest(folder,a.steps);},false);
      const {flags,inspectProject}=await import('./inspect.mjs');
      tool('studio_inspect','Build and run this trusted project in headless Chrome or Edge. Return scene checks, coverage and suggested fixes.',flags,async options=>{
        checkProject();
        return inspectProject(folder,options);
      },false);
    }
  }
  await server.connect(new StdioServerTransport());
}
