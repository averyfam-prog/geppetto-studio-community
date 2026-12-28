export default function bell(T, random, p) {
  const group=new T.Group();
  const lip=1.24+random()*0.16, bulge=0.74+random()*0.09;
  const profile=[[0.10,1.46],[0.43,1.40],[0.66,1.23],[0.74,1.01],[bulge,0.66],
    [0.87,0.03],[1.02,-0.51],[1.16,-0.78],[lip,-0.91],[lip,-1.02],
    [lip-0.14,-1.02],[1.01,-0.77],[0.78,-0.12],[0.60,0.75],[0.10,1.24]];
  const pos=[],idx=[], n=48;
  for(let j=0;j<profile.length;j++){
    const [r,y]=profile[j];
    for(let i=0;i<n;i++) {
      const angle=i*2*Math.PI/n;
      pos.push(r*Math.cos(angle),y,r*Math.sin(angle));
      if(j){
        const a=(j-1)*n+i,b=(j-1)*n+(i+1)%n;
        idx.push(a,b,a+n,b,b+n,a+n);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const metal=new T.MeshStandardMaterial({color:p.metal,roughness:0.41,metalness:0.27,side:T.DoubleSide});
  const trim=new T.MeshStandardMaterial({color:p.trim,roughness:0.25,metalness:0.25});
  group.add(new T.Mesh(geo,metal));
  for (const [r,y,size] of [[lip,-0.92,0.041],[1.13,-0.72,0.023],[0.75,1.02,0.04],[0.83,0.36,0.018]]) {
    const band=new T.Mesh(new T.TorusGeometry(r,size,6,48),trim);
    band.rotation.x=Math.PI/2;
    band.position.y=y;
    group.add(band);
  }
  const handle=new T.Mesh(new T.TorusGeometry(0.23,0.069,10,32),metal);
  handle.position.y=1.58;
  const stem=new T.Mesh(new T.CylinderGeometry(0.045,0.045,1.9,12),metal);
  stem.position.y=-0.12;
  const ball=new T.Mesh(new T.SphereGeometry(0.2,16,10),trim);
  ball.position.y=-1.21;
  group.add(handle,stem,ball);
  const overtones=[1,2.01,2.71,4.06,5.43].map((v,i)=>v+(i?random()*0.018:0));
  group.userData.play=(ctx,point=[0,0,-2])=>{
    if(!ctx?.createPanner || !Array.isArray(point) || point.length!==3 || !point.every(Number.isFinite))
      throw Error('Supply an AudioContext and three finite position values');
    const pan=ctx.createPanner();
    pan.panningModel='equalpower';
    pan.positionX.value=point[0];pan.positionY.value=point[1];pan.positionZ.value=point[2];
    pan.connect(ctx.destination);
    const now=ctx.currentTime;
    let remaining=overtones.length;
    overtones.forEach((ratio,i)=>{
      const osc=ctx.createOscillator(), gain=ctx.createGain();
      const end=now+p.decay/(1+i*0.31);
      osc.frequency.value=p.pitch*ratio;
      const peak=0.16*(i ? (0.2+0.8*p.flourish)/(1+i):1);
      gain.gain.setValueAtTime(0,now);
      gain.gain.linearRampToValueAtTime(peak,now+0.005);
      gain.gain.exponentialRampToValueAtTime(0.00001,end);
      osc.connect(gain);gain.connect(pan);
      osc.onended=()=>{osc.disconnect();gain.disconnect();if(--remaining===0) pan.disconnect();};
      osc.start(now);osc.stop(end+0.01);
    });
  };
  return group;
}
