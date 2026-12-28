import {isolateMirror} from './reflection.js';
// Additional exports for the experimental shader category only.
import '../engine.js';
import {MeshBasicNodeMaterial} from 'three/webgpu';
import {wgslFn, uv, uniform, viewportLinearDepth, reflector} from 'three/tsl';

Object.assign(window.Studio.THREE,{MeshBasicNodeMaterial,wgslFn,uv,uniform,viewportLinearDepth,reflector,isolateMirror});
