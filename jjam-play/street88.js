let allowExit88=false,runTouch88=false
async function full88(){
 if(document.fullscreenElement)return document.exitFullscreen()
 try{await document.documentElement.requestFullscreen()}
 catch{toast(tr('이 브라우저에서는 전체화면이 제한돼','Fullscreen unavailable here'))}
}
document.addEventListener('fullscreenchange',async()=>{
 if(!document.fullscreenElement){navigator.keyboard?.unlock?.();return}
 try{
 if(!navigator.keyboard?.lock)throw Error()
 await navigator.keyboard.lock(['KeyW','ControlLeft','ControlRight'])
 toast(tr('전체화면 · 키보드 잠금 요청 완료','Fullscreen · keyboard lock requested'))
 }catch{toast(tr('키보드 잠금 미지원 · Ctrl+W 주의','Keyboard lock unavailable · avoid Ctrl+W'))}
})
window.addEventListener('blur',()=>{if(cast84)cast84.hold=false;runTouch88=false})
function running88(){return !ride&&!jet84&&!cast84&&!playing&&!spray48&&!swim84()&&!seated83&&!path&&(runTouch88||keysDown.shiftleft||keysDown.shiftright)}
const jaw88=round.clone()
{
 const p=jaw88.attributes.position
 for(let i=0;i<p.count;i++)if(p.getY(i)<0){
 const y=p.getY(i),x=p.getX(i)
 p.setXYZ(i,x*(1+.42*y*y),Math.max(-.87,y),p.getZ(i))
 }
 jaw88.computeVertexNormals()
}
function mouth88(o,p,c){
 const e=p.expression88|0
 if(e===3)return ball(o,0,-.093,.227,.024,.031,.015,c)
 if(!e)return box(o,0,-.094,.228,.068,.013,.017,c)
 for(let i=-1;i<=1;i+=2)link(o,[0,-.101,.229],[i*.058,-.101+(e===2?-.016:e===4&&i<0?0:.023),.22],.009,c)
}
function expressionMenu88(refresh){
 const menu=document.createElement('select');menu.setAttribute('aria-label',tr('표정','Expression'))
 menu.innerHTML=tr(['기본','미소','시무룩','놀람','씨익'],['Neutral','Smile','Pout','Surprise','Smirk']).map((s,i)=>'<option value="'+i+'">'+tr('표정 · ','Face · ')+s+'</option>').join('')
 menu.value=outfit.expression88||0
 menu.onchange=()=>{me.expression88=outfit.expression88=+menu.value;keep();replaceHero();refresh()}
 $('onBody').before(menu)
}
const styles88=[
 ['#203248','Navy Cut','Indigo Mini'],['#7a3f9e','Hibiscus','Rose Pleats'],['#8a63d6','Lilac Moto','Lavender Wrap'],['#263a55','Court Zip','Tennis Club'],
 ['#ddd5c4','Oat Rib','Canvas Mini'],['#3a2b4a','Berry Knit','Berry Flare'],['#2c4054','Surf Hoodie','Washed Cargo Skirt'],['#1b1d2b','Midnight','Club Mini'],
 ['#1f4a58','Lagoon Dress','Lagoon Midi'],['#55335f','Velvet Dress','Velvet Pleats'],['#4a3b86','Iris Dress','Iris Flare'],['#191b26','Noir Dress','Noir Satin']]
