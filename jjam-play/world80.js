// A single printed facade per shop, aligned to the actual shell, independent of the walk-up pin.
function front80(name,x,z,r,roundShop){
 const color={'SOSA LP SHOP':'#ffb16a','PAW CLUB':'#ff98bf','PLOY ART':'#ffe6cb','ANTI HOUSE CLUB':'#92ffe2','REN CUSTOM':'#f39776','MALI SPRAY':'#aff445','DUSK CUTS':'#bfaaff'}[name]||'#82dcff'
 const w=roundShop?10:Math.abs(x)>50?18.96:x===0?20.96:17.96
 const c=document.createElement('canvas');c.width=1536;c.height=512
 const ctx=c.getContext('2d');ctx.scale(1536/w,512/5.85)
 ctx.fillStyle='#231c32';ctx.fillRect(0,0,w,5.85)
 ctx.translate(w/2,0)
 for(const side of [-1,1]){
 ctx.save();ctx.scale(side,1)
 ctx.fillStyle='#42314c';ctx.fillRect(1.41,2.12,w/2-1.6,3.44)
 for(let k=1.54;k<w/2-.5;k+=1.62){
 const width=Math.min(1.57,w/2-k-.3)
 ctx.fillStyle='#1c1a32';ctx.fillRect(k,2.22,width,3.22)
 ctx.fillStyle=color;ctx.globalAlpha=.45;ctx.fillRect(k,2.24,width,.08)
 ctx.globalAlpha=.14;ctx.beginPath();ctx.moveTo(k,2.48);ctx.lineTo(k+width,2.48);ctx.lineTo(k,5);ctx.fill();ctx.globalAlpha=1
 }
 ctx.fillStyle='#110f20';ctx.fillRect(0,2,1.38,3.85)
 ctx.fillStyle=color;ctx.fillRect(1.29,2,.06,3.85);ctx.fillRect(.09,3.85,.055,.64)
 ctx.fillStyle='#352b43';ctx.fillRect(.025,2.2,1.16,1.55)
 ctx.restore()
 }
 ctx.fillStyle=color;ctx.fillRect(-w/2,.1,w,.042);ctx.fillRect(-w/2,1.94,w,.055)
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 110px sans-serif';ctx.scale(.01,.01);ctx.fillText(name,0,108,(w-1)*100)
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
 const geo=roundShop?new T.CylinderGeometry(6.62,6.62,5.85,40,1,true,-w/13.24,w/6.62):new T.PlaneGeometry(w,5.85)
 const m=new T.Mesh(geo,new T.MeshBasicMaterial({map:tex}))
 m.userData.temp=true;m.name='Store / '+name
 if(roundShop){
 const drum=mesh(base,tube,21,3,-15,6.34,6,6.34,'#30223e')
 drum.geometry=new T.CylinderGeometry(1,1,1,64);drum.material=drum.material.clone();drum.userData.temp=true
 m.position.set(21,2.925,-15)
 }else{
 const d=2.44
 m.position.set(x-d*Math.sin(r),2.925,z-d*Math.cos(r));m.rotation.y=r
 }
 base.add(m)
}
let wallPush80=[0,0],faces80=[]
function terrain80(){
 faces80=[]
 for(let j=0;j<20;j++){
 const t=j*Math.PI/10,m=new T.Mesh(cube,mat(dark))
 m.position.set(21+6.26*Math.sin(t),4,-15+6.26*Math.cos(t))
 m.scale.set(2.1,8,.55);m.rotation.y=t;m.updateMatrixWorld();indexWall(base,m)
 const nx=Math.sin(t),nz=Math.cos(t)
 faces80.push({nx,nz,u:nz,v:-nx,l:2.34,h:8,a:[21+7.1*nx-1.17*nz,0,-15+7.1*nz+1.17*nx]})
 }
 // The concourse and end-stop murals were baked separately from the buildings.
 const muralWalls=[]
 for(const [name,g] of plaza78.geometry){
  if(!/^SPRAY_/.test(name)||+name.slice(6)<63)continue
  if(!g.boundingBox)g.computeBoundingBox()
  const b=g.boundingBox,c=b.getCenter(new v3()),size=b.getSize(new v3())
  if(name==='SPRAY_73'||name==='SPRAY_75')continue
  if(name==='SPRAY_72'||name==='SPRAY_74'){c.z=27;size.z=1}
  const w=Math.max(.2,size.x),d=Math.max(.2,size.z)
  muralWalls.push([c.x,c.z,w,d,b.max.y])
  obstacles.push(Object.assign([c.x,c.z,Math.max(w,d)/2,b.max.y,'solid'],{half:[w/2,d/2]}))
 }
 for(const [x,z,w,d,h] of [...plaza78.solidXZWH,...muralWalls]){
 const wall=new T.Mesh(cube,mat(dark));wall.scale.set(w,h,d);wall.position.set(x,h/2,z);wall.updateMatrixWorld();indexWall(base,wall)
 if(h<1.22)continue
 for(const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1]]){
 const length=nx?d:w
 if(length<1.55)continue
 const u=nz,v=-nx
 faces80.push({h,nx,nz,u,v,l:length,a:[x+nx*(w/2+.61)-u*length/2,0,z+nz*(d/2+.61)-v*length/2]})
 }
 }
 for(const [x,z,w,d,h] of plaza78.upper94||[]){
  const wall=new T.Mesh(cube,mat(dark));wall.scale.set(w,h,d);wall.position.set(x,h/2,z);wall.updateMatrixWorld();indexWall(base,wall)
 }
 for(const [a,b] of plaza78.grinds){
 const half=[Math.abs(a[0]-b[0])/2+.06,Math.abs(a[2]-b[2])/2+.06]
 obstacles.push(Object.assign([(a[0]+b[0])/2,(a[2]+b[2])/2,Math.max(...half),Math.max(a[1],b[1]),'solid'],{half,bar80:[a,b]}))
 }
}
function fence80(o,x,z){
 const [a,b]=o.bar80,k=a[0]===b[0]?2:0
 return a[1]+(b[1]-a[1])*clamp(((k?z:x)-a[k])/(b[k]-a[k]),0,1)
}
function rideWall80(x,z){
 const dx=x-px,dz=z-pz,speed=Math.hypot(dx,dz)
 if(speed<.001||jumpY<.31||boardSpeed<2)return [x,z]
 const y=ramp(px,pz)+jumpY
 for(const f of surfaces88()){
 if(y<f.a[1]-.1||y>f.a[1]+f.h-.06)continue
 const {nx,nz,u,v,l,a}=f,along=dx*u+dz*v,s=(x-a[0])*u+(z-a[2])*v
 const gap=(x-a[0])*nx+(z-a[2])*nz
 if(gap<-.68||gap>.85||s<.08||s>l-.08||Math.abs(along)<speed*.11||dx*nx+dz*nz>speed*.08)continue
 const X=a[0]+u*s,Z=a[2]+v*s
 if(area84()?terrain84.blocked(X,Z,y):obstacles.some(o=>!o.bar80&&o[3]>=y&&clearance(o,X,Z)<0))continue
 const oldZ=pz,dir=Math.sign(along)
 hook('wall',dir,dir);pz=oldZ;wallPush80=[nx,nz]
 slide.track78={...f,s,start:jumpY,worldY:y};heading=Math.atan2(dir*u,dir*v)
 return [X,Z]
 }
 return [x,z]
}
function wallStep80(dt,u,v){
 const {track78:f,dir}=slide
 const s=f.s+dt*9.4*dir,x=f.a[0]+f.u*s,z=f.a[2]+f.v*s
 if(path||s<.18||s>f.l-.18||slide.sec>1.75||u*f.nx+v*f.nz>.6||(area84()?terrain84.blocked(x,z,f.worldY):obstacles.some(o=>!o.bar80&&o[3]>=f.worldY&&clearance(o,x,z)<0))){
 unhook();return 0
 }
 slide.sec+=dt;slide.meters+=dt*9.4;f.s=s;px=x;pz=z
 if(area84())level84=elevation84(x,z)
 jumpY=Math.max(.63,(f.worldY-ramp(x,z))+.76*Math.sin(1.79*slide.sec)-slide.sec*.22)
 heading=Math.atan2(dir*f.u,dir*f.v)
 slideLabel.textContent='WALL RIDE  '+slide.meters.toFixed(1)+' m'
 return 9.4
}

