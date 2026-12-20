let pendingCtrl83=false
let repeat83=null,held83=null,seated83=false,shaking83=false,rattle83=0
const buildNames83=()=>tr(['기본','슬림','탄탄한 체형'],['Classic','Slim','Athletic'])
function bodyOffer83(){
 const look={...me,build83:0}
 popup(tr('내 체형 고르기','Choose your build'),'<p>'+tr('기존 캐릭터를 위해 한 번만 열려. 옷과 위치는 그대로야.','One-time fitting. Keep your clothes and location.')+'</p><canvas id=bodyPreview83></canvas><div id=sizes83 class=row></div><button class=accent id=saveBody83>'+tr('이 체형으로 계속','Continue')+'</button>')
 function preview(){
 portrait($('bodyPreview83'),look,'preview')
 Array.from($('sizes83').children).forEach((b,i)=>b.classList.toggle('on',i===look.build83))
 }
 buildNames83().forEach((n,i)=>{const b=document.createElement('button');b.textContent=n;b.onclick=()=>{look.build83=i;preview()};$('sizes83').append(b)})
 $('saveBody83').onclick=()=>{me.build83=look.build83;keep();closeBox();replaceHero();if(!me.intro11){me.intro11=true;keep();journal()}}
 preview()
}
function waist83(refresh){
 const host=$('fitDetails').parentElement,panel=document.createElement('div')
 panel.className='row waist83'
 const b=document.createElement('button')
 function apply(){b.textContent=outfit.low83?tr('내려입기 ✓','Low ✓'):tr('내려입기','Low rise');me.low83=!!outfit.low83;me.band83=outfit.band83|0;me.bandTint85=outfit.bandTint85||null;keep();replaceHero();refresh()}
 b.textContent=outfit.low83?tr('내려입기 ✓','Low ✓'):tr('내려입기','Low rise')
 b.onclick=()=>{outfit.low83=!outfit.low83;apply()};panel.append(b)
 bands83.forEach((c,i)=>{const sw=document.createElement('button');sw.style.background=c;sw.title=tr('허리 밴드','Waistband')+' '+(i+1);sw.onclick=()=>{outfit.bandTint85=null;outfit.band83=i;picker.value=c;outfit.low83=true;apply()};panel.append(sw)})
 const picker=document.createElement('input')
 picker.type='color';picker.value=validDye(outfit.bandTint85)?outfit.bandTint85:bands83[outfit.band83]||bands83[0]
 const label=document.createElement('label')
 label.textContent=tr('속옷 밴드 색상','Underwear band')
 label.append(picker);panel.append(label)
 picker.onchange=()=>{outfit.bandTint85=picker.value;outfit.low83=true;apply()}
 host.insertBefore(panel,$('fitDetails'))
}
let portals83=[],line83=[]
function streetDoors83(){
 portals83=[];line83=[]
 sign(-15,8.405,-14.29,'JJ:AM ANYWHERE',20.2,1.35)
 const logo=document.createElement('canvas');logo.width=1024;logo.height=256
 const ctx=logo.getContext('2d')
 ctx.fillStyle='#211831';ctx.fillRect(0,0,1024,256)
 ctx.fillStyle='#ffb16a';ctx.beginPath();ctx.arc(152,128,94,0,Math.PI*2);ctx.fill()
 ctx.fillStyle='#211831';ctx.beginPath();ctx.arc(152,128,23,0,Math.PI*2);ctx.fill()
 ctx.font='italic 900 198px sans-serif';ctx.fillStyle='#fff0d0';ctx.fillText('JJ:AM',291,195,652)
 const tex=new T.CanvasTexture(logo);tex.colorSpace=T.SRGBColorSpace
 const marquee=new T.Mesh(new T.CylinderGeometry(6.99,6.99,2.78,48,1,true,-.83,1.66),new T.MeshBasicMaterial({map:tex}))
 marquee.position.set(21,10.92,-15);marquee.userData.temp=true;base.add(marquee)
 for(const s of spots.filter(a=>isDoor(a)&&a.n!=='JAM DJ')){
 const color=s.n==='ANTI HOUSE CLUB'?'#ffbf6c':'#73ffdf'
 const ring=new T.Mesh(new T.RingGeometry(1.18,1.27,48),new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,opacity:.85,depthWrite:false}))
 ring.rotation.x=-Math.PI/2;ring.position.set(s.x,.054,s.z);ring.userData.temp=true;scene.add(ring)
 const beam=group(scene,s.x,3.2,s.z)
 for(const d of [-1,1])box(beam,d*.17,0,0,.42,.09,.07,'!'+color).rotation.z=d*.54
 portals83.push({ring,beam,s})
 }
 for(let j=0;j<8;j++){
 const a=body({...profileAt(j+1),...(j<2?{skin:4,shirt:13,pants:13,eyes:3}: {})},false)
 if(j<2){
 a.o.scale.set(1.32,1.15,1.25);a.o.position.set(j?1.87:-1.87,0,51.15)
 box(a.torso,0,.46,.235,.12,.28,.02,ivory)
 box(a.torso,0,.42,.26,.04,.25,.015,dark)
 for(const d of [-1,1])box(a.face,d*.09,.015,.253,.164,.084,.03,'#130f29')
 }
 line83.push(a)
 }
}
function doorFrame83(t){
 for(const {ring,beam,s} of portals83){
 const range=distance(s)
 ring.visible=beam.visible=range<29
 beam.position.y=3.2+.12*Math.sin(t*2.3)
 beam.rotation.y=yaw
 ring.material.opacity=range<2?.98:.68+.18*Math.sin(t*3)
 }
 line83.forEach((a,i)=>{
 a.o.visible=Math.hypot(px,pz-51)<24
 if(!a.o.visible)return
 let q=(t*.67+(i-2)*1.28)%7.68
 if(i<2)a.o.rotation.y=Math.PI
 else{
 const left=7.68-q
 a.o.position.set(-Math.max(0,left-2.4),0,52.28-Math.min(left,2.4))
 a.o.rotation.y=left>2.4?Math.PI/2:0
 a.o.visible=left>.18
 }
 animate(a,i<2?0:.67,t)
 })
}
function samplePeer83(a,d){
 const now=performance.now(),last=a.frames83?.at(-1)
 const stamp=Number.isFinite(d.t)?d.t:now
 if(last&&stamp<=last.stamp)return
 const gap=last?stamp-last.stamp:0
 if(!last||gap>1500||now-last.time>1500||Math.hypot(a.x-last.x,a.z-last.z)>12){
  a.frames83=[];a.delay89=165;a.ready89=false
 }else{
  const delay=clamp(gap+35,110,360)
  a.delay89+=clamp(delay-a.delay89,-9,22)
 }
 const list=a.frames83
 const time=list.length?last.time+gap+clamp(now-last.time-gap,-gap*.14,gap*.14):now
 list.push({time,stamp,flight93:clamp(Number(d.flight93)||0,-1,1),x:a.x,z:a.z,yaw:a.yaw,h:a.h})
 if(list.length>12)list.shift()
 a.sitting83=!!d.sit83
 const pack=d.held83
 if(Array.isArray(pack)&&['fish','yam','bottle'].includes(pack[0])){
 if(a.held83?.serial!==pack[1])a.held83={kind:pack[0],serial:pack[1],at:pack[2]?now:0,remaining:clamp(pack[3]|0,0,3)}
 }else a.held83=null
}
function peerPose83(a,c){
 const list=a.frames83
 if(!list?.length)return {yaw:a.yaw,h:a.h,speed:0}
 const target=performance.now()-(a.delay89??285)
 while(list.length>2&&list[1].time<=target)list.shift()
 const x=list[0],y=list[1]||x,dt=Math.max(1,y.time-x.time),u=clamp((target-x.time)/dt,0,1+Math.min(.45,95/dt))
 const oldX=c.x,oldZ=c.z
 const ease=a.ready89?1-Math.exp(-Math.max(.001,delta)*32):1
 a.ready89=true
 c.x+=(x.x+(y.x-x.x)*u-c.x)*ease;c.z+=(x.z+(y.z-x.z)*u-c.z)*ease
 const start93=x.flight93||0,end93=y.flight93||0
 const flight93=start93||end93?start93+((end93||Math.sign(start93))-start93)*Math.min(u,1):0
 return {flight93:!end93&&u>=1?0:flight93,yaw:x.yaw+u*Math.atan2(Math.sin(y.yaw-x.yaw),Math.cos(y.yaw-x.yaw)),h:x.h+u*(y.h-x.h),speed:Math.min(4,Math.hypot(c.x-oldX,c.z-oldZ)/Math.max(delta,.001))}
}
function buy83(kind,price){
 if(held83)return toast(tr('먼저 손에 든 걸 다 먹어 줘','Finish what you’re holding first'))
 if(me.coins<price)return toast(tr('코인 부족','Need coins')+' · '+price)
 me.coins-=price;keep();closeBox();held83={kind,remaining:kind==='bottle'?3:1,at:0,serial:Date.now()};ding()
}
function heldPacket83(){return held83?[held83.kind,held83.serial,!!held83.at,held83.remaining]:null}
function consume83(){
 if(!held83||held83.at||ride||spray48||playing)return
 held83.at=performance.now();held83.remaining--;held83.serial=Date.now()
}
function showHeld83(a,item,t){
 const self=a===hero
 if(self){
 const b=$('eat83')
 b.hidden=!item||!!item.at||!!spray48||ride||playing
 if(!b.hidden)b.textContent=(item.kind==='bottle'?tr('마시기','Drink'):tr('먹기','Eat'))+' · '+item.remaining
 }
 if(!item||self&&(ride||spray48||playing)){if(a.snack83)a.snack83.visible=false;return}
 const {arm,elbow}=a.arms[1],drink=item.kind==='bottle'
 if(a.snack83?.name!==item.kind){
 a.snack83?.removeFromParent()
 const g=a.snack83=group(elbow,0,-.42,.04);g.name=item.kind
 if(drink){
 cyl(g,0,.05,0,.072,.31,.072,'#247260');cyl(g,0,.26,0,.036,.13,.036,'#2fa485')
 cyl(g,0,.06,0,.075,.115,.075,'#ffca63');cyl(g,0,.324,0,.04,.024,.04,ivory)
 }else if(item.kind==='yam'){
 ball(g,0,.09,0,.1,.19,.09,'#833752');ball(g,0,.25,0,.075,.04,.064,'#ffcc63')
 }else{
 ball(g,0,.09,0,.135,.09,.045,'#eb9636');box(g,-.13,.09,0,.08,.115,.045,'#cf7721')
 ball(g,.07,.12,.046,.014,.014,.014,dark)
 }
 }
 const g=a.snack83,elapsed=item.at?(performance.now()-item.at)/1000:0
 const phase=clamp(Math.min(elapsed/.39,(.98-elapsed)/.39),0,1),u=phase*phase*(3-2*phase)
 g.visible=!!item.remaining||elapsed<.98
 if(g.visible)bite94(a,g,u,drink)
 if(elapsed>=.98){
 if(!item.remaining&&drink&&elapsed<2.98){a.torso.rotation.z=.24*Math.sin(t*8);a.face.rotation.x=.18*Math.cos(t*7)}
 else if(self){if(!item.remaining)held83=null;else item.at=0}
 }
}
function sit83(a,on){
 if(!on)return
 a.torso.position.y=.47;a.torso.rotation.x=.36
 for(const {leg,shin,foot} of a.legs){leg.position.y=.48;leg.rotation.x=-1.04;shin.rotation.x=2.04;foot.rotation.x=-1}
}
function shake83(on){
 if(!on){clearInterval(rattle83);shaking83=false;return}
 if(shaking83||!spray48)return
 wake();shaking83=true
 function click(){
 if(!spray48||document.hidden||!ac)return shake83(false)
 const sr=ac.sampleRate,n=Math.floor(sr*.085),b=ac.createBuffer(1,n,sr),p=b.getChannelData(0)
 for(let i=0;i<n;i++){const t=i/sr;p[i]=(Math.exp(-t*95)*(Math.random()-.5)*.52+Math.sin(2*Math.PI*3150*t)*Math.exp(-t*130)*.32+Math.sin(2*Math.PI*5400*t)*Math.exp(-t*200)*.15)*Math.min(1,t*5000)}
 const source=ac.createBufferSource(),gain=ac.createGain();gain.gain.value=prefs.env;source.buffer=b;source.connect(gain).connect(monitor74(ac));source.start()
 }
 click();rattle83=setInterval(click,137)
}
window.addEventListener('blur',()=>{shake83(false);repeat83=null})

