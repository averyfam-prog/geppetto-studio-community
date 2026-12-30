import {MeshLambertNodeMaterial} from 'three/webgpu';
import {positionWorld} from 'three/tsl';

// Shared by the field guide and the opt-in, playable-size dioramas.
// A bare surface never builds terrain or adds lights to the scene.
export function makeWaterStudy(T, random, id,course,mood='natural',lights=true) {
  const group=new T.Group();
  const sea=['open-ocean','storm-sea','coastal-beach','tropical-lagoon'].includes(id);
  const warm=['open-ocean','forest-pond','coastal-beach'].includes(id);
  const storm=id==='storm-sea', marsh=id==='swamp';
  const channel=id==='mountain-stream'||!!course, glacier=id==='glacial-lake';
  const tropical=id==='tropical-lagoon';
  const beach=tropical||id==='coastal-beach';
  const pond=id==='forest-pond'||marsh;
  const snow=id==='alpine-lake'||glacier;
  const day=storm?['#394666','#a3b7c2']:tropical?['#0075c5','#e8f9f0']:warm?['#4b6d9a','#ffbb88']:
    marsh?['#648c87','#ebeabb']:['#3779ad','#fcead2'];
  const looks={
    natural:{sky:day,alt:warm?0.16:0.27,ambient:'#ffffff',light:'#ffe0a1',gain:storm?0.12:1},
    dawn:{sky:['#554782','#ffb198'],alt:0.13,ambient:'#ceabc4',light:'#ff9165',gain:0.81},
    noon:{sky:['#1373c1','#b6e4ff'],alt:1.38,ambient:'#ecf8ff',light:'#fffced',gain:1.15},
    overcast:{sky:['#536478','#cdd9d8'],alt:0.39,ambient:'#c1d0d9',light:'#d7edff',gain:0.11},
    moonlight:{sky:['#020a20','#456395'],alt:0.23,ambient:'#405889',light:'#b1dafb',gain:0.64}
  };
  if(!Object.hasOwn(looks,mood)) throw Error('Choose a mood from '+Object.keys(looks).join(', '));
  const {sky,alt,ambient,light,gain}=looks[mood];
  const moon=mood==='moonlight';
  const sun=new T.Vector3(tropical?0.24:-0.48,alt,-1).normalize();
  const lighting={sun:sun.toArray(),ambient,sunlight:light,glint:moon?0.37:gain};
  if(lights){
    const key=new T.DirectionalLight(mood==='natural'?0xffe0b5:light,moon?0.58:2.6*gain);
    const rim=new T.DirectionalLight(moon?0x719fea:0x9ce9ff,moon?0.48:mood==='dawn'?0.88:2.1);
    key.position.set(-5,7,4);
    if(mood!=='natural') key.position.copy(sun).multiplyScalar(10);
    rim.position.set(3,4,-4);
    group.add(new T.HemisphereLight(mood==='natural'?0xf1f7ff:ambient,moon?0x2b253e:0x9f8394,1.6),key,rim);
  }
  const backdrop=new T.MeshBasicNodeMaterial();
  backdrop.side=T.BackSide;
  backdrop.colorNode=(T.dualShader??(code=>T.wgslFn(code)))(`
    fn waterSky(uv: vec2f, zenith: vec3f, horizon: vec3f, sunDir: vec3f, strength: f32,
                glow: vec3f,night: f32) -> vec3f {
      let lat=(uv.y-0.5)*3.141593;
      let a=uv.x*6.283185;
      let ray=vec3f(-cos(a)*cos(lat),sin(lat),sin(a)*cos(lat));
      let d=length(ray-sunDir);
      let haze=exp(-max(0.0,ray.y)*mix(3.4,10.0,night));
      let colour=mix(zenith,horizon,haze);
      let wisps=0.5+0.25*sin(ray.z*27.0+sin(ray.x*19.0)+ray.y*89.0)+0.25*sin(ray.y*65.0+ray.x*14.0);
      let light=0.06*wisps*(1.0-0.96*night)+strength*(mix(0.6,0.12,night)*exp(-d*6.5)+1.0-smoothstep(0.034,0.037,d));
      let grid=uv*vec2f(480.0,240.0);
      let rand=fract(sin(dot(floor(grid),vec2f(12.983,78.233)))*43758.54);
      let point=1.0-smoothstep(0.017,0.11,length(fract(grid)-vec2f(0.5)));
      let stars=night*point*smoothstep(0.91,1.0,rand)*smoothstep(0.0,0.21,ray.y);
      return colour+glow*light+vec3f(stars);
    }`,`
    vec3 waterSky(vec2 uv, vec3 zenith, vec3 horizon, vec3 sunDir, float strength,
                vec3 glow,float night) {
      float lat=(uv.y-0.5)*3.141593;
      float a=uv.x*6.283185;
      vec3 ray=vec3(-cos(a)*cos(lat),sin(lat),sin(a)*cos(lat));
      float d=length(ray-sunDir);
      float haze=exp(-max(0.0,ray.y)*mix(3.4,10.0,night));
      vec3 colour=mix(zenith,horizon,haze);
      float wisps=0.5+0.25*sin(ray.z*27.0+sin(ray.x*19.0)+ray.y*89.0)+0.25*sin(ray.y*65.0+ray.x*14.0);
      float light=0.06*wisps*(1.0-0.96*night)+strength*(mix(0.6,0.12,night)*exp(-d*6.5)+1.0-smoothstep(0.034,0.037,d));
      vec2 grid=uv*vec2(480.0,240.0);
      float rand=fract(sin(dot(floor(grid),vec2(12.983,78.233)))*43758.54);
      float point=1.0-smoothstep(0.017,0.11,length(fract(grid)-vec2(0.5)));
      float stars=night*point*smoothstep(0.91,1.0,rand)*smoothstep(0.0,0.21,ray.y);
      return colour+glow*light+vec3(stars);
    }`)(T.uv(),T.uniform(new T.Color(sky[0])),T.uniform(new T.Color(sky[1])),
      T.uniform(sun),T.uniform(gain),T.uniform(new T.Color(mood==='natural'?'#ffefd1':light)),T.uniform(moon?1:0));
  const dome=new T.Mesh(new T.SphereGeometry(160,64,32),backdrop);
  dome.userData.studioSky='water';
  group.add(dome);
  const phase=random()*6.283;
  const nearest={};
  const wave=(x,z)=>Math.sin(2*x+1.2*z+phase)*0.33+Math.cos(x*1.2-z*1.7)*0.22+
    0.13*Math.sin(x*5.5+z*4)+0.06*Math.cos(z*9+x*7);
  function height(x,z) {
    if(course){
      const {bankDistance}=course(x,z,nearest);
      return Math.min(1.9,0.25-0.59*bankDistance+0.17*wave(x,z));
    }
    const edge=Math.abs(x+0.4*Math.sin(z*0.87)+0.19*wave(x,z));
    if(sea){
      if(!beach) return -4.8+0.18*Math.cos(x*0.65+z*0.32)+0.07*wave(x,z);
      const near=(z+0.64*x-3.12)*0.39;
      const island=tropical?0.54-0.28*Math.hypot(x+3.9,1.4*(z+2.6)):-5;
      const shoal=tropical?-1.4+0.45*Math.sin(1.92*x+0.8*z)+0.11*wave(x,z):-2.7;
      return Math.max(near,island,shoal)+0.085*wave(x,z);
    }
    const banks=edge-(channel?1.2:3.42)+0.38*wave(x,z);
    const far=-z-7.3+1.62*wave(x/2,z/2);
    const near=0.92*z-x*0.42-3.44+0.38*wave(x,z);
    const d=Math.max(banks,channel?-3:far,near);
    return Math.min(1.8, d*(channel?0.45:0.54)+0.095*wave(x,z));
  }
  const shore=new T.PlaneGeometry(26,24,220,214).rotateX(-Math.PI/2);
  const pos=shore.attributes.position, colors=[];
  const sand=new T.Color(beach?'#fff1cc':marsh?'#957444':'#bea77d');
  const green=new T.Color(beach?'#b8b864':glacier?'#779797':marsh?'#748143':'#71965f');
  for(let i=0;i<pos.count;i++){
    let x=pos.getX(i),z=pos.getZ(i);
    if(sea){
      // Continue the seabed well past the play area. Keep the inner
      // sampling grid dense enough for coastlines and shallow contours.
      x+=Math.sign(x)*Math.max(0,Math.abs(x)-11)**3*7;
      z+=Math.sign(z)*Math.max(0,Math.abs(z)-10)**3*7;
      pos.setX(i,x);
      pos.setZ(i,z);
    }
    const y=height(x,z);
    pos.setY(i,y);
    const c=sand.clone().lerp(green,T.MathUtils.smoothstep(y,0.035,beach?0.78:0.38));
    const wet=T.MathUtils.smoothstep(Math.abs(y),0.015,0.17);
    c.multiplyScalar((0.54+0.46*wet)*(0.85+0.26*wave(x,z)+random()*0.15));
    if(sea && !beach) c.multiplyScalar(1+0.14*Math.sin(x*14+z*6+2*Math.cos(z*1.8)));
    colors.push(...c.toArray());
  }
  shore.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  shore.computeVertexNormals();
  const bed=new MeshLambertNodeMaterial({vertexColors:true});
  const clock=T.uniform(0);
  // Dappled sunlight follows the world-space bed, including underwater views.
  // Use an emissive contribution on the existing opaque draw so depth and
  // contact foam continue to see the real floor.
  if(sea && !storm && !moon){
    bed.emissiveNode=(T.dualShader??(code=>T.wgslFn(code)))(`
      fn studioCaustics(pos: vec3f, t: f32, strength: f32) -> vec3f {
        let p=pos.xz*3.6+vec2f(pos.y*0.32+sin(t*0.6),t*0.53);
        let drift=sin(p.yx*1.22+t*0.78)+0.5*cos(p.xy*1.69-t*1.24);
        let q=p+drift*0.63;
        let folds=cos(q.x)+cos(dot(q,vec2f(-0.5,0.866)))+cos(dot(q,vec2f(-0.5,-0.866)));
        let lines=1.0-smoothstep(0.0,0.17+fwidth(folds),abs(folds+0.61));
        let under=smoothstep(0.03,0.63,-pos.y);
        let visibility=1.0-smoothstep(0.08,0.36,max(fwidth(p.x),fwidth(p.y)));
        return vec3f(0.27,0.66,0.68)*under*lines*visibility*strength;
      }`,`
      vec3 studioCaustics(vec3 pos, float t, float strength) {
        vec2 p=pos.xz*3.6+vec2(pos.y*0.32+sin(t*0.6),t*0.53);
        vec2 drift=sin(p.yx*1.22+t*0.78)+0.5*cos(p.xy*1.69-t*1.24);
        vec2 q=p+drift*0.63;
        float folds=cos(q.x)+cos(dot(q,vec2(-0.5,0.866)))+cos(dot(q,vec2(-0.5,-0.866)));
        float lines=1.0-smoothstep(0.0,0.17+fwidth(folds),abs(folds+0.61));
        float under=smoothstep(0.03,0.63,-pos.y);
        float visibility=1.0-smoothstep(0.08,0.36,max(fwidth(p.x),fwidth(p.y)));
        return vec3(0.27,0.66,0.68)*under*lines*visibility*strength;
      }`)(positionWorld,clock,T.uniform(gain*0.55));
  }
  group.add(new T.Mesh(shore,bed));

  // Two receding ridges with angular silhouettes and a broken snowline.
  if(!sea || beach) for(let layer=0;layer<2;layer++){
    const shape=new T.PlaneGeometry(65,9,172,14).rotateX(-Math.PI/2);
    const vertices=shape.attributes.position, shades=[];
    const shadow=new T.Color(layer?'#647c88':'#a5b2b5');
    for(let i=0;i<vertices.count;i++){
      const x=vertices.getX(i),z=vertices.getZ(i);
      const ridge=0.59+0.41*Math.abs(Math.sin(0.28*x+layer+phase));
      const h=(1-Math.abs(z/4.5))*(ridge+0.18*wave(x*0.7,z*0.4)+random()*0.045);
      const y=beach? h*(1.6+0.08*Math.abs(x))-0.36-Math.max(0,6-Math.abs(x))*0.57 :
        h*(layer?2.45:5.1)*(snow?1:0.51);
      const strait=3.9+2.65*layer+0.94*Math.sin(z+phase);
      const flank=Math.abs(x)+0.68*wave(x,z);
      const drop=1-T.MathUtils.smoothstep(flank,strait-1,strait+0.55);
      vertices.setY(i,beach?Math.max(-7,y-0.15-6*(Math.abs(z)/4.5)**3-5*drop):y-0.15);
      const dust=snow?T.MathUtils.smoothstep(h+wave(x,z)*0.1,0.74,0.83):0;
      shades.push(...shadow.clone().lerp(new T.Color('#fffbeb'),dust).toArray());
    }
    shape.setAttribute('color',new T.Float32BufferAttribute(shades,3));
    shape.computeVertexNormals();
    const ridge=new T.Mesh(shape,new T.MeshLambertMaterial({vertexColors:true,flatShading:true}));
    ridge.position.z=layer?-12:-19;
    group.add(ridge);
  }
  const pose=new T.Object3D();
  function populate(geometry,count,positions){
    const mesh=new T.InstancedMesh(geometry,new T.MeshLambertMaterial({flatShading:true}),count);
    let placed=0;
    for(let i=0;i<count*12 && placed<count;i++){
      const item=positions(i);
      if(!item) continue;
      const [x,y,z,w,h,d,c]=item;
      pose.position.set(x,y,z);
      pose.scale.set(w,h,d);
      pose.rotation.y=random()*6.28;
      pose.updateMatrix();
      mesh.setMatrixAt(placed,pose.matrix);
      mesh.setColorAt(placed++,new T.Color(c).multiplyScalar(0.68+random()*0.6));
    }
    mesh.count=placed;
    if(placed) group.add(mesh);
    else {geometry.dispose();mesh.material.dispose();mesh.dispose();}
  }
  if(!sea){
    populate(new T.ConeGeometry(1,1,7),380,()=>{
      const x=random()*19-9.5, z=random()*14-11, y=height(x,z);
      if(y<0.18||z>2.1||(glacier&&random()<0.75)) return;
      const h=(0.26+random()**2*1.56)*(glacier?0.55:1);
      return [x,y+h*0.46-0.11,z,h*0.22,h,h*0.22,marsh?'#435a31':'#194a45'];
    });
  }
  if(!sea||beach) populate(new T.IcosahedronGeometry(1,0),150,()=>{
    const x=random()*12-6, z=random()*10-6.8, y=height(x,z);
    if(y>0.08||y<-(channel?0.65:0.45)) return;
    const s=0.04+random()**3*(channel?0.49:beach?0.13:0.31);
    return [x,y,z,1.2*s,s,s*0.88,beach?'#a57254':'#626471'];
  });
  // Grouped leaf pads and emergent reeds break the outline
  // of sheltered pond margins. Fewer draw calls than individual sprites.
  if(pond){
    const clusters=Array.from({length:18},(_,i)=>[(i%2?1:-1)*(1.5+random()*1.8),1.8-random()*8]);
    populate(new T.CylinderGeometry(1,1,1,12,1,false,0,5.9),160,i=>{
      const [cx,cz]=clusters[i%clusters.length];
      const x=cx+random()-0.5,z=cz+random()-0.5;
      if(height(x,z)>-0.04) return;
      const r=0.042+0.095*random();
      return [x,0.014+random()*0.012,z,r,0.009,r*0.88,marsh?'#a3ae42':'#64a258'];
    });
    populate(new T.ConeGeometry(1,1,5),460,()=>{
      const x=random()*8-4,z=random()*10-7,y=height(x,z);
      if(y<-0.17||y>0.14) return;
      const h=0.25+random()**2*(marsh?1.05:0.55);
      return [x,y+0.38*h,z,0.018,h,0.027,marsh?'#afb044':'#96b559'];
    });
  }
  if(tropical){
    // Bowed trunks and drooping, split fronds. One indexed canopy per clump.
    const leaf=[],shades=[],faces=[];
    for(const [x,z,h,lean] of [[-3.6,-2.3,1.78,0.66],[-4.4,-2.1,1.48,-0.28],
      [-3,-3,1.25,0.42],[5.9,-0.2,1.9,-0.52],[4.85,0.7,1.38,-0.52]]){
      const y=height(x,z)-0.08;
      const points=[0,0.33,0.66,1].map(t=>new T.Vector3(x+lean*t*t,y+t*h,z-0.16*t));
      const trunk=new T.TubeGeometry(new T.CatmullRomCurve3(points),9,0.035*h,7);
      group.add(new T.Mesh(trunk,new T.MeshLambertMaterial({color:'#98734d',flatShading:true})));
      const tip=points[3];
      for(let j=0;j<13;j++){
        const a=j*2.4+random()*0.45,dx=Math.cos(a),dz=Math.sin(a);
        const len=(0.38+0.27*random())*h, bend=random()*0.65;
        const c=new T.Color(j%2?'#489956':'#7ab653').multiplyScalar(0.58+random()*0.7);
        for(let k=0;k<=12;k++){
          const t=k/12;
          const w=Math.sin(t*Math.PI)**0.72*(k%3===0?0.052:0.138)*len;
          const mid=tip.y+len*(0.85*t-(0.68+bend)*t*t);
          const ix=leaf.length/3;
          for(const side of [-1,0,1]){
            leaf.push(tip.x+dx*len*t-dz*w*side,mid-Math.abs(side)*w*0.6,tip.z+dz*len*t+dx*w*side);
            shades.push(...c.toArray());
          }
          if(k) for(let i=ix;i<ix+2;i++) faces.push(i-3,i-2,i,i-2,i+1,i);
        }
      }
    }
    const leaves=new T.BufferGeometry();
    leaves.setAttribute('position',new T.Float32BufferAttribute(leaf,3));
    leaves.setAttribute('color',new T.Float32BufferAttribute(shades,3));
    leaves.setIndex(faces);
    leaves.computeVertexNormals();
    group.add(new T.Mesh(leaves,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})));
  }
  // A scale reference with a moving highlight for reflection inspection.
  const marker=new T.Group();
  const ring=new T.Mesh(new T.TorusGeometry(0.13,0.048,8,20),new T.MeshLambertMaterial({color:'#fff1cd'}));
  ring.rotation.x=Math.PI/2;
  const body=new T.Mesh(new T.CylinderGeometry(0.076,0.15,0.32,14),new T.MeshLambertMaterial({color:'#ee542c'}));
  body.position.y=0.075;
  ring.position.y=0.04;
  const lamp=new T.Mesh(new T.SphereGeometry(0.047,12,8),new T.MeshBasicMaterial({color:'#fff3b0'}));
  lamp.position.y=0.26;
  marker.add(body,ring,lamp);
  marker.position.set(channel?-0.4:0.82,0,-0.52);
  group.add(marker);
  return {group,sun,marker,dome,height,lighting,mood,update:tick=>{clock.value=tick/60;}};
}

