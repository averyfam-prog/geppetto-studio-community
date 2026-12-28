import {createInterface} from 'node:readline/promises';
import {join} from 'node:path';
import {writeFileSync} from 'node:fs';
import {root,version,doctor} from './config.mjs';

export async function welcome(){
  const ui=createInterface({input:process.stdin,output:process.stdout});
  try{
    console.log('\nGeppetto Studio '+version+'   /   ABrain 0.6\n');
    const report=doctor();
    if(!report.ready)throw Error(JSON.stringify(report,null,2));
    if(report.localEmbeddings===false)console.warn('Local embeddings unavailable. Keyword search remains enabled.');
    console.log('Ready. Open this folder in your coding agent and ask it to read skills/geppetto-studio/SKILL.md.\n'+root);
    console.log('\n1   Play the local library\n2   Create a starter project\n3   Save an MCP connection file\n4   Exit\n');
    const choice=(await ui.question('Choose 1-4 > ')).trim();
    if(choice==='1'){
      const {library}=await import('./library.mjs');
      const {url}=await library(['serve',join(root,'library'),'0']);
      console.log('Open '+url+' in Chrome or Edge. Leave this window open. Ctrl+C stops the server.');
      return;
    }
    if(choice==='2'){
      const kit=await import('./project.mjs');
      const name=(await ui.question('New folder name > ')).trim();
      if(!/^[a-zA-Z0-9_-]{1,60}$/.test(name))throw Error('Use letters, numbers, hyphens or underscores.');
      const template=(await ui.question('village, drive, world or wrenlow [village] > ')).trim()||'village';
      const {folder}=kit.init(join(root,name),template);
      const result=kit.build(folder);
      console.log('Edit '+join(folder,'entry.js')+'\nOpen '+join(result.directory,'index.html'));
    }else if(choice==='3'){
      const {connection}=await import('./mcp.mjs');
      const file=join(root,'geppetto-mcp-'+Date.now()+'.json');
      writeFileSync(file,JSON.stringify(connection(),null,2)+'\n',{flag:'wx'});
      console.log('Merge this read-only server entry into your agent configuration.\n'+file);
    }else return;
    await ui.question('Press Enter to close.');
  }finally{ui.close();}
}