for(const [c,s,p] of styles88){clothing.push(c);newClothes.shirt.push(s);newClothes.pants.push(p)}
const flare88=new T.CylinderGeometry(.76,1,1,20)
function style88(p,torso,top,legs,col,pc,w,bottom){
 if(p.shirt>=48&&p.shirt<56){
 cyl(top,0,bottom+.045,0,w+.035,.025,.236,p.shirt%2?ivory:dark)
 if(p.shirt%2===0)for(const d of [-1,1])box(top,d*.104,.45,.221,.073,.066,.02,ivory).rotation.z=d*.25
 }
 const dress=p.shirt>=56
 if(!dress&&p.pants<48)return
 const n=dress?p.shirt:p.pants,c=dress?col:pc,h=[.34,.43,.51,.39][n%4]+(dress?.12:0)
 const y=dress?.17:.087
 mesh(torso,flare88,0,y-h/2,0,.414,h,.314,c)
 cyl(torso,0,y-.014,0,.328,.049,.254,n%2?dark:ivory)
 cyl(torso,0,y-h+.014,0,.417,.025,.317,n%3?c:ivory)
 if(n%2)for(let j=0;j<14;j++){
 const a=j*Math.PI/7
 link(torso,[.314*Math.sin(a),y-.033,.237*Math.cos(a)],[.413*Math.sin(a),y-h,.315*Math.cos(a)],.012,c)
 }
 for(const {leg,shin} of legs)for(const u of [leg,shin])for(const m of u.children){
 if(!m.isMesh||u===shin&&m.position.y<-.26)continue
 if(m.geometry===cube||m.scale.y<.08){m.visible=false;continue}
 m.material=mat(skin[p.skin]);m.scale.x=Math.min(m.scale.x,.11);m.scale.z=Math.min(m.scale.z,.114)
 }
}
const wallCache88=new WeakMap()
function surfaces88(){
 if(place===14)return faces80
 const key=area84()?terrain84:obstacles
 if(wallCache88.has(key))return wallCache88.get(key)
 const list=[]
 function side(x,z,nx,nz,l,h,base=0){
 if(l<1.55||h<1.22)return
 list.push({nx,nz,l,u:nz,v:-nx,a:[x+nx*.62-nz*l/2,base,z+nz*.62+nx*l/2],h})
 }
 function rect(x,z,w,d,h){
 for(const dir of [-1,1]){
 side(x+dir*w/2,z,dir,0,d,h)
 side(x,z+dir*d/2,0,dir,w,h)
 }
 }
 if(area84()){
 for(const b of terrain84.sides88||[])rect(...b)
 for(const wall of terrain84.walls||[]){
 const [a,b]=wall.base,l=Math.hypot(b[0]-a[0],b[2]-a[2])
 if(l<1)continue
 for(const d of [-1,1])side((a[0]+b[0])/2,(a[2]+b[2])/2,d*(a[2]-b[2])/l,d*(b[0]-a[0])/l,l,wall.height+Math.abs(a[1]-b[1]),Math.min(a[1],b[1]))
 }
 }else{
 for(const o of obstacles)if(o.half&&o[4]==='solid'&&o[1]!==wallZ)rect(o[0],o[1],2*o.half[0],2*o.half[1],o[3])
 for(const {box:b} of cameraWalls.get(continent?.parts.get(place)?.root)||[]){
 const w=b.max.x-b.min.x,d=b.max.z-b.min.z
 if(b.min.y<.5&&b.max.y>2&&Math.max(w,d)>3&&Math.min(w,d)>.2)rect((b.min.x+b.max.x)/2,(b.min.z+b.max.z)/2,w,d,b.max.y)
 }
 }
 wallCache88.set(key,list);return list
}

