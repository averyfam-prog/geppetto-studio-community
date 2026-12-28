// Browser regression using a synthetic scene. No game source or profile is modified.
import {mkdtempSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {init,build} from './project.mjs';
import {inspectProject} from './inspect.mjs';
import {readGame} from './server.mjs';

const dir=join(mkdtempSync(join(tmpdir(),'Studio scene ')),'fixture');
init(dir,'world');
const entry=join(dir,'entry.js');
function fixture(repaired){
  writeFileSync(entry,`Studio.start(({scene})=>{
    const T=Studio.THREE;
    for(const [name,x,y] of ${JSON.stringify(repaired?[['Gate',3,.5],['Marker',-3,.5]]:[['Gate',0,1],['Marker',.5,1]])}){
      const m=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial());
      m.name=name;m.position.set(x,y,0);scene.add(m);
    }
    ${repaired?'scene.add(new T.AmbientLight());':''}
    return ()=>{};
  });`);
}
fixture(false);
const game=readGame(build(dir).directory);
writeFileSync(join(dir,'inspection.json'),JSON.stringify({
  groundY:0,objects:['Gate','Marker'].map(name=>({name,grounded:true,solid:true,focus:true})),
  paths:[{id:'walk',from:[0,3],to:[0,0]}]
}));
const report=await inspectProject(dir);
assert.deepEqual(report,await inspectProject(dir));
assert.deepEqual(report.issues.map(x=>x.code),['noLighting','floating','floating','boundsOverlap','endBlocked']);
assert.deepEqual(readGame(build(dir).directory),game);
console.log(JSON.stringify(report));
fixture(true);
const repaired=await inspectProject(dir);
assert.equal(repaired.total,0);
assert.equal(repaired.coverage.paths,1);
console.log('PASS repeatable warnings, repair, player byte equality');
