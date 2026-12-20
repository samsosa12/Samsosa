// Rio Vert. The renderer uses unlit linear vertex colors, like the source GLB.
async function assetRio84(){
 const file=await fetch('./rio84.dat')
 if(!file.ok)throw Error('Rio Vert unavailable')
 const packed=atob(await file.text()),bytes=new Uint8Array(packed.length)
 for(let i=0;i<bytes.length;i++)bytes[i]=packed.charCodeAt(i)
 const input=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
 const raw=await new Response(input).arrayBuffer()
 const nBytes=new DataView(raw).getUint32(0,true)
 const data=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,nBytes)))
 const root=new T.Group(),mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 let ptr=nBytes+4
 for(const [name,n,k] of data.parts){
  const g=new T.BufferGeometry(),pos=new Float32Array(n*3),deltas=new Int32Array(raw,ptr,n*3)
  for(let a=0;a<3;a++){
   let coord=0
   for(let i=0;i<n;i++)pos[3*i+a]=(coord+=deltas[n*a+i])*.001
  }
  // Millimetre road markings fight the underlying asphalt at grazing angles.
  if(['Asphalt','Avenida do Sol','Calcadao'].includes(name)){
   for(let i=1;i<pos.length;i+=3){
    const base=Math.min(24,Math.max(0,(-pos[i+1]-22)*.4)),mm=Math.round((pos[i]-base)*1000)
    if(mm>=0&&mm<40)pos[i]=base-.041+mm*.00225
   }
  }
  ptr+=12*n
  const color=new Uint16Array(raw,ptr,3*n).slice()
  ptr+=6*n
  const indices=n>65535?new Uint32Array(k):new Uint16Array(k)
  const view=new DataView(raw,ptr,k*4)
  let vertex=0
  for(let i=0;i<k;i++)indices[i]=(vertex+=view.getInt32(i*4,true))
  ptr=(ptr+4*k+3)&~3
  g.setAttribute('position',new T.BufferAttribute(pos,3))
  g.setAttribute('color',new T.BufferAttribute(color,3,true))
  g.setIndex(new T.BufferAttribute(indices,1))
  g.computeBoundingSphere()
  const m=new T.InstancedMesh(g,mat,1)
  m.setMatrixAt(0,new T.Matrix4());m.name=name;root.add(m)
 }
 if(ptr!==raw.byteLength)throw Error('Rio terrain truncated')
 // Sparse 8 m cells avoid scanning the entire skyline for every physics substep.
 const grid=new Map(),cell=(i,j)=>i*64+j
 function add(minX,maxX,minZ,maxZ,type,v){
  for(let i=Math.floor(minX/8);i<=Math.floor(maxX/8);i++){
   for(let j=Math.floor(minZ/8);j<=Math.floor(maxZ/8);j++){
    const key=cell(i,j)
    if(!grid.has(key))grid.set(key,{floors:[],walls:[],palms:[],tracks:[]})
    grid.get(key)[type].push(v)
   }
  }
 }
 const at=(x,z)=>grid.get(cell(Math.floor(x/8),Math.floor(z/8)))
 for(const [x,z,w,d,y] of data.solidXZWH){
  // Adjacent roofs have a 10 cm shadow seam.
  const a=w*.5+.17,b=d*.5+.17
  add(x-a,x+a,z-b,z+b,'floors',(X,Z)=>Math.abs(X-x)<=a&&Math.abs(Z-z)<=b?y:0)
 }
 for(const {points,width} of data.rideProfiles){
  for(let i=1;i<points.length;i++){
   const [x,y,z]=points[i-1],[X,Y,Z]=points[i]
   const dx=X-x,dz=Z-z,dy=Y-y,w=width*.5,q=dx*dx+dz*dz
   if(q<1e-9)continue
   const edge=w*Math.sqrt(q)
   add(Math.min(x,X)-w,Math.max(x,X)+w,Math.min(z,Z)-w,Math.max(z,Z)+w,'floors',(a,b)=>{
    const u=((a-x)*dx+(b-z)*dz)/q
    return u>=-1e-7&&u<=1.0000001&&Math.abs((a-x)*dz-(b-z)*dx)<=edge?y+dy*u:0
   })
  }
 }
 for(const {base,height:h} of data.wallRides){
  const [[x,y,z],[X,Y,Z]]=base,dx=X-x,dz=Z-z,q=dx*dx+dz*dz
  if(q<1e-9)continue
  add(Math.min(x,X)-.48,Math.max(x,X)+.48,Math.min(z,Z)-.48,Math.max(z,Z)+.48,'walls',(a,b,c)=>{
   const t=Math.max(0,Math.min(1,((a-x)*dx+(b-z)*dz)/q))
   return (a-x-t*dx)**2+(b-z-t*dz)**2<.19&&c<y+t*(Y-y)+h-.06
  })
 }
 for(const [x,z] of data.palms)add(x-.58,x+.58,z-.58,z+.58,'palms',[x,z])
 function height(x,z,y){
  let h=Math.min(24,Math.max(0,(-z-22)*.4))
  const tile=at(x,z)
  if(tile)for(const f of tile.floors)h=Math.max(h,f(x,z))
  return h
 }
 function blocked(x,z,y=height(x,z)){
  if(Math.abs(x)>99||Math.abs(z)>91)return true
  const h=height(x,z,y)
  // The curved lip grows by over half a metre in its final 5 cm.
  if(h-y>(Math.abs(x)>75&&h<=3.58&&y>1.35?1.72:.58))return true
  const tile=at(x,z)
  if(!tile)return false
  for(const test of tile.walls)if(test(x,z,y))return true
  if(nearRail(x,z,y,.36,false))return true
  if(y<7)for(const [a,b] of tile.palms)if((x-a)**2+(z-b)**2<.32)return true
  return false
 }
 // Coast -> outside ridge -> rooftop. Use the same centerline for steel and contact.
 const beams89=[],posts89=[]
 for(const sign of [-1,1]){
  const point=(x,y,z)=>new T.Vector3(sign*x,y,z)
  function route(name,anchors){
   const curve=new T.CatmullRomCurve3(anchors.map(p=>point(...p)))
   const pts=curve.getSpacedPoints(Math.ceil(curve.getLength()/1.8))
   pts[0]=curve.points[0];pts[pts.length-1]=curve.points.at(-1)
   const points=pts.map(p=>p.toArray())
   data.railPaths.push({id:name+sign,type:'coast',points})
   for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i],dir=b.clone().sub(a)
    beams89.push(new T.Matrix4().compose(a.clone().lerp(b,.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),dir.clone().normalize()),new T.Vector3(.155,.15,dir.length()+.045)))
    if(i%7===3){
     const h=height(b.x,b.z),rise=b.y-h
     if(rise>.4)posts89.push(new T.Matrix4().makeScale(.18,rise,.18).setPosition(b.x,h+rise/2,b.z))
    }
   }
  }
  route('BAIA',[[32,.85,49],[32,2.5,56],[37,5,64],[50,7,68]])
  route('PONTE',[[49.8,.94,47],[49.8,2.7,55],[48,5.3,63],[50,7,68]])
  route('VISTA',[[50,7,68],[62,8,73],[77,10,79],[90,12,75],[95,14,56],[94,16,27],[95,19,2],[95,22,-22],[95,26,-52],[95,30,-74],[91,32,-84],[81,33,-88],[59,33,-88],[38,32,-88],[27,31,-91],[24,30.92,-88]])
 }
 for(const [ms,color] of [[beams89,0x27bfbd],[posts89,0x28445c]]){
  const m=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color}),ms.length)
  ms.forEach((v,i)=>m.setMatrixAt(i,v));root.add(m)
 }
 const rails=[]
 const links88=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0x467c86}),4)
 ;[-82,-53,53,82].forEach((x,i)=>{
  data.railPaths.push({id:'rim'+i,type:'rim',points:[[x-4.52,30.89,-80.78],[x+4.52,30.89,-80.78]]})
  links88.setMatrixAt(i,new T.Matrix4().makeScale(9.04,.135,.135).setPosition(x,30.89,-80.78))
 })
 root.add(links88)
 for(const {points} of data.railPaths)for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz)
  if(l<.001)continue
  rails.push([a,b])
  add(Math.min(a[0],b[0])-1,Math.max(a[0],b[0])+1,Math.min(a[2],b[2])-1,Math.max(a[2],b[2])+1,'tracks',{a,b,l,u:dx/l,v:dz/l})
 }
 function nearRail(x,z,y,r,grind,prior=y,dx=0,dz=0){
  const tile=at(x,z)
  if(!tile)return null
  let best=null,score=Infinity
  for(const rail of tile.tracks){
   const {a,b,u,v,l}=rail
   const s=Math.max(0,Math.min(l,(x-a[0])*u+(z-a[2])*v)),X=a[0]+u*s,Z=a[2]+v*s
   const dist=(x-X)**2+(z-Z)**2
   if(dist>=r*r)continue
   const h=a[1]+(b[1]-a[1])*s/l
   if(!grind){
    if(h-y<.14||h-y>1.85)continue
   }else if(h-y<.19||h-prior>.89||h<height(X,Z)+.31)continue
   const value=dist+.4*Math.abs(h-y-.51)-.16*Math.abs(dx*u+dz*v)
   if(value<score){best={rail,s,X,Z,h};score=value}
  }
  return best
 }
 return {root,sides88:data.solidXZWH,spawn:[22.2,-78,Math.PI],bounds:[-99,99,-91,91],height,blocked,rails,nearRail,railPaths:data.railPaths,walls:data.wallRides,boosts:data.boosts}
}
function rioHook86(x,z,prior){
 if(!ride||jet84||slide||upV>0||noHook>0||path||!prior||!terrain84?.nearRail)return [x,z]
 const dx=x-px,dz=z-pz,dist=Math.hypot(dx,dz)
 const u=dist>.001?dx/dist:Math.sin(heading),v=dist>.001?dz/dist:Math.cos(heading)
 const samples=Math.max(1,Math.ceil(dist/.18))
 for(let i=1;i<=samples;i++){
 const X=px+dx*i/samples,Z=pz+dz*i/samples
 const m=terrain84.nearRail(X,Z,level84+jumpY,.72,true,level84+prior,u,v)
 if(!m)continue
 const {rail,s}=m
 const save=pz
 hook('rail',u*rail.u+v*rail.v<0?-1:1,0);pz=save
 slide.track78={...rail,s}
 return rail78(slide)
 }
 return [x,z]
}
function rioSeparate86(){
 if(!terrain84?.nearRail)return
 const y=level84+jumpY
 const m=terrain84.nearRail(px,pz,y,.355,false)
 if(!m)return
 const {rail,X,Z}=m
 const side=(px-X)*rail.v-(pz-Z)*rail.u>=0?1:-1
 for(const sign of [side,-side]){
 const x=X+sign*.38*rail.v,z=Z-sign*.38*rail.u
 if(terrain84.blocked(x,z,y))continue
 px=x;pz=z;level84=elevation84(x,z);jumpY=Math.max(0,y-level84);return
 }
}
// Carry unused distance through each junction, including short connectors.
function grindRio87(a,dt){
 let left=dt*a.speed,done=false
 a.sec+=dt
 for(let n=0;n<12&&left>1e-7;n++){
 const r=a.track78,room=a.dir>0?r.l-r.s:r.s
 const take=Math.min(room,left)
 a.meters+=take;left-=take
 if(take<room){r.s+=take*a.dir;break}
 r.s=a.dir>0?r.l:0
 if(!nextRail84(a)){done=true;break}
 }
 ;[px,pz]=rail78(a)
 level84=elevation84(px,pz)
 if(!inspection&&!(a.manual89>performance.now())){
  const diff=heading+Math.PI-yaw
  yaw+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-dt*4.5))
 }
 slideLabel.textContent='GRIND  '+a.meters.toFixed(1)+' m'
 if(done)unhook()
 return a.speed
}