export function prepareWater(surface){
  const api=surface.userData;
  if(!api.fit) throw Error('waterscape requires a water surface ID');
  if(api.setCourse) api.setCourse([[0,-12,3.6],[-1,-8,3.8],[0.5,-4,3.5],
    [-0.4,-1,3.7],[0.45,2,4],[-0.55,6,3.8],[0,12,4]]);
  else{
    api.fit({width:30,length:30});
    // Keep central cells small for crests and buoyancy. Spread the outer
    // rows towards the horizon so the sky never meets the end of the patch.
    const geometry=surface.children[0].geometry;
    const p=geometry.attributes.position;
    const stretch=u=>u*(1+5*Math.pow(Math.max(0,(Math.abs(u)-0.68)/0.32),3));
    for(let i=0;i<p.count;i++){
      p.setX(i,4*stretch(p.getX(i)/4));
      p.setZ(i,3*stretch(p.getZ(i)/3));
    }
    p.needsUpdate=true;
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  }
}

export function waterscape(T,random,id,surface,options={}){
  for(const key of Object.keys(options)){
    if(key==='mood'&&typeof options[key]==='string') continue;
    if(!['buoy','lights','sky'].includes(key)||typeof options[key]!=='boolean')
      throw Error('waterscape options are buoy, lights and sky (boolean)');
  }
  prepareWater(surface);
  const water=surface.userData;
  const {group,sun,marker,dome,height,lighting,update}=makeWaterStudy(T,random,id,water.sampleCourse,options.mood,options.lights);
  water.configure(lighting);
  marker.visible=options.buoy??false;
  dome.visible=options.sky??true;
  group.add(surface);
  const data=group.userData;
  data.surface=surface;
  data.groundAt=height;
  data.sun=sun;
  data.frame=camera=>{
    camera.position.set(0,4.1*Math.sin(0.26),4.1*Math.cos(0.26));
    camera.lookAt(0,0,-0.5);
  };
  data.update=(tick,walker)=>{
    update(tick);
    if(walker)water.footsteps(walker,tick);
    water.update(tick);
    if(marker.visible) water.float(marker,tick);
  };
  data.update(0);
  return group;
}
