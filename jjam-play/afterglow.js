// The plaza has its own coordinates and network room. Only the mesh data is lazy.
places[14]='JJAM WORLD'
skies[14]=['#362357','#ffa078','#654263']
bandNames[14]=['Sosa','Jay','Nina','June','Reed','Ciel','Mono']
cuts[14]=[-23,'DUSK CUTS','JJAM WORLD','#a94772','#ffd39b']
const routes78=[[12,29],[-12,29],[35,9],[35,-19],[9,-29],[-35,16],[-35,-12]]
let plaza78,loading78=false
async function startMain79(intro){
 if(intro&&!(me.story?.at>=chapters.length)){
 me.themeStart83=true;enter(14,[14,0,20,0,.06,Math.PI]);journal();return
 }
 const v=me.lastSpot
 if(v&&onLand(v[0]))me.glowOrigin=v.slice(0,6)
 await enter(14,[14,0,20,0,.05,Math.PI])
 if(intro&&live)journal()
}
function tab78(){
 const b=$('after78'),inside=place===14
 b.hidden=!inside&&!onLand(place)&&!area84()
 b.title=tr('메인맵','Worlds')
 b.setAttribute('aria-label',b.title);b.classList.toggle('on',inside)
 b.querySelector('span')?.replaceChildren(b.title)
}
function toggle78(){
 if(loading78)return
 if(playing||recording||recorder||running||spray48)return toast(tr('먼저 연주나 작업을 종료해 줘','Finish your session first'))
 if(place===14){
 const v=me.glowOrigin||[0,0,5,0,0,Math.PI]
 me.mainPosition79=[place,px,pz,yaw,pitch,heading];enter(v[0],v)
 }else if(onLand(place))enter(14)
}
async function prepare78(spot){
 if(loading78)return
 loading78=true
 const origin=place
 toast('JJAM WORLD …')
 try{
 const [meta,text]=await Promise.all([fetch('./afterglow.json').then(r=>r.json()),fetch('./afterglow.dat').then(r=>r.text())])
 const bytes=Uint8Array.from(atob(text),c=>c.charCodeAt(0))
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
 plaza78=decode78(meta,await new Response(stream).arrayBuffer())
 }catch(e){console.error(e);if(!live)enter(0);toast(tr('맵 로딩 실패 · 다시 눌러 줘','Map unavailable · tap to retry'));return}
 finally{loading78=false}
 if(place===origin&&!playing&&!spray48&&!recording&&!switched)enter(14,spot)
}
function decode78(d,buf){
 let offset=0
 const take=n=>buf.slice(offset,offset+=n)
 d.geometry=d.parts.map(([name,n,k])=>{
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(Float32Array.from(new Int32Array(take(n*12)),x=>x*.001),3))
 g.setAttribute('color',new T.BufferAttribute(new Uint8Array(take(n*3)),3,true))
 g.setIndex(new T.BufferAttribute(new Uint16Array(take(k*2)),1))
 g.computeBoundingSphere()
 return [name,g]
 })
 roofs94(d)
 d.grid=new Uint8Array(buf,offset)
 if(d.grid.length!==2001*1841)throw Error('Incomplete terrain')
 d.mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 return d
}
function height78(x,z){return (plaza78?.grid[Math.round(z*10+920)*2001+Math.round(x*10+1000)]||0)*.02}
function build78(dome){
 const motion=[]
 for(const [name,g] of plaza78.geometry){
 const m=new T.InstancedMesh(g,plaza78.mat,1)
 m.setMatrixAt(0,new T.Matrix4());m.name=name;base.add(m)
 if(/^(Metro|Woofer)/.test(name)){motion.push(m);m.userData.moving78=true}
 }
 for(const [x,z,w,d,h] of plaza78.solidXZWH)obstacles.push(Object.assign([x,z,Math.max(w,d)/2,h,'solid'],{half:[w/2,d/2]}))
 obstacles.push([21,-15,6.55,19.38,'solid'])
 terrain80()
 const sky=document.createElement('canvas');sky.width=8;sky.height=512
 const ctx=sky.getContext('2d'),grad=ctx.createLinearGradient(0,0,0,512)
 for(const [stop,color] of [[0,'#281e4d'],[.22,'#744675'],[.40,'#cf647e'],[.58,'#ffb97b'],[1,'#ffb97b']])grad.addColorStop(stop,color)
 ctx.fillStyle=grad;ctx.fillRect(0,0,8,512)
 scene.background=new T.CanvasTexture(sky);scene.background.colorSpace=T.SRGBColorSpace
 dome.visible=false;scene.fog.density=.0046
 continent={parts:new Map([[14,{root:base,spots}]]),dome,motion}
 populate();gates84();streetDoors83();winter83(dome)
 if(wallsReady()){parkGuests97();rebuildDots();wallState.scan=null;wallState.district=-1;wallTick()}else restorePaint()
 if(typeof plazaR1==='function')plazaR1()
 resize3()
}
function frame78(t){
 if(typeof frameR1==='function')frameR1(t)
 winterFrame83(t);doorFrame83(t)
 continent.dome.position.set(px,0,pz)
 const a=plaza78.train,f=t*5.5%120,i=Math.floor(f)
 for(const m of continent.motion){
 if(m.name==='Metro_Train')m.position.x=a[i]+(a[i+1]-a[i])*(f-i)-a[0]
 else m.position.z=.115*Math.pow(1-(t*(activeBus?.bpm||tempo)/60%1),4)
 }
}
function venues78(){
 const desk=group(base,-15,1,-17.6)
 box(desk,0,.61,0,3.55,1.22,1.1,'#272039')
 box(desk,0,.96,.56,3.52,.05,.03,'!#ffd092')
 for(const k of [-3,3])box(desk,k,1,0,1,2.1,1,'#272039')
 decks3(desk,0)
 for(const k of [-3,0,3])obstacles.push(Object.assign([-15+k,-17.6,k?1:2,k?3.1:2.35,'solid'],{half:[k?.52:1.8,.56]}))
 roomSpot(-15,-16,'JAM DJ',openDJ).labelY=2.86
 // x,z are the threshold on the street, angle points out of the facade.
 for(const [name,x,z,r,service] of [
 ['SOSA LP SHOP',21,-7,0,'lp'],['JAM WEAR  /  KEYS',-23,-50,0,'shop'],
 ['PAW CLUB',23,-50,0,()=>pawPanel(true)],['DUSK CUTS',-23,50,Math.PI,()=>hairStudio(false)],
 ['PLOY ART',23,50,Math.PI,ploy73],['ANTI HOUSE CLUB',0,50,Math.PI,enterClub],
 ['REN CUSTOM',-55,16,Math.PI/2,customLab],['MALI SPRAY',55,16,-Math.PI/2,()=>canShop()]
 ]){
 front80(name,x,z,r,service==='lp')
 if(typeof service==='string')addSpot(x,z,name,service)
 else roomSpot(x,z,name,service)
 }
}
function contact78(x,z){
 if(area84()&&ride&&!slide&&!path&&noHook<=0&&!ski84&&jumpY>.3&&upV>0)return rideWall80(x,z)
 if(place===15)return rioHook86(x,z,jumpY)
 if(!ride||path||noHook>0||!jumpY)return [x,z]
 if(upV>0)return area84()?[x,z]:rideWall80(x,z)
 for(const [a,b] of (area84()?terrain84.rails:plaza78.grinds)){
 let u=b[0]-a[0],v=b[2]-a[2],l=Math.hypot(u,v)
 if(!l)continue
 u/=l;v/=l
 const s=(x-a[0])*u+(z-a[2])*v,h=a[1]+s/l*(b[1]-a[1])
 if(s<0||s>l||Math.abs((x-a[0])*v-(z-a[2])*u)>.69||Math.abs(ramp(px,pz)+jumpY+.34-h)>.59)continue
 const save=pz
 hook('rail',Math.sign((x-px)*u+(z-pz)*v)||1,0);pz=save
 slide.track78={u,v,l,s,a,b}
 return rail78(slide)
 }
 return area84()?[x,z]:rideWall80(x,z)
}
function rail78({track78:{a,b,s,u,v,l},dir}){
 const x=a[0]+s*u,z=a[2]+s*v
 heading=Math.atan2(dir*u,dir*v)
 jumpY=Math.max(.001,a[1]+s/l*(b[1]-a[1])-ramp(x,z)-.51)
 return [x,z]
}
function glide78(dt,u,v){
 if(slide.kind==='wall')return wallStep80(dt,u,v)
 const a=slide,r=a.track78
 if(place===15){
 // A continuous forward input is not a brake when the rail curves beneath the player.
 const back=stick[1]+(keysDown.s||keysDown.arrowdown?1:0)-(keysDown.w||keysDown.arrowup?1:0)
 if(path||back>.72&&a.lastBack87===false){unhook();return 0}
 a.lastBack87=back>.72
 }else if(path||(u*r.u+v*r.v)*a.dir<-.4){unhook();return 0}
 const slope=(r.a[1]-r.b[1])*a.dir/r.l
 a.speed=clamp((a.speed||Math.max(boardSpeed,9.65))+dt*(slope*(holdJump!==null?26:15)-((a.speed||9.65)-9.65)*.34),5,24)
 if(place===15)return grindRio87(a,dt)
 a.sec+=dt;a.meters+=dt*a.speed
 r.s=clamp(r.s+dt*a.speed*a.dir,0,r.l)
 ;[px,pz]=rail78(a)
 slideLabel.textContent='GRIND  '+a.meters.toFixed(1)+' m'
 if((r.s===0||r.s===r.l)&&!(area84()&&nextRail84(a)))unhook()
 if(area84())level84=elevation84(px,pz);return a.speed
}
function map78(){
 const c=$('map'),g=c.getContext('2d')
 c.width=800;c.height=736;c.style.cssText='width:100%;height:auto;max-height:52vh'
 const host=document.createElement('div');host.className='r1NavHost';host.innerHTML=r1MapCards(place);c.before(host)
 g.clearRect(0,0,800,736)
 g.save();g.translate(400,368);g.scale(4,4)
 g.fillStyle='#33294a';g.fillRect(-100,-92,200,184)
 g.fillStyle='#5a4a78'
 for(const [x,z,w,d] of plaza78.solidXZWH)g.fillRect(x-w/2,z-d/2,w,d)
 g.fillStyle='#ae725e';g.beginPath();g.arc(21,-15,6.63,0,7);g.fill()
 g.fillStyle='#2c6f7c';g.beginPath();g.arc(0,-1.6,2.7,0,7);g.fill()
 g.strokeStyle='#a998bd';g.lineWidth=.55
 for(const [a,b] of plaza78.grinds){g.beginPath();g.moveTo(a[0],a[2]);g.lineTo(b[0],b[2]);g.stroke()}
 if(typeof R1!=='undefined'&&R1.state.guide){g.strokeStyle='#6ff0e6';g.lineWidth=.7;g.setLineDash([1.1,1.2]);g.beginPath();R1_GUIDE_PATH.forEach(([x,z],k)=>k?g.lineTo(x,z):g.moveTo(x,z));g.stroke();g.setLineDash([])}
 const shown=spots.filter(s=>s.n!=='RIO'&&s.n!=='PATTAYA')
 function go(s){if(s.n==='JAM DJ')navigate(-15,-16,s.n);else if(isDoor(s))doorRoute(s);else navigate(s.x+1.5*Math.sin(s.a?.o.rotation.y||0),s.z+1.5*Math.cos(s.a?.o.rotation.y||0),s.n)}
 g.font='bold 3.1px sans-serif';g.textAlign='center'
 for(const s of [...shown,{x:px,z:pz,n:'◆',type:'me'}]){
 g.fillStyle=s.type==='me'?'#fff':isDoor(s)?'#ffc585':'#8ceadb'
 g.beginPath();g.arc(s.x,s.z,1.35,0,7);g.fill();g.fillText(s.n,s.x,s.z-2.4)
 if(s.type==='me')continue
 const b=document.createElement('button');b.textContent=s.n;b.onclick=()=>go(s);$('pins').append(b)
 }
 g.restore()
 c.onclick=e=>{const r=c.getBoundingClientRect(),x=(e.clientX-r.left)*200/r.width-100,z=(e.clientY-r.top)*184/r.height-92
 const s=shown.find(p=>Math.hypot(x-p.x,z-p.z)<7);if(s)go(s)}
}
function bank78(x,z){
 return (Math.abs(z-4)<7&&x<=-25&&x>=-30.4&&px<=-24.9&&Math.abs(pz-4)<7||
 Math.abs(z-8)<5&&x>=24&&x<=28.88&&px>=23.9&&Math.abs(pz-8)<5)&&height78(x,z)-height78(px,pz)<1.65
}

