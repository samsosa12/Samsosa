// Rebuild JJAM WORLD with this switch off to restore the original dusk plaza.
const christmas83=true
let frost83
function winter83(dome){
 frost83=null
 if(!christmas83)return
 const snow='#d7e7ff',pine='#163e38',fir='#21554b',trunk='#60382d',red='#bf3447',brass='#e9ad57',warm='!#ffe29b',ice='!#a6e6ff'
 const st=frost83={vendors94:[],couple:[],crowds:[],walk:0,lastX:null,step:0}
 let seed=1828382
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 const sky=scene.background.image,ctx=sky.getContext('2d'),grad=ctx.createLinearGradient(0,0,0,512)
 for(const [stop,c] of [[0,'#070c26'],[.3,'#18214d'],[.53,'#835479'],[.7,'#f09877'],[1,'#18172e']])grad.addColorStop(stop,c)
 ctx.fillStyle=grad;ctx.fillRect(0,0,8,512);scene.background.needsUpdate=true
 scene.fog.color.set('#4b426a');scene.fog.density=.0089
 for(const l of scene.children){
 if(l.isHemisphereLight){l.color.set('#b4cbff');l.groundColor.set('#efa689');l.intensity=1.24}
 if(l.isDirectionalLight){l.color.set('#ffdcc2');l.intensity=1.73}
 }
 // Tint only the main map's baked surfaces. Keep artwork, interactive signs and other worlds independent.
 const tint=plaza78.mat.clone();snowGround88(tint);tint.color.set('#b9bade')
 let first=true
 for(const m of base.children)if(m.isInstancedMesh&&m.material===plaza78.mat){
 m.material=tint
 if(first){m.addEventListener('dispose',()=>{tint.dispose();if(frost83===st)frost83=null});first=false}
 }
 village88()
 const b=group(scene)
 // Static decorations share a small number of draws, with per-instance tint.
 function batch(o){
 o.updateMatrixWorld(true)
 const sets=new Map(),out=group(scene)
 o.traverseVisible(m=>{
 if(!m.isMesh||!m.material?.color)return
 const k=m.geometry.uuid+!!m.material.isMeshBasicMaterial
 if(!sets.has(k))sets.set(k,[])
 sets.get(k).push(m)
 })
 for(const list of sets.values()){
 const first=list[0]
 const inst=new T.InstancedMesh(first.geometry,mat(first.material.isMeshBasicMaterial?'!#ffffff':'#ffffff'),list.length)
 list.forEach((m,i)=>{inst.setMatrixAt(i,m.matrixWorld);inst.setColorAt(i,m.material.color)})
 out.add(inst)
 }
 o.removeFromParent();return out
 }
 // Pools of incandescent light on the stone without a shadow map per lamp.
 const glows=[],lamps=[]
 function lamp(x,z){
 cyl(b,x,2.1,z,.068,4.2,.068,dark);cyl(b,x,.35,z,.165,.7,.165,dark)
 for(const h of [.68,3.82,4.05])cyl(b,x,h,z,.115,.062,.115,brass)
 box(b,x,4.45,z,.45,.7,.45,warm)
 for(const u of [-1,1])for(const v of [-1,1])box(b,x+u*.219,4.45,z+v*.219,.036,.74,.036,dark)
 cyl(b,x,4.83,z,.45,.085,.45,dark);mesh(b,cone,x,5,z,.46,.31,.46,snow)
 ball(b,x,5.19,z,.08,.11,.08,brass)
 lamps.push([x,z]);glows.push([x,4.46,z,2.5])
 obstacles.push([x,z,.37,4.8,'solid'])
 }
 for(const k of [-1,1]){
 for(const x of [-31,-18,18,31])lamp(x,k*29.9)
 for(const z of [-24,4,23])lamp(k*36.4,z)
 for(const x of [-32,-12,12,32])lamp(x,k*48.4)
 for(const z of [-26,-11,28])lamp(k*54.1,z)
 for(let j=0;j<35;j++){
 const x=-34+j*2
 for(const z of [k*30.72,k*47.38])mesh(b,orb,x,.018,z,1.5+random()*.8,.095+random()*.12,.34+random()*.51,snow)
 }
 for(let j=0;j<28;j++)mesh(b,orb,k*36.83,.021,j*2-27,.45+random()*.15,.12+random()*.12,1.6,snow)
 }
 for(const [x,z,w,d,h] of plaza78.solidXZWH)if(w>5&&d>5)box(b,x,h+.06,z,w+.06,.17,d+.06,snow)
 // Oversize tree, snow-tipped boughs and a strand of lights spiralling up each tier.
 const tree=group(b,0,0,-1.6)
 cyl(tree,0,.25,0,2.5,.5,2.5,trunk);cyl(tree,0,.54,0,2.54,.14,2.54,snow);cyl(tree,0,1.39,0,.57,2.1,.57,trunk)
 obstacles.push([0,-1.6,2.67,14,'solid'])
 for(let j=0;j<7;j++){
 const y=2.09+j*1.47,r=4.47-.506*j,h=j===6?2.87:4.73
 const tier=mesh(tree,cone,0,y+h/2,0,r,h,r,j%2?fir:pine);tier.rotation.y=j*.6
 for(let k=0;k<18;k++){
 const t=k*Math.PI/9+j*.6,f=group(tree,0,y+.13*Math.cos(t*3),0);f.rotation.y=t
 const lobe=mesh(f,orb,0,.22,r*.83,r*.195,.41,r*.32,j%2?fir:pine)
 lobe.rotation.x=.42
 const frost=mesh(f,orb,0,.46,r*.86,r*.18,.163,r*.29,snow)
 frost.rotation.x=.42
 }
 for(let k=0;k<64;k++){
 const t=k*Math.PI/32+j*.52
 const dy=.48+.55*(1+Math.sin(t*6))/2,rad=r*(1-dy/h)*1.064
 const x=rad*Math.sin(t),z=rad*Math.cos(t)
 mesh(tree,orb,x,dy+y,z,.073,.073,.073,k%9===0?ice:warm)
 if(k%4===2)glows.push([x,dy+y,z-1.6,.59])
 if(k%4===1){
 const size=.105+random()*.106
 ball(tree,x,dy+y-.2,z,size,size,size,[red,brass,'#7bc5d6','!#fd8366'][Math.floor(random()*4)])
 }
 }
 }
 for(let i=0;i<14;i++){
 const a=i*Math.PI/7,p=group(tree,Math.sin(a)*1.98,.6,Math.cos(a)*1.98)
 p.rotation.y=a;const h=.38+random()*.5
 box(p,0,h*.5,0,.62,h,.52,[red,fir,brass][i%3])
 box(p,0,h*.5,0,.095,h+.022,.54,ivory);box(p,0,h+.02,0,.65,.05,.094,ivory)
 }
 st.star=group(scene,0,13.9,-1.6)
 for(let k=0;k<5;k++){
 const tip=group(st.star);tip.rotation.z=k*Math.PI*2/5
 mesh(tip,cone,0,.65,0,.38,1.28,.33,warm)
 }
 ball(st.star,0,0,0,.56,.56,.4,warm);glows.push([0,13.9,-1.6,6.6])
 const treeLight=new T.PointLight(0xffab63,46,11)
 treeLight.position.set(0,4,2.8);scene.add(treeLight)
 // Small quilted market awnings face the plaza. Leave the front of each counter clear for players.
 function market(side,z,kind,price){
 const x=35.7*side,w=group(b,x,0,z),alt=side>0?'#702e58':red
 w.rotation.y=-side*Math.PI/2
 box(w,0,.47,.43,3.55,.93,.72,trunk)
 for(let j=-7;j<=7;j++)box(w,j*.23,.43,.81,.21,.76,.045,j%2?'#a65b3c':'#995034')
 for(let d of [-1,1])box(w,d*1.73,1.3,.5,.085,2.6,.095,trunk)
 box(w,0,1,.43,3.7,.14,.92,brass)
 for(let j=-5;j<=5;j++){
 box(w,j*.35,2.58,0,.35,.15,2.3,j%2?alt:ivory).rotation.x=.1
 box(w,j*.35,2.34,1.12,.35,.29,.06,j%2?alt:ivory)
 ball(w,j*.35,2.15,1.11,.05,.065,.05,warm)
 }
 box(w,0,2.68,0,3.88,.085,2.3,snow).rotation.x=.1
 for(let j=-2;j<=2;j++){
 if(kind==='fish'){
 ball(w,j*.45,1.19,.57,.146,.079,.084,'#e4993a')
 mesh(w,cone,j*.45+.146,1.19,.57,.105,.116,.067,'#e4993a').rotation.z=Math.PI/2
 }else ball(w,j*.46,1.2,.5,.19,.086,.084,'#9e3e57').rotation.y=.45
 }
 if(kind==='yam'){cyl(w,-1.45,1.38,.52,.25,.62,.25,dark);cyl(w,-1.45,1.44,.52,.26,.035,.26,brass)}
 const npc=body({...profileAt(side+5),hair:4,sex:0,shirt:10,pants:3},false)
 npc.arms[0].arm.rotation.x=-.84
 const vendor=batch(npc.o)
 vendor.position.set(x+side*.27,.02,z);vendor.rotation.y=-side*Math.PI/2;st.vendors94.push(vendor)
 const name=kind==='fish'?tr('붕어빵','Fish pastry'):tr('군고구마','Roasted yam')
 const label=document.createElement('canvas');label.width=512;label.height=112
 const print=label.getContext('2d')
 print.fillStyle=alt;print.fillRect(0,0,512,112)
 print.fillStyle='#ffe4a0';print.textAlign='center';print.font='bold 66px sans-serif';print.fillText(name,256,79,464)
 const tex=new T.CanvasTexture(label);tex.colorSpace=T.SRGBColorSpace
 const m=new T.Mesh(new T.PlaneGeometry(2.48,.55),new T.MeshBasicMaterial({map:tex}))
 m.position.set(x-side*1.22,2.72,z);m.rotation.y=-side*Math.PI/2;m.userData.temp=true;scene.add(m)
 const spot=addSpot(x-side*1.65,z,name+' · ● '+price,'winter83')
 spot.action=()=>buy83(kind,price)
 obstacles.push(Object.assign([x,z,1.8,2.7,'solid'],{half:[.91,1.82]}))
 for(let i=0;i<3;i++)person(i+5,x-side*(1.72+i*1.1),z+1.16,side*Math.PI/2,false)
 glows.push([x-side,2,z,3.4])
 }
 function person(i,x,z,yaw,looking){
 const a=body({...profileAt(i),shirt:2+i%2,hair:i%7},false)
 a.o.rotation.y=yaw;a.face.rotation.x=looking?-.47:0
 a.arms[0].arm.rotation.x=-.27;a.arms[0].elbow.rotation.x=-.75
 const coat=i%2?red:brass
 cyl(a.torso,0,.629,0,.211,.124,.181,coat)
 box(a.torso,.12,.435,.246,.112,.414,.062,coat)
 const o=batch(a.o)
 o.position.set(x,.02,z);skipHidden81(o);st.crowds.push(o)
 }
 market(-1,-6,'fish',25);market(1,-2,'yam',35)
 for(const [i,x,z] of [[2,-6,1],[3,-5.6,2.1],[4,5.4,-5],[5,4.6,-5.6],[6,2,5.7]])person(i,x,z,Math.atan2(-x,-1.6-z),true)
 for(let j=0;j<2;j++){
 const a=body({...profileAt(j+9),shirt:j?3:2,sex:j},false)
 // Preserve joints but collapse static pieces on each limb.
 for(const joint of [a.face,...a.arms.flatMap(({arm,elbow})=>[arm,elbow]),...a.legs.flatMap(({leg,shin,foot})=>[leg,shin,foot])]){
 const local=new T.Group()
 for(const part of [...joint.children])if(part.isMesh||joint===a.face||joint===a.legs[0].foot||joint===a.legs[1].foot)local.add(part)
 joint.add(batch(local))
 }
 st.couple.push(a)
 }
 batch(b)
 function glow(points,floor){
 const cv=document.createElement('canvas');cv.width=cv.height=64
 const g=cv.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32)
 r.addColorStop(0,floor?'#ffaf5875':'#ffbd66bb');r.addColorStop(.33,'#ff97453e');r.addColorStop(1,'#ff852500')
 g.fillStyle=r;g.fillRect(0,0,64,64)
 const m=new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),blending:T.AdditiveBlending,depthWrite:false,transparent:true,side:T.DoubleSide})
 const inst=new T.InstancedMesh(new T.PlaneGeometry(),m,points.length),pose=new T.Object3D()
 if(floor)pose.rotation.x=-Math.PI/2
 function orient(){
 for(let i=0;i<points.length;i++){
 const [x,y,z,w]=points[i];pose.position.set(x,y,z);pose.scale.setScalar(w)
 if(!floor)pose.quaternion.copy(cam.quaternion)
 pose.updateMatrix();inst.setMatrixAt(i,pose.matrix)
 }
 inst.instanceMatrix.needsUpdate=true
 }
 orient();inst.userData.temp=true;scene.add(inst)
 if(!floor){st.glow=orient;st.glowInst=inst;st.glowPts=glows.slice()}
 else{st.lampGlow=inst;st.lampPts=lamps.map(([x,z])=>[x,.04,z,8])}
 }
 glow(glows,false);glow(lamps.map(([x,z])=>[x,.04,z,8]),true);st.lamps=lamps
 const flakes=new Float32Array(880*3)
 for(let i=0;i<flakes.length;i+=3){
 flakes[i]=random()*40-20;flakes[i+1]=random()*18;flakes[i+2]=random()*40-20
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(flakes,3))
 st.snow=new T.Points(geo,new T.PointsMaterial({size:.046,color:0xeef6ff,opacity:.77,transparent:true,depthWrite:false}))
 st.snow.userData.temp=true;st.snow.frustumCulled=false;scene.add(st.snow)
}
function winterFrame83(t){
 const st=frost83
 if(!st||!christmas83||place!==14)return
 st.star.rotation.y=t*.54;st.glow()
 for(let i=0;i<st.crowds.length;i++){
 const o=st.crowds[i]
 o.visible=Math.hypot(o.position.x-px,o.position.z-pz)<21
 if(o.visible)o.scale.y=1+.008*Math.sin(t*2+i)
 }
 // Stagger the two walking cycles but attach the inner hands at their shared midpoint.
 const angle=t*.134,r=8.05
 for(let j=0;j<2;j++){
 const a=st.couple[j],d=j?1:-1,reach=r+.51*d
 const x=reach*Math.cos(angle),z=-1.6+reach*Math.sin(angle)
 a.o.position.set(x,.015,z);a.o.rotation.y=-angle
 a.o.visible=Math.hypot(x-px,z-pz)<18
 if(!a.o.visible)continue
 pedestrian(a,reach*.134*delta,t,0)
 a.torso.rotation.y*=.14
 const {arm,elbow}=a.arms[1-j]
 arm.rotation.x=.03;arm.rotation.z=-d*.355;elbow.rotation.x=-.055
 }
 const pos=st.snow.geometry.attributes.position,arr=pos.array
 st.snow.position.set(px,Math.max(0,ramp(px,pz)+jumpY-3),pz)
 const dx=st.lastX===null?0:px-st.lastX,dz=st.lastX===null?0:pz-st.lastZ
 const distance=Math.hypot(dx,dz)
 for(let i=0;i<arr.length;i+=3){
 arr[i+1]-=delta*(1.03+i%5*.19)
 if(arr[i+1]<0)arr[i+1]+=18
 arr[i]+=delta*.38-dx;arr[i+2]-=dz
 if(arr[i]<-20)arr[i]+=40;else if(arr[i]>20)arr[i]-=40
 if(arr[i+2]<-20)arr[i+2]+=40;else if(arr[i+2]>20)arr[i+2]-=40
 }
 pos.needsUpdate=true
 st.lastX=px;st.lastZ=pz
 if(ride||playing||jumpY>.05||distance>1||height78(px,pz)>.09||!ac||ac.state!=='running'||!prefs.env){st.walk=0;return}
 st.walk+=distance
 if(st.walk<.68)return
 st.walk%=.68
 if(!st.crunch||st.device!==ac){
 st.device=ac;st.crunch=ac.createBuffer(1,Math.ceil(ac.sampleRate*.198),ac.sampleRate)
 const data=st.crunch.getChannelData(0);let low=0
 for(let i=0;i<data.length;i++){
 const x=i/data.length,n=Math.random()-.5
 low=low*.81+n*.19
 data[i]=(n*.21+low*2.9)*Math.min(1,x*62)*(Math.exp(-x*8)+.48*Math.exp(-Math.abs(x-.36)*12))*(1-x)
 }
 }
 const src=ac.createBufferSource(),level=ac.createGain()
 src.buffer=st.crunch;src.playbackRate.value=.82+(st.step++%2)*.12+Math.random()*.12
 level.gain.value=.34*prefs.env;src.connect(level).connect(monitor74(ac));src.start()
}
