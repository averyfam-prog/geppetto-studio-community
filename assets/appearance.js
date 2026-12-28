import {contour} from './contour.js';
import {CylinderGeometry,TorusGeometry,Shape,ExtrudeGeometry} from 'three/webgpu';

// All coordinates are local to the animated rig. Materials and primitives
// are shared within one character and released with the rig.
export function dressRig({details:d,animal=false,sculpted,joints,part,paint,width:w,back,quad,robot,neck,length,extras}){
  const {head,spine}=joints;
  const custom=g=>{extras.push(g);return g;};
  const dot=(parent,color,...args)=>part(parent,paint(color),...args);
  const band=(parent,c,y,r,h,z=0)=>dot(parent,c,0,y,z,r,h,r*.9);
  const sides=[-1,1];
  const dark='#262035',light='#fff4d7';
  if(d.scarf){
    const wrap=contour([[-.045,0,0],[-.04,.84,.78],[-.028,1,.96],[.006,.94,.97],
      [.027,.99,.91],[.043,.85,.8],[.045,0,0]],extras);
    dot(spine,d.scarf,0,quad?neck*.55:.257,quad?(animal?-.565:-.47)*back:0,quad? .177:.157*w,1,quad? .176:.129,wrap);
    dot(spine,d.scarf,.083,quad? .02:.153,quad?-.62*back:-.137,.045,.136,.024).rotation.z=.33;
    if(!quad)dot(spine,d.scarf,-.066,.15,.139,.053,.151,.025).rotation.z=-.4;
  }
  if(d.cape){
    const fabric=contour([[-.425,0,0],[-.42,.34,.025],[-.405,.35,.035],[-.19,.287,.044],
      [.03,.25,.039],[.21,.171,.028],[.25,.107,.025],[.252,0,0]],extras);
    const cape=dot(spine,d.cape,0,quad? .13:0,quad? .32:.278,w,1,1,fabric);
    cape.rotation.x=quad?1.23:-.56;
    cape.name='cape';
    for(const side of sides)dot(spine,d.cape,side*.106,.22,0,.077,.04,.141);
  }
  if(d.wings)for(const side of sides){
    const z=quad? .1:.14;
    dot(spine,d.wings,side*.345,.331,z,.167,.368,.048).rotation.z=-side*.87;
    dot(spine,d.wings,side*.292,.057,z,.117,.24,.043).rotation.z=side*1.03;
    dot(spine,light,side*.371,.35,z-.03,.049,.22,.023).rotation.z=-side*.87;
  }
  if(d.backpack){
    const z=quad?0:.182,y=quad? .28:.126;
    dot(spine,d.backpack,0,y,z,.174,.205,.12);
    dot(spine,'#ce9150',0,y-.04,z+.085,.126,.082,.047);
    for(const side of sides)dot(spine,d.backpack,side*.088,y,quad?-.02:-.073,.025,.158,.038);
  }
  if(!quad){
    if(d.dress){
      const skirt=custom(new CylinderGeometry(.093,.267,.348,32));
      dot(spine,d.dress,0,.079,0,w,1,1,skirt);
      dot(spine,d.dress,0,.14,0,.158*w,.166,.126);
    }
    if(d.vest){
      const vest=contour([[.011,.143,.1],[.061,.129,.094],[.155,.157,.114],[.21,.172,.108],[.244,.109,.076]],extras);
      dot(spine,d.vest,0,0,0,w,1,1,vest);
      dot(spine,light,0,.162,-.105,.045,.087,.012);
    }
    if(d.belt)dot(spine,d.belt,0,.033,0,.134*w,.04,.101,custom(new CylinderGeometry(1,1,1,24)));
    if(d.pole)dot(joints.rightHand,d.pole,0,-.118,0,.016,.385,.016);
    if(d.star){
      const shape=new Shape();
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5,r=i%2? .036:.082;
        shape[i?'lineTo':'moveTo'](r*Math.sin(a),r*Math.cos(a));
      }
      shape.closePath();
      dot(spine,d.star,0,.142,-.144,1,1,1,custom(new ExtrudeGeometry(shape,{depth:.014,bevelEnabled:false})));
    }
  }
  for(const [name,pivot] of Object.entries(joints)){
    if(d.boots&&name.endsWith('Foot'))dot(pivot,d.boots,0,.023,-.032,.071,.065,.109);
    if(d.boots&&name.endsWith('Knee'))dot(pivot,d.boots,0,-length*.35,0,.058,length*.19,.06);
  }
  const face=quad?-.177:robot?-.132:-.144;
  const dx=quad? .078:.052,eyeY=quad? .046:0;
  if(d.mask)dot(head,d.mask,0,eyeY,face+.006,.134,.043,.023);
  if(!animal&&(d.eyes||d.mask||d.smile||d.glasses))for(const side of sides){
    const z=face-(d.mask? .022:.007);
    dot(head,light,side*dx,eyeY,z,.027,.032,.011);
    dot(head,d.eyes||dark,side*dx,eyeY,z-.009,.016,.022,.008);
    dot(head,'#ffffff',side*dx+.005,eyeY+.009,z-.016,.005,.006,.003);
  }
  if(d.glasses){
    const rim=custom(new TorusGeometry(.045,.006,6,20));
    for(const side of sides)dot(head,d.glasses,side*dx,eyeY,face-.036,1,.9,1,rim);
    dot(head,d.glasses,0,eyeY+.004,face-.036,.025,.005,.005);
  }
  if(d.smile){
    const arc=custom(new TorusGeometry(.045,.006,6,18,Math.PI*.79));
    dot(head,dark,0,quad?-.074:-.041,quad?-.242:sculpted?-.169:face-.009,1,.56,1,arc).rotation.z=Math.PI*1.105;
  }
  if(d.beard)dot(head,d.beard,0,-.103,face+.054,.105,.109,.067);
  if(d.hair&&!quad){
    const n=d.hairLength||1;
    const cut=contour([[.046,.145,.147],[.072,.161,.154],[.123,.149,.139],
      [.16,.115,.117],[.18,.061,.056],[.182,0,0]],extras);
    dot(head,d.hair,0,0,.008,1,1,1,cut);
    dot(head,d.hair,0,n>1?-.04:.046,.116,.146,n>1? .095*n:.094,.06);
    for(let i=-2;i<=2;i++){
      dot(head,d.hair,.051*i,.11+.009*Math.abs(i),-.104+.012*i*i,.036,.068+.017*Math.cos(i*2),.049).rotation.z=.65+i*.19;
      if(n>1)dot(head,d.hair,.055*i,-.057*n,.114,.061,.092*n,.074);
    }
    for(const side of sides)dot(head,d.hair,side*.137,.075-.052*n,.014,.045,.084*n,.102);
  }
  if(d.hat){
    band(head,d.hat,.129,.28,.022);
    const crown=contour([[.127,.165,.163],[.153,.163,.158],[.208,.141,.126],
      [.231,.128,.116],[.236,.11,.097],[.224,.06,.07],[.222,0,0]],extras);
    dot(head,d.hat,0,0,0,1,1,1,crown);
    dot(head,'#694232',0,.156,0,.167,.032,.16,custom(new CylinderGeometry(.97,1,1,28)));
  }
  if(d.helmet){
    band(head,d.helmet,0,.23,.231);
    dot(head,'#233857',0,.003,-.128,.195,.173,.114);
    dot(head,'#8fecff',.077,.07,-.213,.065,.012,.011).rotation.z=.65;
    for(const side of sides)dot(head,d.helmet,side*.219,0,0,.041,.091,.082);
  }
  if(d.antenna)for(const side of sides){
    dot(head,d.antenna,side*.082,.187,0,.009,.102,.009).rotation.z=-side*.34;
    dot(head,d.antenna,side*.112,.278,0,.03,.03,.03);
  }
  if(d.antlers)for(const side of sides){
    dot(head,d.antlers,side*.171,.302,.06,.022,.224,.022).rotation.z=-side*.45;
    for(let i=0;i<3;i++)dot(head,d.antlers,side*(.176+i*.051),.282+i*.075,.055,.014,.091,.014).rotation.z=side*(i===1? .3:-.85);
  }
  if(quad){
    const mane=d.mane||d.hair;
    if(mane){
      for(let i=0;i<7;i++)dot(spine,mane,0,.14+i*(neck-.074)/6,(animal?-.35-i*.056:-.245-i*.028)*back,.076,.091,.088);
      for(const side of sides)dot(head,mane,.057*side,animal? .129:.147,-.099,.054,animal? .066:.104,.056).rotation.z=.45;
      if(d.hairLength>1)dot(head,mane,0,-.038,.175,.117,.109*d.hairLength,.081);
    }

    if(d.spots)for(const side of sides)for(let i=0;i<6;i++){
      const z=(i-2.5)*.142*back;
      dot(spine,d.spots,side*(.179-.012*Math.abs(i-2.5))*w,i%2? .11:-.022,z,.019,.053,.061);
    }
  }
}