// Roof slabs and smaller setbacks are separate faces in the baked city mesh.
function roofs94(d){
 const tiles=new Map(),seen=new Set(),upper=[]
 function slab(x,z,w,l,h){
  const id=[x,z,w,l].map(v=>Math.round(v*100)).join('/')
  if(seen.has(id))return
  seen.add(id)
  const r={x,z,w:w/2,l:l/2,h}
  for(let i=Math.floor((x-r.w)/8);i<=Math.floor((x+r.w)/8);i++)
   for(let j=Math.floor((z-r.l)/8);j<=Math.floor((z+r.l)/8);j++){
    const k=i*64+j
    if(!tiles.has(k))tiles.set(k,[])
    tiles.get(k).push(r)
   }
 }
 const tops=[]
 for(const [name,g] of d.geometry){
  if(!/^(SW |SE |NW |NE |North |South |Stereo Arcade)/.test(name))continue
  const p=g.attributes.position.array,index=g.index.array
  for(let i=0;i<index.length;i+=3){
   const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3,h=p[a+1]
   if(h<8.8||p[b+1]!==h||p[c+1]!==h)continue
   const x0=Math.min(p[a],p[b],p[c]),x1=Math.max(p[a],p[b],p[c])
   const z0=Math.min(p[a+2],p[b+2],p[c+2]),z1=Math.max(p[a+2],p[b+2],p[c+2])
   const w=x1-x0,l=z1-z0,area=(p[b+2]-p[a+2])*(p[c]-p[a])-(p[b]-p[a])*(p[c+2]-p[a+2])
   if(w<.75||l<.75||area<w*l*.999)continue
   tops.push([(x1+x0)/2,(z1+z0)/2,w,l,h])
  }
 }
 tops.sort((a,b)=>b[4]-a[4])
 for(const top of tops){
  const [x,z,w,l,h]=top
  const parent=d.solidXZWH.find(([X,Z,W,L])=>Math.abs(x-X)<=W/2&&Math.abs(z-Z)<=L/2)
  if(!parent)continue
  const count=seen.size
  slab(...top)
  if(count!==seen.size&&h>parent[4]+.6)upper.push(top)
 }
 for(const r of d.solidXZWH)if(r[4]>8)slab(...r)
 d.upper94=upper
 d.roof94=(x,z)=>{
  let h=(x-21)**2+(z+15)**2<6.56**2?19.39:0
  const list=tiles.get(Math.floor(x/8)*64+Math.floor(z/8))
  if(list)for(const r of list)if(Math.abs(x-r.x)<=r.w&&Math.abs(z-r.z)<=r.l)h=Math.max(h,r.h)
  return h
 }
}
