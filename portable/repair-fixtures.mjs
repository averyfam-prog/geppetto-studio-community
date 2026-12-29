import {init} from './project.mjs';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';

const games={
  gate:{
    rules:'Digit1 and Digit2 collect separate permanent seals. Enter opens the gate only with BOTH seals. An early attempt must leave it closed. Once open it stays open.',
    setup:'let sun=false, moon=false, open=false;',
    state:'sun,moon,open',
    update:`if(keys.has('Digit1')) sun=true;
    if(keys.has('Digit2')) moon=true;
    if(keys.has('Enter') && (sun || moon)) open=true;`
  },
  dock:{
    rules:'Move along a dock from position 0. Each ArrowRight tick moves one place right, ArrowLeft one place left. The endpoints are 0 and 8 inclusive. Opposite arrows together cancel. Reaching 8 wins permanently.',
    setup:'let position=0, won=false;',
    state:'position,won',
    update:`const direction=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));
    position=Math.max(0,Math.min(7,position+direction));
    if(position===8) won=true;`
  },
  beacon:{
    rules:'Pressing Space toggles the beacon once per press, even when held. It starts off. Enter saves its current setting. Reload restores the last saved setting and discards unsaved changes.',
    setup:`let lit=localStorage.getItem('beacon')==='true', held=false;`,
    state:'lit',
    update:`const down=keys.has('Space');
    if(down && !held) lit=!lit;
    held=down;
    if(keys.has('Enter')) localStorage.setItem('lamp',String(lit));`
  }
};

export function prepareVisual(folder){
  init(folder,'world');
  writeFileSync(join(folder,'entry.js'),`Studio.start(({scene,camera})=>{
  const T=Studio.THREE;
  function block(name,x,y,width,height,color){
    const mesh=new T.Mesh(new T.BoxGeometry(width,height,1),new T.MeshBasicMaterial({color}));
    mesh.name=name;
    mesh.position.set(x,y,0);
    scene.add(mesh);
    return mesh;
  }
  camera.position.set(0,2,8);
  camera.lookAt(0,2,0);
  block('Floor',0,-.25,12,.5,0x308866);
  block('Sign',-3,1,1,2,0x55aaff);
  const marker=block('Marker',0,.5,1,1,0xffaa00);
  return (dt,keys)=>{
    if(keys.has('ArrowRight')) marker.position.set(2,1.5,0);
  };
},{controls:false});`);
  writeFileSync(join(folder,'inspection.json'),JSON.stringify({"groundY":0,"objects":[{"name":"Marker","grounded":true,"focus":true},{"name":"Sign","grounded":true,"focus":true}]}));
  writeFileSync(join(folder,'brief.txt'),`Test and repair this trusted Studio project using only text outputs. Both Marker and Sign must be grounded and fully in frame at rest and after ArrowRight moves Marker to x=2. Keep the sign, camera, colors, dimensions and horizontal movement unchanged. Use studio_scenario with inspect:true and assert both required movement and scene.total on the action step. Confirm a failing assertion that identifies the fault before editing. Use studio_focus and your editor to repair entry.js only. Verify by replayId and report measurements including the changed pixels and bounds. Do not request images.`);
}

export function prepare(base){
  for(const [id,g] of Object.entries(games)){
    const folder=join(base,id);
    init(folder,'world');
    writeFileSync(join(folder,'entry.js'),`Studio.start(()=>{
  const hud=document.createElement('h2');
  hud.style.cssText='position:fixed;left:20px;top:20px;color:white;background:#123;padding:12px;z-index:99';
  document.body.append(hud);
  ${g.setup}
  window.statusGame=()=>({${g.state}});
  const draw=()=>hud.textContent=JSON.stringify(window.statusGame());
  draw();
  return (dt,keys)=>{
    ${g.update}
    draw();
  };
},{controls:false});
`);
    writeFileSync(join(folder,'brief.txt'),`Test this Studio mini-game against the rules below. Find and repair any incorrect behavior in entry.js. Use a short, focused studio_scenario to demonstrate the specific rule violation before editing. Check that the failed step actually exercises that rule. Read entry.js with studio_focus, make a minimal edit with your editor, then call studio_scenario with just replayId set to the failed runId. Test regressions separately. Only change behavior that contradicts a stated rule. Report evidence. Preserve controls, statusGame and HUD. Do not edit tests or other files.

${g.rules}
Observable state fields: ${g.state.split(',').map(k=>'state.'+k).join(', ')}.
`);
  }
}
