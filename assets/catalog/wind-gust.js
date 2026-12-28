export default function windGust(T, random, p) {
  const group=new T.Group(), phase=random()*6.283;
  const envelope=u=>Math.sin(Math.PI*u)**2*(0.6+0.4*Math.sin(phase+u*6.283*p.gusts));
  const geo=new T.PlaneGeometry(6,2,256,1), pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const u=pos.getX(i)/6+0.5;
    pos.setY(i,pos.getY(i)*envelope(u)*(0.77+random()*0.23));
  }
  group.add(new T.Mesh(geo,new T.MeshBasicMaterial({color:p.color,side:T.DoubleSide})));
  const noise=Float32Array.from({length:44100*p.seconds},()=>2*random()-1);
  group.userData.play=(ctx,point=[0,0,-2])=>{
    if(!ctx?.createPanner || !Array.isArray(point) || point.length!==3 || !point.every(Number.isFinite))
      throw Error('Supply an AudioContext and three finite position values');
    const pan=ctx.createPanner(), now=ctx.currentTime;
    pan.panningModel='equalpower';
    pan.positionX.value=point[0];
    pan.positionY.value=point[1];
    pan.positionZ.value=point[2];
    pan.connect(ctx.destination);
    const source=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), gain=ctx.createGain();
    source.buffer=ctx.createBuffer(1,noise.length,44100);
    source.buffer.copyToChannel(noise,0);
    filter.type='bandpass';
    filter.Q.value=p.resonance;
    for(let i=0;i<=256;i++){
      const u=i/256, t=now+u*p.seconds, a=envelope(u);
      filter.frequency.linearRampToValueAtTime(p.cutoff*(0.4+0.9*a),t);
      gain.gain.linearRampToValueAtTime(p.volume*a,t);
    }
    source.connect(filter).connect(gain).connect(pan);
    source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();pan.disconnect();};
    source.start(now);
    return ()=>source.stop();
  };
  return group;
}
