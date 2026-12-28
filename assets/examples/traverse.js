// Motion and streaming test only. Choose a preset with --spawn in route.py.
// A fixed route keeps frame-cost comparisons independent of player skill.
Studio.start(({scene,camera,seed})=>{
  const id=new URLSearchParams(location.search).get('spawn')||'swiss-alps';
  const world=Assets.world(id,seed);
  const w=world.userData;
  w.mount(scene,camera);
  const options=new URLSearchParams(location.search);
  let markers=0,layers=0;
  if(options.has('layer')){
    const T=Studio.THREE;
    const shape=new T.BoxGeometry(0.23,1,0.23),paint=new T.MeshBasicMaterial({color:0xffbd58});
    const rules={attempts:32,salt:583,spacing:w.tile*0.14,minHeight:0.1,maxSlope:0.78,trunkGap:0.5};
    w.onTiles(1,(i,k)=>{
      const group=new T.Group();
      for(const p of w.scatterTile(i,k,rules)){
        const m=new T.Mesh(shape,paint);
        m.position.set(p.x,p.y+0.5,p.z);
        m.userData.id=p.id;
        group.add(m);
      }
      scene.add(group);
      markers+=group.children.length;
      layers++;
      return ()=>{
        layers--;
        markers-=group.children.length;
        group.removeFromParent();
        group.children.forEach(mesh=>mesh.dispose());
      };
    });
  }
  const alpine=id==='swiss-alps',forest=id==='old-forest';
  const speed=alpine?58:forest?7:17;
  const ahead=alpine?128:forest?11:28;
  function move(tick){
    const s=options.has('layer')?w.tile*tick/120:speed*tick/60;
    const point=w.routeAt(s),look=w.routeAt(s+ahead);
    const y=point.y+w.start.y-w.routeAt(0).y;
    camera.position.set(point.x,y,point.z);
    camera.lookAt(look.x,look.y+(alpine?42:forest?1.35:1.9),look.z);
    w.update(tick,camera.position);
    if(tick%60===0) window.report.streaming={id,tick,s,layers,markers,...w.stats};
  }
  move(0);
  return (dt,keys,tick)=>move(tick);
});
