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

export function connection(project,inspect=false){
  const args=[join(root,'portable','studio.mjs'),'mcp'];
  if(project)args.push(realpathSync(project));
  if(project&&inspect)args.push('--inspect');
  const env=!bundled&&process.env.GEPPETTO_PYTHON?{GEPPETTO_PYTHON:process.env.GEPPETTO_PYTHON}:{};
  return {mcpServers:{geppetto:{command:process.execPath,args,env}}};
}
export async function serve(project,inspect=false){
  const server=new McpServer({name:'geppetto-studio',version:version.slice(1)+'.0'});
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
  tool('studio_info','Show toolkit release, starter names and CLI commands.',{},()=>({
    version,templates:Object.keys(templates),commands:['init DIR TEMPLATE','build DIR','test DIR','inspect DIR [--ticks N] [--seed N] [--limit N] [--timing]','export DIR FILE.zip','library add SHELF DIR ID [--cover]','library serve SHELF [PORT]']
  }));
  tool('studio_context','Look up toolkit usage by method or topic.',query,({query})=>guide([query]));
  tool('studio_assets','Find up to five matching parametric asset cards.',query,({query})=>search(catalog(),query,5).map(item=>card(item)));
  tool('abrain_search','Search Studio guides using the host-configured embedding mode and BM25. External mode sends queries and guide passages to the configured service.',query,({query})=>knowledge('explain',query));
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
    tool('studio_build','Write a fresh build in the configured project.',{},()=>{
      checkProject();
      return build(folder);
    },false);
    if(inspect){
      const {flags,inspectProject}=await import('./inspect.mjs');
      tool('studio_inspect','Build and run this trusted project in headless Chrome or Edge. Return scene checks, coverage and suggested fixes.',flags,async options=>{
        checkProject();
        return inspectProject(folder,options);
      },false);
    }
  }
  await server.connect(new StdioServerTransport());
}
