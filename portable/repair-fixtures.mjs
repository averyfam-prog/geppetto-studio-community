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
