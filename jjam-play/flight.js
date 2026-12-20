const worlds=[
 ['지구','Earth',2,14,-45,16,'#75cafa'],['앰버','Amber',-37,12,-38,7,'#ff9556'],
 ['라일락','Lilac',32,18,-24,4,'#af7cec'],['민트','Mint',5,22,52,11,'#5feaca'],
 ['로즈','Rose',46,9,21,3,'#ffbccc'],['정거장','Station',0,1,5,0,'#fff']
]
let aimYaw,aimPitch,altitude=0,vertical=0,thrust=0,bank=0,flightV=new v3(),ground=5,target=-1,brake=false
const frame=new T.Quaternion(),identityQ=new T.Quaternion(),upAxis=new v3(0,1,0)
const panel=document.createElement('div')
panel.id='pilot'
panel.innerHTML='<output></output><button aria-label="Ascend">↑</button><button aria-label="Brake">Ⅱ</button><button aria-label="Descend">↓</button>'
document.body.append(panel)
function halt(){flightV.set(0,0,0);vertical=0;brake=false}
for(let [j,b] of [...panel.querySelectorAll('button')].entries()){
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);if(j===1)brake=true;else vertical=1-j}
 b.onlostpointercapture=()=>{if(j===1)brake=false;else vertical=0}
}
function floatPose(a,t,p,b=0){
 a.shadow.visible=false
 a.o.rotation.order='YXZ';a.o.rotation.x=.09+.045*Math.sin(t*1.3)+p*.93
 a.o.rotation.z=b+.045*Math.sin(t*.99)
 a.face.rotation.x=-.12-p*.62
 a.legs.forEach(({leg,shin,foot},j)=>{
 let s=j?1:-1,f=Math.sin(t*1.45+j*2)
 leg.rotation.x=-.44+.21*s+.12*f+p*.64
 shin.rotation.x=.72-.26*s+.12*f-p*.27
 foot.rotation.x=.21+.11*f
 const {arm,elbow}=a.arms[j]
 arm.rotation.z=s*(.49+.12*f+.21*p)
 arm.rotation.x=-.24+.14*f+p*.96
 elbow.rotation.x=-.53+.13*f+.24*p
 })
}
function centerAt(j){return new v3(...worlds[j].slice(2,5))}
function position3(){return new v3(px,altitude,pz)}
function locate(v){px=v.x;pz=v.z;altitude=v.y}
function orbitInit(spot){
 halt();bank=thrust=0;target=-1;frame.identity();ground=5
 document.body.classList.toggle('orbit',place===3)
 altitude=0
 if(place!==3){sharedOrbit=false;return}
 if(spot?.length===12){
 px=clamp(spot[1],-74,74);pz=clamp(spot[2],-75,78);altitude=clamp(spot[6],-20,52);ground=clamp(spot[7]|0,-1,5)
 frame.set(...spot.slice(8)).normalize()
 }else if(spot&&(Math.abs(px)>8||Math.abs(pz-4)>6)){ground=-1;altitude=2}
 panel.firstChild.onclick=()=>{if(target>=0)aimPlanet(target);else flightPanel()}
 panel.children[1].textContent=tr('점프','Lift')
 panel.children[2].textContent=tr('정지','Stop')
 panel.children[3].textContent=tr('하강','Down')
}
function homeFromOrbit(){
 const v=me.orbitOrigin?.spot
 if(Array.isArray(v)&&v.length===6&&v.every(Number.isFinite)&&(away84(v[0])||v[0]===14||routeLine.includes(v[0])))return v
 return [0,0,5,0,0,Math.PI]
}
function returnFromOrbit(){
 if(place!==3)return
 const v=homeFromOrbit()
 ride=!!me.orbitOrigin?.ride
 delete me.orbitOrigin
 enter(v[0],v)
 toast('↩ '+places[v[0]])
}
function flightPanel(){
 popup(tr('비행 · 방향 안내','Flight · Heading'),'<button class=accent id=returnOrbit onclick="returnFromOrbit()">← '+tr('원래 위치로 복귀','Return to')+' · '+places[homeFromOrbit()[0]]+'</button><div id=destinations>'+worlds.map(([k,e,x,y,z,r,c],j)=>'<button onclick="aimPlanet('+j+')" style="--sky:'+c+'"><i></i>'+tr(k,e)+'</button>').join('')+'</div><p>'+tr('목적지를 고르면 그쪽을 바라봐. 점프를 길게 눌러 뜨고 스틱을 앞으로 밀어 직접 날아가. 가까워지면 착륙을 눌러. 행성 반대편으로 가려면 먼저 높이 뜬 뒤 방향을 골라 줘.','Select a heading. Hold Lift to launch, steer forward and tap Land when close.')+'</p><small>Space ↑　Shift ↓　WASD　F · '+tr('정지','Brake')+'　M · '+tr('방향','Heading')+'</small>')
}
function aimPlanet(j){
 closeBox();target=j
 if(ground===j){target=-1;return}
 let dir=centerAt(j).sub(position3()).applyQuaternion(frame.clone().invert()).normalize()
 yaw=Math.atan2(-dir.x,-dir.z);pitch=clamp(-Math.asin(dir.y)-.12,-1.24,1.13);heading=yaw+Math.PI;aimYaw=yaw;aimPitch=pitch
}
function setDown(j,pos){
 let normal=j===5?upAxis.clone():pos.clone().sub(centerAt(j)).normalize()
 frame.premultiply(new T.Quaternion().setFromUnitVectors(upAxis.clone().applyQuaternion(frame),normal)).normalize()
 if(j===5)pos.y=0
 else pos.copy(centerAt(j)).addScaledVector(normal,worlds[j][5])
 ground=j;target=-1;thrust=bank=0;pitch=.03;halt();locate(pos)
 toast(tr(worlds[j][0]+' · 착륙',worlds[j][1]+' · Landed'))
}
function fly(dt,x,z){
 let pos=position3(),h=vertical+(keysDown.space?1:0)-(keysDown.shiftleft||keysDown.shiftright?1:0)
 let localUp=upAxis.clone().applyQuaternion(frame)
 let cmd=new v3(x*Math.cos(yaw)+z*Math.sin(yaw),0,z*Math.cos(yaw)-x*Math.sin(yaw)).clampLength(0,1)
 if(ground>=0&&h>0){
 ground=-1;flightV.copy(localUp).multiplyScalar(3.4);pos.addScaledVector(localUp,.12)
 if(pitch>.45)pitch=0
 }
 if(ground>=0){
 let speed=cmd.length()*3.2
 if(speed>.08)heading=document.pointerLockElement===stage?yaw+Math.PI:Math.atan2(cmd.x,cmd.z)
 cmd.applyQuaternion(frame)
 if(ground===5){pos.addScaledVector(cmd,3.2*dt);pos.x=clamp(pos.x,-8.8,8.8);pos.z=clamp(pos.z,-2.8,10.8)}
 else if(speed>.08){
 let turn=new T.Quaternion().setFromAxisAngle(localUp.clone().cross(cmd).normalize(),speed*dt/worlds[ground][5])
 frame.premultiply(turn).normalize();pos.copy(centerAt(ground)).addScaledVector(upAxis.clone().applyQuaternion(frame),worlds[ground][5])
 }
 locate(pos);panel.firstChild.textContent=tr(...worlds[ground]);panel.children[3].textContent=tr('하강','Down');panel.children[3].disabled=true
 return speed
 }
 panel.children[3].disabled=false
 let ang=pitch+.12,drive=z*Math.cos(ang)
 cmd.set(x*Math.cos(yaw)+drive*Math.sin(yaw),h+z*Math.sin(ang),drive*Math.cos(yaw)-x*Math.sin(yaw)).applyQuaternion(frame).clampLength(0,1)
 if(target>=0){
 if(Math.abs(x)>.16||Math.abs(yaw-aimYaw)>.14||Math.abs(pitch-aimPitch)>.12)aimYaw=Infinity
 if(z<-.25&&!h&&aimYaw!==Infinity){
 let guide=centerAt(target).sub(pos)
 if(guide.length()>0&&guide.normalize().dot(cmd.clone().normalize())>.65)cmd.lerp(guide.multiplyScalar(-z),.76)
 }
 }
 let nearest=5,gap=Infinity
 for(let j=0;j<5;j++){
 let d=pos.distanceTo(centerAt(j))-worlds[j][5]
 if(d<gap){gap=d;nearest=j}
 }
 let deck=Math.abs(pos.x)<9&&Math.abs(pos.z-4)<7
 if(deck&&Math.abs(pos.y)<gap){gap=Math.abs(pos.y);nearest=5}
 let ready=gap<4
 panel.children[3].textContent=ready?tr('착륙','Land'):tr('하강','Down')
 if(ready&&h<0){setDown(nearest,pos);return 0}
 if(brake||keysDown.f)flightV.setScalar(0)
 else flightV.lerp(cmd.multiplyScalar(10),1-Math.exp(-dt*(cmd.length()?2.6:1.9)))
 pos.addScaledVector(flightV,dt)
 if(deck&&target===5&&Math.abs(pos.y)<.6&&h<=0){setDown(5,pos);return 0}
 if(deck&&pos.y<=.02&&altitude>=0&&flightV.y<0){setDown(5,pos);return 0}
 if(nearest!==5&&pos.distanceTo(centerAt(nearest))<=worlds[nearest][5]+.065){setDown(nearest,pos);return 0}
 locate(pos.clamp(new v3(-74,-20,-75),new v3(74,52,78)))
 let vel=flightV.clone().applyQuaternion(frame.clone().invert()),speed=Math.hypot(vel.x,vel.z)
 if(document.pointerLockElement===stage)heading=yaw+Math.PI
 else if(speed>.3){let a=Math.atan2(vel.x,vel.z);heading+=Math.atan2(Math.sin(a-heading),Math.cos(a-heading))*Math.min(1,dt*6)}
 thrust+=(Math.min(1,speed/10)-thrust)*dt*4;bank+=(-x*.24-bank)*dt*4
 let j=target<0?nearest:target,dir=centerAt(j).sub(pos).applyQuaternion(frame.clone().invert())
 let a=Math.atan2(-dir.x,-dir.z)-yaw
 panel.firstChild.textContent=(ready&&j===nearest?'◎ ':['↑','↖','←','↙','↓','↘','→','↗'][wrap(Math.round(a*4/Math.PI),8)]+' ')+tr(...worlds[j])+' '+Math.max(0,Math.ceil(dir.length()-worlds[j][5]))+'m'
 return speed
}
function inFrame(o,pos,q=frame){
 o.position.sub(pos).applyQuaternion(q).add(pos)
 o.quaternion.premultiply(q)
}
const spheres=[]
function planetMesh(j){
 let [,,x,y,z,r,color]=worlds[j]
 if(!spheres[j]){
 let geo=new T.SphereGeometry(r,128,72),p=geo.attributes.position,values=[]
 for(let k=0;k<p.count;k++){
 let a=p.getX(k),b=p.getY(k),c=p.getZ(k),v=Math.sin(a*.45+c*.23)+Math.cos(b*.69+c*.15)+.55*Math.sin(c*.84+b*.56)+.27*Math.sin(a*2+b)
 let col=new T.Color(j?color:Math.abs(b)>14?'#d9f4ff':v>.44?'#68b980':v>.22?'#afd383':v>0?'#48becd':'#227ccb')
 col.multiplyScalar(.83+.12*v+.07*Math.sin(b*8+a))
 values.push(col.r,col.g,col.b)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(values,3))
 spheres[j]=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.98}))
 }
 let m=spheres[j];m.position.set(x,y,z);base.add(m)
}

let sharedOrbit=false
function soloOrbit(){return place===3&&!sharedOrbit}
function orbitMenu(){
 if(place===3)return flightPanel()
 popup(tr('우주 정거장','Orbital station'),'<div class=row><button onclick="joinOrbit(false)">'+tr('혼자 연습하기','Practice solo')+'</button><button class=accent onclick="joinOrbit(true)">'+tr('같이 연습하기','Practice together')+'</button></div>')
}
function joinOrbit(together){sharedOrbit=together;enter(3);say(together?tr('우주 · 같이 연습 중','Orbit · Shared'):tr('우주 · 혼자 연습 중','Orbit · Solo'))}
