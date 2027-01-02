import {Group,Vector3,Quaternion} from 'three/webgpu';

export function sockets({rig,forward='-z',anchors={}}={}){
 const root=rig?.group??rig;
 if(!root?.isObject3D)throw Error('Supply a rig or Object3D');
 const axes={'-z':0,z:Math.PI,x:-Math.PI/2,'-x':Math.PI/2};
 if(!Object.hasOwn(axes,forward))throw Error('Unknown local forward');
 const map=new Map();
 const add=(name,node,offset=[0,0,0])=>{
   if(!node)return;
   if(!node.isObject3D||offset.length!==3||!offset.every(Number.isFinite))throw Error('Invalid anchor '+name);
   map.set(name,{node,offset});
 };
 const j=rig.joints??{};
 for(const [name,node] of Object.entries(j))add(name,node);
 add('base',root);
 add('equipment',j.spine??j.root,[0,.15,.15]);
 add('eyes',j.head,[0,.025,-.15]);add('muzzle',j.head,[0,-.06,-.24]);
 add('saddle',j.spine??j.root,[0,j.spine?.isObject3D?.24:.86,0]);
 add('tail',j.tail??j.tail0);
 for(const [side,i] of [['left',0],['right',1]]){
   if(!j[side+'Hand'])add(side+'Hand',j[i?'arm1':'arm-1'],[0,-.56,0]);
   if(!j[side+'Foot'])add(side+'Foot',j['leg'+i],[0,-.45,0]);
 }
 for(const [name,{node=root,offset}] of Object.entries(anchors))add(name,node,offset);
 const nodes=new Map();
 function socket(name){
   if(!map.has(name))throw Error('Unsupported socket '+name);
   if(!nodes.has(name)){
     const {node,offset}=map.get(name),a=new Group();
     a.name='socket-'+name;a.position.fromArray(offset);node.add(a);nodes.set(name,a);
   }
   return nodes.get(name);
 }
 function pose(name){
   const a=socket(name);
   return {position:a.getWorldPosition(new Vector3()),rotation:a.getWorldQuaternion(new Quaternion()),scale:a.getWorldScale(new Vector3())};
 }
 function attach(name,item,{preserve=false,offset=[0,0,0],rotation=[0,0,0,1]}={}){
   const a=socket(name);
   for(let p=a;p;p=p.parent)if(p===item)throw Error('Attachment cycle');
   if(preserve)a.attach(item);
   else{a.add(item);item.position.fromArray(offset);item.quaternion.fromArray(rotation).normalize();}
   return item;
 }
 function detach(item,parent){
   if(parent)parent.attach(item);
   else{item.updateWorldMatrix(true,false);item.removeFromParent();item.matrixWorld.decompose(item.position,item.quaternion,item.scale);}
   return item;
 }
 function face(point){
   const dest=new Vector3(point.x,point.y??0,point.z);
   if(root.parent)root.parent.worldToLocal(dest);
   dest.sub(root.position);
   if(Math.hypot(dest.x,dest.z)>1e-7)root.rotation.y=Math.atan2(-dest.x,-dest.z)-axes[forward];
   return root;
 }
 function spawn({x,z},target,height=()=>0){
   root.position.set(x,height(x,z),z);
   if(root.parent)root.parent.worldToLocal(root.position);
   return face(target);
 }
 return {names:[...map.keys()],socket,pose,attach,detach,face,spawn};
}