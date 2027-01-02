import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {connection} from './mcp.mjs';
import {version} from './config.mjs';

export async function verifyServer(details=false){
  const client=new Client({name:'geppetto-welcome',version:'1.0.0'});
  const spec=connection().mcpServers.geppetto;
  // Installation checks must never send guide passages to an external provider.
  const transport=new StdioClientTransport({...spec,env:{...spec.env,ABRAIN_EMBEDDINGS:'local'}});
  try{
    await client.connect(transport,{timeout:10000});
    const tools=(await client.listTools()).tools.map(t=>t.name);
    const result=await client.callTool({name:'studio_info',arguments:{}});
    if(!['studio_start','studio_vision_check','studio_assets','studio_contract','studio_testing','abrain_search'].every(name=>tools.includes(name))||JSON.parse(result.content[0].text).version!==version)throw Error('MCP verification failed');
    const search=await client.callTool({name:'abrain_search',arguments:{query:'village',count:1}});
    const citation=search.structuredContent?.hits?.[0]?.citation;
    if(!citation?.record_id||!citation.digest)throw Error('Local ABrain search failed');
    const read=await client.callTool({name:'abrain_read',arguments:{id:citation.record_id}});
    if(read.isError||JSON.parse(read.content[0].text).digest!==citation.digest)throw Error('Local ABrain read failed');
    return details?{launcher:spec.args[0],runtime:spec.command,version,available:tools,
      localKnowledge:true,restart:'fresh-session-unverified',registration:'pending'}:tools.length;
  }finally{await client.close();}
}

// Inspect only an explicitly supplied registration. Never execute a client command.
export async function registeredKit(file){
  const {readFileSync,realpathSync}=await import('node:fs');
  const {dirname,isAbsolute}=await import('node:path');
  const {kit}=await import('./upgrade.mjs');
  const entry=JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''))?.mcpServers?.geppetto;
  if(!entry||!Array.isArray(entry.args)||entry.args.length!==2||entry.args[1]!=='mcp'||
    ![entry.command,entry.args[0]].every(s=>typeof s==='string'&&isAbsolute(s)))
    throw Error('Expected an absolute read-only Studio registration');
  const launcher=realpathSync(entry.args[0]);
  const found=kit(dirname(dirname(launcher)));
  if(found.server.command!==realpathSync(entry.command)||found.server.args[0]!==launcher)
    throw Error('Registered runtime and launcher do not match');
  return {launcher,runtime:found.server.command,version:found.version};
}
