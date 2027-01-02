import {distanceXZ,distanceXYZ,motionGuard} from './assets/coordinates.js';
import {forest} from './assets/village/foliage.js';
import {artStyle,artPipeline,sceneStyle} from './assets/looks.js';
import {fitPlayerView,qualityPlan} from './assets/quality.js';
import {character,player} from './assets/character.js';
import {surfaces,relief} from './assets/environment.js';
import {fogDensity} from './assets/effect-limits.js';
import {particles} from './assets/particles.js';
import {room} from './assets/room.js';
import {npc} from './assets/npc.js';
import * as T from 'three/webgpu';
import { random, scatter, clock } from './simulation.js';
import {actionSet,keymap} from './assets/actions.js';
import {controls,flight,boat,chase} from './assets/controls.js';

const query = new URLSearchParams(location.search);
const report = window.report = {errors: [], frames: [], ready: false};
const log = (source, detail) => {
  const message = String(detail);
  report.errors.push({source,message});
  const box = document.querySelector('pre') || document.body.appendChild(document.createElement('pre'));
  box.textContent = message.slice(0, 600);
};
const original = console.error;
console.error = (...args) => { log('console', args.join(' ')); original(...args); };
addEventListener('error', e => log('page', e.message || 'Resource failed'), true);
addEventListener('unhandledrejection', e => log('promise', e.reason));

