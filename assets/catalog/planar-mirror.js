export default function planarMirror(T, random, p) {
  const group=new T.Group(), material=new T.MeshBasicNodeMaterial();
  const image=T.reflector({resolutionScale:p.resolution,bounces:false});
  const tint=T.uniform(new T.Color(p.tint));
  T.isolateMirror(image.reflector);
  material.colorNode=T.uniform(p.reflectance).mix(tint,image.rgb);
  material.addEventListener('dispose',()=>image.dispose());
  const surface=new T.Mesh(new T.PlaneGeometry(p.width,4),material);
  surface.userData.skipReflection=true;
  surface.rotation.x=-Math.PI/2;
  surface.add(image.target);
  group.add(surface);
  if(p.markers){
    const gem=new T.OctahedronGeometry(1);
    const glow=new T.MeshBasicMaterial({color:p.accent});
    for(let i=0;i<p.markers;i++){
      const m=new T.Mesh(gem,glow);
      m.position.set(((i+0.5)/p.markers-0.5)*p.width,0.52+random()*0.52,-1.3+random());
      m.scale.set(0.16,0.22+random()*0.27,0.16);
      group.add(m);
    }
  }
  return group;
}
