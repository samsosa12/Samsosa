// Rebuild the supplied Pattaya Bay meshes and local-space animation hierarchy.
async function assetBay84(){
 const response=await fetch('./bay84.dat')
 if(response.ok===false)throw Error('Pattaya asset not available')
 const data=atob(await response.text()),zip=new Uint8Array(data.length)
 for(let j=0;j<data.length;j++)zip[j]=data.charCodeAt(j)
 const stream=new Blob([zip]).stream().pipeThrough(new DecompressionStream('gzip'))
 const buf=await new Response(stream).arrayBuffer(),bytes=new Uint8Array(buf)
 let offset=bytes.indexOf(10)+1
 if(!offset)throw Error('Missing bay manifest')
 const {parts,profiles,solids,rails,tracks,palms}=JSON.parse(new TextDecoder().decode(bytes.subarray(0,offset-1)))
 function read(n,m,Source,Dest,scale=1){
  const size=n*m*Source.BYTES_PER_ELEMENT
  const src=new Source(buf.slice(offset,offset+=size)),arr=new Dest(n*m)
  for(let axis=0;axis<m;axis++){
   let sum=0
   for(let j=0;j<n;j++)arr[j*m+axis]=(sum+=src[axis*n+j])*scale
  }
  return arr
 }
 const root=new T.Group(),fish=[],monkeys=[]
 const materials=[new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),new T.MeshBasicMaterial({vertexColors:true}),new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.22,side:T.DoubleSide,depthWrite:false})]
 const identity=new T.Matrix4()
 const nodes=parts.map(([name,n,k,material,pos,rot,size],j)=>{
  const geo=new T.BufferGeometry(),Index=n>65535?Uint32Array:Uint16Array
  geo.setAttribute('position',new T.BufferAttribute(read(n,3,Int32Array,Float32Array,.001),3))
  geo.setAttribute('color',new T.BufferAttribute(read(n,3,Uint8Array,Uint8Array),3,true))
  geo.setIndex(new T.BufferAttribute(read(k,1,Index,Index),1))
  geo.computeBoundingSphere()
  const m=j<88?new T.InstancedMesh(geo,materials[material],1):new T.Mesh(geo,materials[material])
  if(j<88)m.setMatrixAt(0,identity)
  m.name=name;m.position.fromArray(pos)
  if(rot)m.quaternion.fromArray(rot)
  if(size)m.scale.fromArray(size)
  if(/^Fish_\d+$/.test(name))fish.push(m)
  if(/^Macaque_\d+$/.test(name))monkeys.push(m)
  if(name==='Tide'||name==='Wavelets'||j>=88)m.userData.moving78=true
  if(name==='Tide')m.renderOrder=2
  root.add(m)
  return m
 })
 parts.forEach((part,i)=>{for(const j of part[7]||[])nodes[i].add(nodes[j])})
 const curves=tracks.map(([id,key,n])=>{
  const w=key==='rotation'?4:3
  const v=read(n,w,Int32Array,Float32Array,key==='translation'?.001:.0001)
  const track=key==='rotation'?nodes[id].quaternion:key==='translation'?nodes[id].position:nodes[id].scale
  return {track,v,w,n}
 })
 if(offset!==buf.byteLength)throw Error('Incomplete bay asset')
 const q0=new T.Quaternion(),q1=new T.Quaternion()
 function frame(t){
  const u=((t%24)+24)%24/24
  for(const {track,v,w,n} of curves){
   const f=u*(n-1),a=Math.min(n-2,Math.floor(f)),r=f-a,i=a*w,k=i+w
   if(w===4){
    q0.fromArray(v,i).normalize();q1.fromArray(v,k).normalize()
    track.slerpQuaternions(q0,q1,r)
   }else track.set(v[i]+(v[k]-v[i])*r,v[i+1]+(v[k+1]-v[i+1])*r,v[i+2]+(v[k+2]-v[i+2])*r)
  }
 }
 // Retain the supplied ramp profiles, including both curved quarter pipes.
 const edges=[]
 for(const {points,width} of profiles)for(let j=1;j<points.length;j++){
  const [x,y,z]=points[j-1],[X,Y]=points[j]
  edges.push([Math.min(x,X),Math.max(x,X),z,width*.5,x,y,(Y-y)/(X-x)])
 }
 const ledges=[[-22,-10,30,.36,.51],[10,22,30,.36,.51],[-32,-24,-23,.49,.51],[53.9,80.1,45,8.1,.43]]
 const sea=-.64,bounds=[-99,99,-91,91]
 const water=(x,z)=>z>=54.08&&z<=bounds[3]&&Math.abs(x)<=99
 function surface(x,z){
  for(const [a,b,c,w,h] of ledges)if(x>=a&&x<=b&&Math.abs(z-c)<=w)return h
  if(z>52)return Math.max(-2.64,(52-z)*.62)
  for(const [a,b,c,w,u,h,k] of edges)if(x>=a&&x<=b&&Math.abs(z-c)<=w)return h+(x-u)*k
  return .03
 }
 // Cull collision checks using a fixed 8 m cell grid.
 const boxes=new Map()
 function solid(x,z,w,d,y){
  const left=x-w*.5-.2,right=x+w*.5+.2,front=z-d*.5-.2,back=z+d*.5+.2
  for(let i=Math.floor(left/8);i<=Math.floor(right/8);i++)for(let j=Math.floor(front/8);j<=Math.floor(back/8);j++){
   const key=i+64*j
   if(!boxes.has(key))boxes.set(key,[])
   boxes.get(key).push([left,right,front,back,y])
  }
 }
 for(const data of solids)solid(...data)
 for(const [x,z] of palms)solid(x,z,.49,.49,6.5)
 for(const x of [58.5,63.5,70.5,75.5])for(const z of [43,48])solid(x,z,2.3,1.8,1.5)
 solid(-14,47,1.3,1.3,.84)
 solid(0,-91.7,200,.6,12.7)
 for(const x of [-99,99])solid(x,-42,.7,99,12.7)
 function highest(x,z){
  let h=surface(x,z)
  const cell=boxes.get(Math.floor(x/8)+64*Math.floor(z/8))
  if(cell)for(const [l,r,a,b,v] of cell)if(x>=l&&x<=r&&z>=a&&z<=b)h=Math.max(h,v)
  return h
 }
 function height(x,z,y){
  const h=highest(x,z)
  return y==null||y+.48>=h?h:Math.min(surface(x,z),h)
 }
 function blocked(x,z,y=0){
  if(x<bounds[0]||x>bounds[1]||z<bounds[2]||z>bounds[3])return true
  return highest(x,z)>y+.48
 }
 frame(0);root.updateMatrixWorld(true)
 return {root,sides88:solids,spawn:[-94,15,-Math.PI/2],bounds,height,blocked,rails,water,sea,frame,fish,monkeys}
}