// Solve the two arm segments in torso space, including nonuniform sleeve scaling.
function bite94(a,g,u,drink){
 const {arm,elbow}=a.arms[1],side=Math.sign(arm.position.x)
 a.bite94=true
 a.face.rotation.x+=u*(drink?-.24:.11)
 a.face.updateMatrix()
 const lip=new v3(0,-.094,.235).applyMatrix4(a.face.matrix)
 const tip=g.name==='fish'?.172:drink?.336:.29
 const axis=new v3(-side*(drink?.56:.38),drink?.18:.62,-.81).normalize()
 const hand=new v3(side*.385,.24,.324).lerp(lip.addScaledVector(axis,-tip),u)
 hand.z+=.081*Math.sin(u*Math.PI)
 const line=hand.sub(arm.position),distance=line.length()
 line.normalize()
 const fore=new v3(),pivot=elbow.position.clone().multiply(arm.scale)
 let lo=0,hi=Math.PI
 for(let i=0;i<12;i++){
  const angle=(lo+hi)/2
  elbow.rotation.set(-angle,0,0)
  fore.set(0,-.323,0).applyQuaternion(elbow.quaternion).multiply(arm.scale).add(pivot)
  if(fore.length()>distance)lo=angle
  else hi=angle
 }
 arm.quaternion.setFromUnitVectors(fore.normalize(),line)
 pivot.applyQuaternion(arm.quaternion)
 const pole=new v3(side*.65,-1,.09)
 for(const v of [pivot,pole])v.addScaledVector(line,-line.dot(v)).normalize()
 const twist=Math.atan2(line.dot(pivot.clone().cross(pole)),pivot.dot(pole))
 arm.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(line,twist))
 arm.updateMatrix();elbow.updateMatrix()
 const frame=new T.Matrix4().multiplyMatrices(arm.matrix,elbow.matrix)
 const palm=new v3(0,-.323,0).applyMatrix4(frame)
 const up=new v3(0,1,0),q=new T.Quaternion().setFromUnitVectors(up,axis)
 q.slerp(new T.Quaternion(),1-u)
 g.matrixAutoUpdate=false
 g.matrix.makeRotationFromQuaternion(q).setPosition(palm).premultiply(frame.invert())
 g.matrixWorldNeedsUpdate=true
}
