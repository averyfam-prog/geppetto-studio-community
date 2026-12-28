import {BufferGeometry,BoxGeometry,CatmullRomCurve3,Color,MeshStandardMaterial,Float32BufferAttribute,TubeGeometry,Vector3} from 'three/webgpu';
import {contour} from './contour.js';
import {dressRig} from './appearance.js';

// Rigid details are baked into one vertex-coloured mesh per moving joint.
export function outfit({literal=0,stick=false,joints,part,paint,width:w,shoulders,waist,hips,length,reach,extras,d,accent,color}){
  const {head,spine}=joints;
  const leather='#552f20',edge='#985934',gold='#e3ac55',dark='#261c1c';
  const hair=d.hair||'#603521',boot=d.boots||leather;
  const tint=(hex,n)=>'#'+new Color(hex).multiplyScalar(n).getHexString();
  const own=[],cube=new BoxGeometry(2,2,2);
  own.push(cube);
  const pieces=new Map();
  function add(parent,hex,...args){
    const mesh=part(parent,paint(hex),...args);
    if(!pieces.has(parent))pieces.set(parent,[]);
    pieces.get(parent).push(mesh);
    return mesh;
  }
  function shape(parent,hex,rows,x=0,z=0){
    return add(parent,hex,x,0,z,1,1,1,contour(rows,own,20));
  }
  function sweep(parent,hex,path,r,flat=1,tip=1){
    const curve=new CatmullRomCurve3(path.map(p=>new Vector3(...p)));
    const n=path.length*3,g=new TubeGeometry(curve,n,r,7,false);
    own.push(g);
    const attr=g.attributes.position,p=new Vector3();
    for(let i=0;i<=n;i++){
      const centre=curve.getPointAt(i/n);
      const scale=1-(1-tip)*(i/n)**2;
      for(let j=0;j<=7;j++){
        const k=i*8+j;
        p.fromBufferAttribute(attr,k).sub(centre).multiplyScalar(scale);
        p.z*=flat;p.add(centre);
        attr.setXYZ(k,p.x,p.y,p.z);
      }
    }
    g.computeVertexNormals();
    return add(parent,hex,0,0,0,1,1,1,g);
  }
  const sides=[-1,1];
  // Facial planes are part of the skin. Recessed eyes and curved brows
  // follow those planes, with a warmer lower lid and a small catchlight.
  for(const s of sides){
    add(head,'#c98868',s*.119,-.018,.001,.021,.039,.016).rotation.z=-s*.18;
    add(head,'#96563f',s*.127,-.016,-.008,.009,.023,.009);
    if(literal<.25)add(head,gold,s*.124,-.052,-.004,.008,.011,.008);
    const x=s*.048;
    add(head,'#fff3d9',x,.002,-.133,.029,.012,.012).rotation.y=-s*.36;
    add(head,d.eyes||'#29605c',x,.002,-.144,.011,.012,.004);
    add(head,'#161920',x,.003,-.147,.005,.008,.002);
    add(head,'#fffbed',x+.003,.007,-.15,.0026,.0026,.002);
    sweep(head,dark,[[s*.022,.001,-.145],[x,.014,-.143],[s*.077,.008,-.12],[s*.085,.013,-.111]],.0036,1,.1);
    sweep(head,tint(hair,.65),[[s*.019,.025,-.162],[s*.047,.032,-.155],[s*.068,.034,-.14],[s*.092,.024,-.113]],.007,1,.12);
    add(head,'#864337',s*.014,-.047,-.17,.006,.0025,.004);
  }
  const lip=d.smile?-.067:-.077;
  sweep(head,'#9b493d',[[-.042,lip,-.143],[-.014,-.075,-.162],[0,-.077,-.164],[.014,-.075,-.162],[.042,lip,-.143]],.005,1,.35);
  sweep(head,'#cf775d',[[-.03,-.081,-.155],[0,-.086,-.163],[.03,-.081,-.155]],.005,1,.25);
  if(d.mask)for(const s of sides)add(head,d.mask,s*.058,0,-.118,.064,.032,.011).rotation.y=-s*.4;
  if(!d.helmet&&!d.bald&&(d.hair||literal<.7)){
    shape(head,hair,[[.079,.129,.147],[.082,.14,.163],[.131,.118,.134],[.167,.077,.088],[.18,0,0]],0,.008);
    const n=d.hairLength||1;
    shape(head,hair,[[-.08,.092,.056],[-.03,.122,.086],[.065,.133,.105],[.12,.09,.075]],0,.067);
    for(let i=-6;i<=6;i++){
      const a=i*.297,x=Math.sin(a),z=Math.cos(a);
      const end=-.096-(n-1)*.163+.025*Math.sin(i*4);
      sweep(head,tint(hair,1+.27*Math.sin(i*7)),[[.047,.146,.025],[x*.105,.118,z*.123],
        [x*.113,.011,z*.136],[x*.107,end*.71,z*.14+.03],[x*.105+.029,end,z*.145+.06]],.032,1,.04);
    }
    if(!d.hat)for(let i=0;i<7;i++){
      const k=i/6;
      sweep(head,tint(hair,1.15+k*.46),[[.074,.123,.047],[.044,.168,-.045],
        [-.021+.088*k,.147-.054*k,-.135],[-.105+.04*k,.08-.035*k,-.123-.032*k],
        [-.12+.037*k,.037-.043*k,-.073-.066*k]],.025,.78,.025);
    }
    for(const s of sides)sweep(head,hair,[[s*.092,.123,-.061],[s*.124,.059,-.064],[s*.116,-.01,-.047],[s*.113,-.061,-.033]],.021,1,.08);
  }
  // High collar, crossover leather harness, brass clasp and field belt.
  if(d.scarf||literal<.6){
    const collar=d.scarf||tint(color,.47);
    shape(spine,collar,[[.304,.14*w,.089],[.316,.136*w,.087],[.333,.087,.074],[.342,.075,.069],[.341,.045,.048]]);
    shape(spine,d.scarf||accent,[[.328,.094,.079],[.334,.088,.077]]);
    if(d.scarf)sweep(spine,d.scarf,[[.054,.315,-.053],[.079,.242,-.088],[.044,.148,-.106]],.029,.32,.7);
  }
  const belt=d.belt||leather;
  const bw=.134*w*Math.max(hips,waist);
  if(d.belt||literal<.65){
    shape(spine,belt,[[.024,bw,.08],[.032,bw+.003,.083],[.067,bw,.078],[.071,bw-.005,.075]]);
    add(spine,gold,0,.046,-.083,.031,.019,.006,cube);
    add(spine,dark,0,.046,-.089,.022,.011,.003,cube);
    add(spine,gold,0,.046,-.093,.008,.008,.003,cube).rotation.z=.785;
  }
  const sw=w*shoulders;
  if(literal<.45&&!d.star&&!d.dress&&!d.vest){
    for(const side of sides){
      const path=[[.114*sw,.306,0],[.106*sw,.302,side*.064],[.077*sw,.266,side*.095],[.028,.202,side*.103],[-.047*w,.113,side*.075],[-.082*w,.059,side*.064]];
      sweep(spine,leather,path,.021,.34);
      sweep(spine,edge,path.map(([x,y,z])=>[x+.012,y,z+side*.005]),.003,.7);
    }
    add(spine,gold,.046,.223,-.109,.024,.019,.005,cube).rotation.z=.72;
    add(spine,leather,.046,.223,-.115,.016,.012,.003,cube).rotation.z=.72;
  }
  if(literal<.35){
    add(spine,leather,bw,.025,.005,.034,.048,.047,cube);
    add(spine,edge,bw,.046,.004,.038,.017,.05,cube);
    add(spine,gold,bw,.04,-.049,.007,.007,.004);
  }
  for(const s of sides){
    const key=s<0?'left':'right',get=name=>joints[key+name];
    const arm=get('Shoulder'),elbow=get('Elbow'),hand=get('Hand'),knee=get('Knee');
    const x=s*.027/reach;
    const cuff=(parent,c,y,r,h)=>shape(parent,c,[[y-h,r/reach,r/reach],[y+h,r/reach,r/reach]],x);
    if(literal<.3&&!d.dress&&!d.cape&&!d.helmet){
      const pad=s>0?leather:tint(color,.6);
      shape(arm,pad,[[-.066,.046/reach,.055/reach],[-.04,.055/reach,.061/reach],
        [-.008,.055/reach,.062/reach],[.021,.041/reach,.047/reach],[.037,0,0]],x);
      cuff(arm,s>0?edge:accent,-.058,.055,.004);
      if(s>0)for(const y of [-.04,-.011])add(arm,gold,x+.017,y,-.045,.005,.005,.005);
    }
    if(literal<.5){
      cuff(arm,tint(color,.5),-.11,.038,.014);
      cuff(arm,accent,-.117,.039,.003);
      shape(elbow,leather,[[-.119,.027/reach,.029/reach],[-.081,.034/reach,.041/reach],[-.026,.039/reach,.044/reach]],x);
      for(const y of [-.107,-.05])cuff(elbow,edge,y,y<-.1? .033:.044,.006);
    }
    if(!stick)add(hand,'#ca835e',x-s*.016,-.002,-.024,.011,.024,.015).rotation.z=s*.25;
    if(!stick)for(let i=0;i<4;i++)add(hand,'#ce8b65',x,-.032,(i-1.5)*.011,.012,.022-.002*Math.abs(i-1),.006);
    if(d.boots||literal<.55){
      const b=length*.29;
      shape(knee,boot,[[-length*.49,.035,.042],[-length*.398,.038,.043],[-b,.048,.054],[-b+.026,.047,.052]]);
      shape(knee,edge,[[-b+.012,.05,.057],[-b+.032,.051,.059]]);
      shape(knee,dark,[[-length*.446,.039,.048],[-length*.424,.039,.048]]);
    }
  }
  // Keep optional props on their original joints. Refit torso-mounted
  // garments to the taller chest and narrower waist.
  const {vest,...props}=d;
  for(const key of ['hair','hairLength','eyes','mask','smile','scarf','belt','boots'])delete props[key];
  if(vest){
    shape(spine,vest,[[.065,.141*w,.077],[.116,.133*w,.076],[.204,.167*sw,.101],
      [.268,.2*sw,.103],[.302,.157*sw,.079],[.321,.089,.065]]);
    for(const s of sides)sweep(spine,leather,[[s*.058,.313,-.054],[s*.037,.261,-.1],
      [0,.179,-.104],[0,.07,-.076]],.006);
  }
  const start=spine.children.length;
  dressRig({details:props,sculpted:true,joints,part,paint,width:w,back:1,quad:false,robot:false,neck:0,length,extras});
  for(const o of spine.children.slice(start)){
    o.position.y*=1.26;
    o.position.z*=.78;
    o.scale.y*=1.23;
    o.scale.z*=.78;
    if(d.wings&&!d.cape&&o.position.z>0){o.scale.multiplyScalar(.72);o.position.x*=.76;o.position.y*=.8;}
  }
  const material=new MeshStandardMaterial({vertexColors:true,roughness:.74});
  extras.push(material);
  for(const [parent,list] of pieces){
    const parts=list.map(mesh=>{
      mesh.updateMatrix();
      const g=mesh.geometry.clone().applyMatrix4(mesh.matrix);
      g.deleteAttribute('uv');
      const colors=new Float32Array(g.attributes.position.count*3);
      for(let i=0;i<colors.length;i+=3)mesh.material.color.toArray(colors,i);
      g.setAttribute('color',new Float32BufferAttribute(colors,3));
      mesh.removeFromParent();
      return g;
    });
    const geometry=new BufferGeometry(),indices=[];
    for(const name of ['position','normal','color']){
      const array=[];
      for(const g of parts)array.push(...g.attributes[name].array);
      geometry.setAttribute(name,new Float32BufferAttribute(array,3));
    }
    let offset=0;
    for(const g of parts){
      for(const i of g.index.array)indices.push(offset+i);
      offset+=g.attributes.position.count;
    }
    geometry.setIndex(indices);
    extras.push(geometry);
    const mesh=part(parent,0,0,0,0,1,1,1,geometry);
    mesh.material=material;
    mesh.name='Adventure details';
    for(const g of parts)g.dispose();
  }
  for(const g of own)g.dispose();
}