// Keep Berlin and the plaza on separate audio, chat and multiplayer channels.
function house80(){return place===11&&me.indoor78===11}
let drivers80=[],halo80=[],bars80=[],wash80,energy80=0
function interior80(){
 drivers80=[];halo80=[];bars80=[];nightCast=[];energy80=0
 scene.fog.color.set('#170e28');scene.fog.density=.022
 scene.children.forEach(l=>{if(l.isLight)l.intensity=.68})
 const mint='!#78ffe0',sun='!#ff9c55',rose='!#ff6578',ink='#1b152e',teal='#185759'
 function solid(x,z,w,d,h){obstacles.push(Object.assign([x,z,Math.max(w,d)/2,h,'solid'],{half:[w/2,d/2]}))}
 box(base,0,-.15,-2,38,.3,30,ink);box(base,0,10,-2,38,.24,30,ink)
 box(base,0,4.95,-16.25,38,10,.42,'#25132b')
 box(base,0,4.95,11.3,38,10,.44,ink)
 for(const d of [-1,1]){
 box(base,d*18.8,5,-2,.4,10,30,ink)
 for(let j=0;j<10;j++){
 const z=-15+j*2.74
 box(base,d*18.5,5,z,.25,10,.21,j%3?teal:sun)
 box(base,d*13.4,9.3,z,10,.13,.08,j%3?mint:sun)
 }
 for(let j=0;j<3;j++){
 const x=d*(8.1+j*.23)
 box(base,x,.014,-2,.045,.02,22,j===1?mint:rose)
 }
 }
 // Circular parquet floor and suspended concentric light rig.
 for(let j=0;j<5;j++){
 const radius=7.7-j*.26
 const rim=new T.Mesh(new T.TorusGeometry(radius,.035,5,80),mat(j%2?sun:mint))
 rim.rotation.x=Math.PI/2;rim.position.set(0,.033,-1);rim.userData.temp=true;rim.material=rim.material.clone();base.add(rim)
 }
 for(let j=0;j<4;j++){
 const ring=new T.Mesh(new T.TorusGeometry(3.1+j*1.04,.069,7,72),mat([sun,rose,mint,sun][j]).clone())
 ring.position.set(0,6.65+j*.65,-1);ring.userData.temp=true;scene.add(ring);halo80.push(ring)
 }
 // Half-sun and graphic equalizer behind the console.
 const disk=cyl(base,0,3.24,-15.6,4.32,.22,4.32,sun);disk.rotation.x=Math.PI/2
 for(let i=0;i<12;i++)box(base,0,.4+i*.32,-15.44,9,.25-i*.016,.11,ink)
 for(let i=-15;i<=15;i++){
 let bar=box(scene,i*.91,1,-15.14,.52,2,.11,Math.abs(i)<5?rose:mint)
 bars80.push(bar)
 }
 sign(0,8.31,-15,'ANTI HOUSE CLUB',12.3,1.32)
 box(base,0,.69,-10.75,6,1.38,1.6,ink);solid(0,-10.75,6,1.6,1.5)
 for(let j=0;j<17;j++)box(base,(j-8)*.32,.64,-9.91,.19,.89,.08,j%3?teal:mint)
 for(let d of [-1,1]){
 cyl(base,d*1.33,1.42,-10.75,.56,.08,.56,'#080812');cyl(base,d*1.33,1.47,-10.75,.16,.03,.16,sun)
 for(let j=0;j<5;j++)box(base,d*(.12+.12*j),1.42,-10.75,.055,.06,.48,j%2?rose:mint)
 const x=d*5.42
 box(base,x,2.58,-11,3.48,5.16,2.1,'#120e20');solid(x,-11,3.48,2.1,5.2)
 for(const side of [-1,1])box(base,x+side*1.66,2.58,-9.91,.045,5.1,.08,sun)
 for(let j=0;j<2;j++){
 const y=1.36+j*2.45
 for(const [r,z,c] of [[1.19,-9.88,teal],[1.1,-9.77,mint],[1.02,-9.65,'#111021']])cyl(base,x,y,z,r,.11,r,c).rotation.x=Math.PI/2
 const cone=group(scene,x,y,-9.53)
 cyl(cone,0,0,0,.91,.18,.91,'#433358').rotation.x=Math.PI/2
 ball(cone,0,0,.08,.44,.44,.18,'#201831')
 cyl(cone,0,0,.27,.15,.04,.15,j?rose:sun).rotation.x=Math.PI/2;drivers80.push(cone)
 }
 }
 // Vinyl lounge on the right, illuminated bottle wall and bar on the left.
 box(base,-13.7,.64,-1,1.55,1.28,12,teal);solid(-13.7,-1,1.55,12,1.3)
 box(base,-12.89,1.19,-1,.095,.09,12,sun);sign(-14,3.45,-6.4,'CITRUS  /  BAR',6,1)
 for(let j=0;j<3;j++){
 box(base,-17.8,1.2+j*1.18,-1,1.3,.14,13,mint)
 for(let i=0;i<19;i++){
 const y=1.55+j*1.18,z=-7+i*.67,c=[rose,teal,sun,'#b66862'][((i+2)*7+j)%4]
 cyl(base,-17.6,y,z,.123,.55,.123,c);cyl(base,-17.6,y+.36,z,.06,.19,.06,c)
 }
 const z=-7+j*6
 box(base,15.5,.42,z,2.2,.84,4.85,'#af4965');box(base,16.46,1,z,.46,1.23,4.85,'#6c3059')
 solid(15.5,z,2.2,4.85,1.52)
 cyl(base,12.5,.48,z,1.01,.96,1.01,'#3f2546');cyl(base,12.5,.99,z,1.05,.05,1.05,sun);solid(12.5,z,2.12,2.12,1.04)
 }
 sign(0,3.15,10.8,'EXIT   /   JJAM WORLD',5,.84,false)
 wash80=new T.PointLight(0xff9b5a,72,22);scene.add(wash80)
 clubLamp=new T.PointLight(0x5affde,63,21);scene.add(clubLamp)
 for(let i=0;i<26;i++){
 const a=body(i===0?{...profileAt(5),hair:3,phones:5,shirt:43,eyes:2}:profileAt((i*5)%17),false)
 nightCast.push(a)
 const j=i-2,angle=j*2.39996,r=Math.sqrt(j+1)*1.45
 if(i===0)a.o.position.set(0,.14,-12.03)
 else if(i===1)a.o.position.set(-15,0,-1)
 else{a.o.position.set(Math.cos(angle)*r,0,-1+Math.sin(angle)*r);a.o.rotation.y=Math.PI+Math.sin(j)*.85}
 }
}
function houseFrame80(t,phase){
 let energy=0
 if(booth?.meter&&!clubMuted&&!listening){
 booth.meter.getByteFrequencyData(booth.bins)
 const hz=booth.ctx.sampleRate/booth.meter.fftSize
 for(let i=1;i*hz<=140;i++)if(i*hz>=34)energy=Math.max(energy,booth.bins[i]/255)
 }
 energy80+=(Math.max(0,energy-.22)*1.28-energy80)*Math.min(1,delta*(energy>energy80?50:12))
 for(const driver of drivers80)driver.position.z=-9.53+energy80**2*.27
 halo80.forEach((m,i)=>{m.rotation.set(1.57+.15*Math.cos(t*.7+i),.17*Math.sin(t*.5+i),0);m.position.y=6.65+i*.65+.19*Math.sin(i+phase*.25)})
 bars80.forEach((m,i)=>{m.scale.y=.5+(1.5+energy80*2.5)*(.5+.5*Math.sin(i*1.2+phase*.5));m.position.y=m.scale.y/2})
 if(wash80){wash80.position.set(Math.sin(.64*t)*7,4.8,Math.cos(t*.6)*6-2);wash80.intensity=62+26*energy80}
 if(clubLamp&&wash80)clubLamp.position.set(-wash80.position.x,3.8,-5-wash80.position.z)
}
const houseNames80=['Tangerine','Velvet Steps','Daybreak FM','Wax & Honey','Low Tide','Peach Glass','Second Sun','Sidewalk Soul','Heat Index','Citrus Dub','In Bloom','Silk Route']
function houseTape80(n){
 const id=wrap(n,12),bpm=[120,122,124,126,124,122,124,126,128,126,124,122][id],l=blank(13)
 const keys=[0,1,8,3],roots=[-3,0,-5,2,-2,4,-1,-4],key=roots[wrap(n,8)]
 const prog=[[0,5,8,7],[0,3,5,10],[0,8,5,7],[0,10,8,5]][id%4]
 const bass=[[2,5,10,14],[2,6,9,11,14],[3,6,10,13],[2,6,10,14,15]][Math.floor(id/3)]
 l.street=true
 for(let b=0;b<8;b++){
 const degree=prog[b>>1],root=key+degree-(degree>6?12:0)
 const chord=degree===7?[0,4,7,10]:[3,8,10].includes(degree)?[0,4,7,11]:[0,3,7,10]
 const hit=(k,i,p,g,d)=>l.a.push([i,p,0,1,b*4+k/4,d,1,g])
 for(let k=0;k<16;k++){
 if(k%4===0)hit(k,115,0,.98,.84)
 if(k===4||k===12)hit(k,122,0,.44,.43)
 if(k%4===2)hit(k,21,0,.23,.34)
 if(k%4===3||b%2&&k%4===1)hit(k,124,0,.105,.14)
 if(bass.includes(k))hit(k,165+id%4,root+(k===15?7:0),.68,k===15?.21:.45)
 if(k===2||k===9+id%3||k===14&&b%2)for(const p of chord)hit(k,keys[wrap(n,4)],root+p,.185,k===2?.64:.36)
 if(b%2&&[1,6,11].includes(k))hit(k,133+id%8,root+12+chord[wrap(b+k+id,4)],.18,.42)
 if(b===7&&k>=13)hit(k,116,0,.13+(k-13)*.07,.22)
 }
 }
 l.a.sort((a,b)=>a[4]-b[4])
 return {...state(),title:houseNames80[id]+' · '+(1+wrap(Math.floor(n/12),99)),tempo:bpm,layers:[l],idx:0,sel:0,ni:0,barStart:0,barEnd:8,jamming:false,files:{}}
}
// Alternating two-beat steps. Solve knees against planted ankles.
function steps80(a,g,t){
 const beat=place===11&&nightSong?(Date.now()/1000%180)*nightSong.tempo/60:t*1.84
 const side=beat%4<2?1:-1, swing=(1-Math.cos(Math.PI*beat))*.5
 const cross=g==='toprock',lift=Math.sin(Math.PI*swing)
 const hip=.805-.075*lift-.07*swing,shift=-side*swing*.061
 a.torso.position.y=hip-.014;a.torso.position.x=shift
 a.torso.rotation.y=side*swing*(cross?.62:-.42)
 a.torso.rotation.z=-side*lift*.16
 a.legs.forEach(({leg,shin,foot},i)=>{
 const s=i?1:-1,active=s===side,k=active?swing:0
 const x=.129*s+shift,dx=s*(.15-(cross?.31:-.1)*k)-x
 const dy=hip-.096-(active?lift*(cross?.13:.14)+(cross?0:.25*k):0),dz=(cross?.29:.49)*k
 const knee=Math.acos(clamp((dx*dx+dy*dy+dz*dz-.365**2-.39**2)/(2*.365*.39),-1,1))
 leg.position.set(x,hip,0)
 leg.rotation.set(-Math.atan2(dz,Math.hypot(dx,dy))-Math.atan2(.39*Math.sin(knee),.365+.39*Math.cos(knee)),0,Math.atan2(dx,dy),'ZXY')
 shin.rotation.x=knee
 foot.quaternion.copy(leg.quaternion).multiply(shin.quaternion).invert()
 foot.rotateY(s*(.1-.44*k))
 const {arm,elbow}=a.arms[i]
 arm.rotation.z=s*(.3+swing*(cross?1.15:.62))
 arm.rotation.x=-.6+(active?1:-.55)*swing
 elbow.rotation.x=-.85+.48*swing
 })
 a.stepping80=true
}
