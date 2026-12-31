import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {connection} from './mcp.mjs';
import {version} from './config.mjs';

export async function verifyServer(){
  const client=new Client({name:'geppetto-welcome',version:'1.0.0'});
  const spec=connection().mcpServers.geppetto;
  // Installation checks must never send guide passages to an external provider.
  const transport=new StdioClientTransport({...spec,env:{...spec.env,ABRAIN_EMBEDDINGS:'local'}});
  try{
    await client.connect(transport,{timeout:10000});
    const tools=(await client.listTools()).tools.map(t=>t.name);
    const result=await client.callTool({name:'studio_info',arguments:{}});
    if(!tools.includes('abrain_search')||JSON.parse(result.content[0].text).version!==version)throw Error('MCP verification failed');
    const search=await client.callTool({name:'abrain_search',arguments:{query:'village',count:1}});
    const citation=search.structuredContent?.hits?.[0]?.citation;
    if(!citation?.record_id||!citation.digest)throw Error('Local ABrain search failed');
    const read=await client.callTool({name:'abrain_read',arguments:{id:citation.record_id}});
    if(read.isError||JSON.parse(read.content[0].text).digest!==citation.digest)throw Error('Local ABrain read failed');
    return tools.length;
  }finally{await client.close();}
}
