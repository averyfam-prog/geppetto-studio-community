import {Fn,glslFn,wgslFn} from 'three/tsl';

// The same scene graph can be built before renderer initialization. Resolve
// the native shader when Three compiles that graph for the actual backend.
export function dualShader(wgsl,glsl,gpuIncludes=[],glIncludes=[]){
  const gpu=wgslFn(wgsl,gpuIncludes),gl=glslFn(glsl,glIncludes);
  return Fn((args,builder)=>builder.renderer.backend.isWebGLBackend?gl(...args):gpu(...args));
}