function hotkeys91(){
 const labels={rideBtn:'B',leapBtn:'Space',can48:'P',perform:'E',directTracks:'T',pose74:'G',jet84:'Z',rod84:'R',ski84:'J',grab85:'Shift',sprint88:'Shift',reel84:'Space',toggle88:'N',throw88:'LMB',mapbtn:'M',bag74:'I',opts74:'O',interact:'F',near74:'Enter',man88:'H',eat83:'V'}
 for(const [id,key] of Object.entries(labels)){
  const b=$(id)
  if(!b)continue
  b.dataset.hot91=key
  if(key!=='LMB')b.setAttribute('aria-keyshortcuts',key)
 }
}
function runPose91(a,on){
 const mix=a.run91=on?Math.min(1,(a.run91||0)+delta*8):0
 if(!mix)return
 const phase=a.phase,step=Math.sin(phase),lift=Math.sin(phase*2)
 const blend=(x,y)=>x+(y-x)*mix
 const hip=.819+.061*lift
 a.torso.position.y=blend(a.torso.position.y,hip-.013)
 a.torso.rotation.x=blend(a.torso.rotation.x,.305+.048*Math.cos(phase*2))
 a.torso.rotation.y=blend(a.torso.rotation.y,.26*step)
 a.torso.rotation.z=.052*Math.cos(phase)*mix
 a.face.rotation.x=blend(a.face.rotation.x,-.20)
 for(let i=0;i<2;i++){
  const {leg,shin,foot}=a.legs[i],{arm,elbow}=a.arms[i]
  const side=i?1:-1,s=step*side,c=Math.cos(phase)*side
  const fold=Math.pow(Math.max(0,-c),1.4)
  const knee=.21+1.43*fold+.44*Math.max(0,-s)
  leg.position.y=blend(leg.position.y,hip)
  leg.rotation.x=blend(leg.rotation.x,.806*s-.32-.40*fold)
  shin.rotation.x=blend(shin.rotation.x,knee)
  foot.rotation.x=blend(foot.rotation.x,-leg.rotation.x-knee+.68*fold+.31*Math.max(s,0))
  arm.rotation.x=blend(arm.rotation.x,.03-.87*s)
  arm.rotation.z=side*.12*mix
  elbow.rotation.x=blend(elbow.rotation.x,-1.26-.27*s)
 }
}

// Signed phase stores the lead leg at takeoff, independent of later key releases.
function takeoff93(){
 if(!hero)return
 const moving=boardSpeed>5||stick.some(v=>Math.abs(v)>.14)||['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].some(k=>keysDown[k])
 hero.lead93=running88()&&moving?(Math.sin(hero.phase)>=0?1:-1):0
}
function flight93(){
 if(!hero?.lead93||ride||jet84||playing||place===3||swim84()||(!jumpY&&upV<=0))return 0
 return hero.lead93*clamp((5.2-upV)/10.4,.001,.99)
}
function stride93(a,running,flight,allowed){
 if(!allowed){a.run91=0;a.air93=0;a.land93=0;return}
 if(!flight){
  if(a.air93){
   a.land93=.135;a.phase=a.air93>0?Math.PI*.35:Math.PI*1.35
   a.air93=0
  }
  runPose91(a,running)
  if(a.land93>0){
   const dip=Math.sin(Math.PI*a.land93/.135)
   a.land93-=delta;a.torso.position.y-=.076*dip;a.torso.rotation.x+=.11*dip
   for(const {leg,shin,foot} of a.legs){
    leg.position.y-=.076*dip;leg.rotation.x-=.24*dip;shin.rotation.x+=.49*dip;foot.rotation.x-=.25*dip
   }
  }
  return
 }
 if(!a.air93)a.phase93=a.phase
 a.phase=a.phase93;a.air93=flight;a.run91=1
 runPose91(a,true)
 const u=Math.abs(flight),f=clamp(u*5.5,0,1),peak=Math.sin(Math.PI*u),down=clamp((u-.57)/.43,0,1)
 const mix=(p,q)=>p+(q-p)*f
 a.torso.rotation.x=mix(a.torso.rotation.x,.26-.15*peak+.09*down)
 a.torso.position.y=mix(a.torso.position.y,.831)
 a.face.rotation.x=mix(a.face.rotation.x,-.1)
 for(let i=0;i<2;i++){
  const front=i===(flight>0?0:1),{leg,shin,foot}=a.legs[i],{arm,elbow}=a.arms[i]
  leg.position.y=mix(leg.position.y,.844)
  leg.rotation.x=mix(leg.rotation.x,front?-.86-.56*peak+.52*down:.53-.47*down)
  shin.rotation.x=mix(shin.rotation.x,front?.78+.33*peak-.51*down:.84+.55*peak-.27*down)
  foot.rotation.x=mix(foot.rotation.x,front?.14:-.39)
  arm.rotation.x=mix(arm.rotation.x,(front?.84:-1.12)*(1-.56*down))
  arm.rotation.z=mix(arm.rotation.z,(i?1:-1)*(.19+.23*peak))
  elbow.rotation.x=mix(elbow.rotation.x,front?-.73:-1.29)
 }
}