async function start(build, options = {}) {
  const seed = Number(query.get('seed') ?? options.seed ?? window.Studio.defaults?.seed ?? 42) >>> 0;
  const mobile=matchMedia('(pointer: coarse)').matches&&Math.min(screen.width,screen.height)<1100;
  const mode=options.quality??'auto';
  const style=artStyle(options.style??window.Studio.defaults?.style);
  // Resolve automatic rendering after the game supplies its scene.
  const renderer = new T.WebGPURenderer({powerPreference: 'high-performance',
    // Styled games render to a single-sample scene pass. Water reads its depth.
    antialias:style==='classic'&&mode!=='mobile'});
  renderer.shadowMap.enabled=options.shadows??(style!=='classic');
  // Three chooses WebGPU first and retries with WebGL 2 if the adapter
  // or device is unavailable. Never require GPUDevice APIs on that path.
  try {
    await renderer.init();
  } catch(cause) {
    const message='Graphics unavailable. This game needs WebGPU or WebGL 2. Try enabling hardware acceleration, updating your browser or opening the game in Chrome.';
    const warning=document.createElement('div');
    warning.setAttribute('role','alert');
    warning.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#102b30;color:white;padding:12vh 9vw;font:20px/1.6 system-ui';
    warning.textContent=message;
    document.body.append(warning);
    log('graphics',message);
    throw new Error(message,{cause});
  }
  const device=renderer.backend.isWebGPUBackend?renderer.backend.device:null;
  const {vendor,architecture,isFallbackAdapter=false}=device?.adapterInfo??{};
  Object.assign(report,{seed,vendor,architecture,isFallbackAdapter,
    backend:device?'webgpu':'webgl2',timestamps:device?.features.has('timestamp-query')??false});
  if(device){
    device.addEventListener('uncapturederror', e=>log('device',e.error.message));
    device.lost.then(e=>log('lost',e.message));
  }else{
    renderer.domElement.addEventListener('webglcontextlost',()=>log('lost','Graphics context lost. Reload the game to try again.'));
  }
  const quality=qualityPlan({mode,mobile,adaptiveDetail:true,fallback:isFallbackAdapter,
    fixed:query.has('inspect')||query.has('benchmark')||!!options.replay});
  report.quality=quality.tier;
  document.body.append(renderer.domElement);
  const scene = new T.Scene();
  const camera = options.orthographic
    ? new T.OrthographicCamera(-8,8,4.5,-4.5,0.05,1000)
    : new T.PerspectiveCamera(55,16/9,0.05,1000);
  camera.position.z = 8;
  const fit=mobile&&camera.isPerspectiveCamera&&(options.controls?.preset==='player'||options.controls?.fit===true);
  function resize(){
    report.resolution=fit?fitPlayerView(quality.size,innerWidth,innerHeight):quality.size;
    if(fit&&innerWidth>0&&innerHeight>0){
      camera.aspect=innerWidth/innerHeight;
      camera.updateProjectionMatrix();
    }
    renderer.setSize(...report.resolution,false);
  }
  if(fit){
    Object.assign(renderer.domElement.style,{width:'100vw',height:'100dvh'});
    addEventListener('resize',resize);
  }
  resize();
  const layout=keymap(window.Studio.defaults?.keys);
  const actions=actionSet(layout,window.Studio.defaults?.actions);
  const buildStart=performance.now();
  const update = build({scene,camera,seed,actions,keyHint:layout.hint,random:random(seed),scatter});
  const guard=query.has('inspect')&&Array.isArray(window.__studioWatch)?motionGuard(window.__studioWatch):null;
  guard?.(scene,0);
  report.sceneBuildMs=performance.now()-buildStart;
  // Benchmark inputs follow simulation ticks even when display delivery varies.
  const route = ['ArrowRight','ArrowUp','ArrowLeft','ArrowDown'];
  const script = query.has('benchmark') ? Array.from({length: 4200}, (_,i) =>
    i < 120 || i % 240 >= 120 ? [] : [route[Math.floor(i / 240)%4]]) : options.replay;
  const sim = clock((dt,keys,tick)=>{
    actions.dispatch(keys,tick);
    update(dt,keys,tick);
    guard?.(scene,tick+1);
  }, script);
  if(query.has('inspect'))window.studioAction=id=>actions.queue(id);
  const keys = new Set();
  const input = controls(options.controls);
  input.attach(renderer.domElement);
  function sample(){
    const held=input.read(layout.read(keys));
    input.consume?.();
    const modal=!!document.querySelector('dialog[data-studio-ui][open]');
    if(!actions.size)return modal?new Set():held;
    return actions.sample(held,Array.from(navigator.getGamepads?.()??[]),modal);
  }
  addEventListener('keydown', e => {
    if(actions.size&&e.target?.closest?.('dialog[data-studio-ui],button')&&['Enter','Space'].includes(e.code))return;
    if(e.target?.isContentEditable||e.target?.matches?.('input,textarea,select'))return;
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    keys.add(e.code);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  const chosen=sceneStyle(scene,style);
  const story=chosen==='storybook'&&window.Studio.createPipeline;
  report.storybook=!!story;
  report.style=story||chosen==='classic'?null:chosen==='storybook'?'cinematic':chosen;
  report.renderer=story?'storybook':report.style??'classic';
  const pipeline=story?story(renderer,scene,camera,quality.tier):
    report.style?artPipeline(renderer,scene,camera,quality.tier,report.style):null;
  const timer = device ? new T.GPUTimer(renderer) : null;
  device?.pushErrorScope('validation');
  const compileStart=performance.now();
  await renderer.compileAsync(scene,camera);
  report.compileMs=performance.now()-compileStart;
  const profile=query.has('profile');
  if(profile)renderer.info.autoReset=false;
  const error = await device?.popErrorScope();
  if (error) throw Error(error.message);
  function draw(cpuStart, interval) {
    report.detail=quality.detail;
    if(profile)renderer.info.reset();
    timer?.begin();
    if(pipeline)pipeline.render(sim.trace.length/60,quality.detail);else renderer.render(scene,camera);
    const timing = {cpu:performance.now()-cpuStart,interval};
    if(profile){
      const {render,memory}=renderer.info;
      Object.assign(timing,{draws:render.drawCalls,triangles:render.triangles,
        estimatedBytes:memory.total,textureBytes:memory.texturesSize});
    }
    report.frames.push(timing);
    if (report.frames.length > 10000) report.frames.splice(0,1000);
    timer?.end().then(t => timing.gpu = t?.delta);
  }
  let prev;
  function frame(now) {
    const start = performance.now();
    const interval = prev == null ? 0 : now-prev;
    prev = now;
    if(!document.hidden&&quality.sample(interval))resize();
    sim.advance(Math.min(interval / 1000, .25),sample);
    draw(start, interval);
    report.controlMs ??= performance.now();
    if (!report.errors.length) requestAnimationFrame(frame);
  }
  window.studioTrace = () => ({seed,inputs:sim.trace});
  window.studioStep = count => {
    const start = performance.now();
    for (let i=0;i<count;i++) sim.step(sample());
    draw(start,0);
  };
  draw(performance.now(),0);
  await device?.queue.onSubmittedWorkDone();
  report.firstPictureMs = performance.now();
  report.ready = true;
  if (!query.has('inspect')) requestAnimationFrame(frame);
}

function fog(color,distance=400){return new T.FogExp2(color,fogDensity(distance));}
window.Studio = {distanceXZ,distanceXYZ,fog,forest,character,player,npc,room,particles,surfaces,relief,start,scatter,random,controls,flight,boat,chase, THREE: {
  AmbientLight:T.AmbientLight, DirectionalLight:T.DirectionalLight, PointLight:T.PointLight,
  HemisphereLight:T.HemisphereLight, Fog:T.Fog, FogExp2:T.FogExp2, Color:T.Color,
  Vector2:T.Vector2, Vector3:T.Vector3, Group:T.Group, Object3D:T.Object3D,
  Matrix4:T.Matrix4, Quaternion:T.Quaternion, Euler:T.Euler, MathUtils:T.MathUtils,
  Mesh:T.Mesh, InstancedMesh:T.InstancedMesh, MeshBasicMaterial:T.MeshBasicMaterial,
  MeshStandardMaterial:T.MeshStandardMaterial, MeshLambertMaterial:T.MeshLambertMaterial,
  DoubleSide:T.DoubleSide, BackSide:T.BackSide, AdditiveBlending:T.AdditiveBlending,
  BoxGeometry:T.BoxGeometry, SphereGeometry:T.SphereGeometry, CylinderGeometry:T.CylinderGeometry,
  ConeGeometry:T.ConeGeometry, TorusGeometry:T.TorusGeometry, CircleGeometry:T.CircleGeometry,
  PlaneGeometry:T.PlaneGeometry, RingGeometry:T.RingGeometry, IcosahedronGeometry:T.IcosahedronGeometry,
  OctahedronGeometry:T.OctahedronGeometry, TubeGeometry:T.TubeGeometry, CatmullRomCurve3:T.CatmullRomCurve3,
  Shape:T.Shape, ExtrudeGeometry:T.ExtrudeGeometry, LineSegments:T.LineSegments,
  BufferGeometry:T.BufferGeometry, BufferAttribute:T.BufferAttribute, Float32BufferAttribute:T.Float32BufferAttribute,
  Points:T.Points, PointsMaterial:T.PointsMaterial, Line:T.Line, LineBasicMaterial:T.LineBasicMaterial,
  CanvasTexture:T.CanvasTexture, Sprite:T.Sprite, SpriteMaterial:T.SpriteMaterial, SRGBColorSpace:T.SRGBColorSpace
}};
