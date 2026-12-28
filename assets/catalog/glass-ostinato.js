export default function glassOstinato(T, random, p) {
  const group=new T.Group(), scale=p.minor?[0,3,5,7,10]:[0,2,4,7,9];
  const bars=new T.InstancedMesh(new T.BoxGeometry(1,1,0.28),new T.MeshLambertMaterial(),p.notes);
  const pose=new T.Object3D(), color=new T.Color(p.color);
  const score=[];
  let degree=Math.floor(random()*5);
  for(let i=0;i<p.notes;i++){
    degree=(degree+(random()<0.38?4:1))%5;
    const semitones=i===p.notes-1?0:scale[degree]+(i%4===2?12:0);
    const offset=i+(i%2)*p.swing;
    score.push({time:offset*30/p.bpm,hz:p.root*2**(semitones/12)});
    const height=0.26+semitones/10;
    pose.scale.set(3/p.notes,height,1);
    pose.position.set(6*(offset+0.3)/p.notes-3,height/2,0);
    pose.updateMatrix();
    bars.setMatrixAt(i,pose.matrix);
    bars.setColorAt(i,color.clone().multiplyScalar(i%4?0.55:1));
  }
  group.add(bars);
  group.userData.score=score;
  group.userData.play=(ctx,point=[0,0,-2])=>{
    if(!ctx?.createPanner || !Array.isArray(point) || point.length!==3 || !point.every(Number.isFinite))
      throw Error('Supply an AudioContext and three finite position values');
    const pan=ctx.createPanner(), now=ctx.currentTime;
    pan.panningModel='equalpower';
    pan.positionX.value=point[0];
    pan.positionY.value=point[1];
    pan.positionZ.value=point[2];
    pan.connect(ctx.destination);
    let remaining=score.length;
    const voices=score.map(({time,hz},i)=>{
      const osc=ctx.createOscillator(), gain=ctx.createGain();
      const start=now+time, end=start+p.decay;
      osc.type='triangle';
      osc.frequency.value=hz;
      gain.gain.setValueAtTime(0,start);
      gain.gain.linearRampToValueAtTime(p.volume*(i%4?0.72:1),start+0.008);
      gain.gain.exponentialRampToValueAtTime(0.00001,end);
      osc.connect(gain).connect(pan);
      osc.onended=()=>{osc.disconnect();gain.disconnect();if(--remaining===0) pan.disconnect();};
      osc.start(start);
      osc.stop(end);
      return osc;
    });
    return ()=>voices.forEach(osc=>osc.stop());
  };
  return group;
}
