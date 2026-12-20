const away84=i=>i===15||i===16,area84=()=>away84(place)
let terrain84=null,level84,gateLock84=false,grade84=0
places[15]='RIO';places[16]='PATTAYA'
skies[15]=['#28aabb','#ffedae','#469e92'];skies[16]=['#281e4d','#ffb97b','#d28d65']
function travel84Legacy(){
 if(loading78||recording||recorder||running||playing||spray48)return toast(tr('먼저 작업을 종료해 줘','Finish your session first'))
 popup('JJ:AM  /  WORLD',[14,15,16,0].map((i,j)=>'<button class="dest84" onclick="trip84('+i+')"><b>'+['JJAM WORLD','RIO','PATTAYA',tr('테마월드','Theme World')][j]+'</b><small>'+tr(['중앙 광장','옥상 · 다운힐','해변 도로 · 낚시','마지막 도시'],['Main plaza','Rooftop · downhill','Beach road · fishing','Last city'])[j]+'</small></button>').join('')+'<p>'+tr('서쪽 터널 03 리우 · 04 파타야　/　제트팩은 점프를 길게 눌러 상승, 떼면 하강','West 03 Rio · 04 Pattaya / Jetpack: hold jump to climb, release to descend')+'</p>')
}
function trip84(i){
 if(!mapOpen(i))return toast(tr('준비 중인 지역이에요','Coming soon'))
 if(place===14)me.mainPosition79=[14,px,pz,yaw,pitch,heading]
 if(!i){const v=me.glowOrigin||[0,0,5,0,0,Math.PI];return enter(v[0],v)}
 if(onLand(place))me.glowOrigin=[place,px,pz,yaw,pitch,heading]
 enter(i,i===14?[14,0,20,0,.05,Math.PI]:null)
}
async function load84(i,spot){
 if(loading78)return
 loading78=true
 const old=place
 toast(places[i]+' …')
 let data
 try{data=await (i===15?assetRio84():assetBay84())}
 catch(e){console.error(e);if(!live)enter(0);toast(tr('지도 불러오기 실패','Map unavailable'));return}
 finally{loading78=false}
 if(old!==place||switched||playing||spray48||recording)return
 terrain84={...data,i}
 enter(i,spot)
}
function gates84(){
 for(const [id,z] of [[15,-39],[16,39]]){
 const c=id===15?'#9bff52':'#61ffeb',accent=id===15?'#ffdc42':'#ff769f'
 const gate=group(base,-94.25,0,z);gate.rotation.y=Math.PI/2
 const cv=document.createElement('canvas');cv.width=1536;cv.height=200
 const g=cv.getContext('2d'),grad=g.createLinearGradient(0,0,0,200)
 grad.addColorStop(0,id===15?'#084647':'#381a5a');grad.addColorStop(1,'#16142b');g.fillStyle=grad;g.fillRect(0,0,1536,200)
 g.fillStyle=c;g.textAlign='center';g.font='italic 900 148px sans-serif';g.fillText(places[id],768,150)
 for(const x of [212,1324]){
 g.fillStyle=accent;g.beginPath();g.arc(x,100,71,0,Math.PI*2);g.fill()
 g.strokeStyle='#191639';g.lineWidth=15
 for(let k=0;k<3;k++){g.beginPath();for(let u=-95;u<=95;u+=2)g.lineTo(x+u,106+k*24+(id===15?-65+Math.abs(u%75)*1.2:10*Math.sin(u/21)));g.stroke()}
 }
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace
 const m=new T.Mesh(new T.PlaneGeometry(20.9,2.35),new T.MeshBasicMaterial({map:tex}));m.userData.temp=true;m.position.y=4.77;gate.add(m)
 for(let j=0;j<4;j++)for(const d of [-1,1])box(gate,d*(8.65-j*.34),1.83,j*.66,.19,3.66,.24,'!'+(j%2?accent:c))
 for(let j=-3;j<=3;j++)for(let k=0;k<3;k++)box(gate,j*2,.055,1+k*1.4,1.5,.034,.09,'!'+(k%2?accent:c))
 roomSpot(-91.6,z,places[id],()=>trip84(id))
 }
}
function portal84(){
 if(loading78||spray48||playing||!live||$('modal').open||jumpY>3)return false
 if(place===14&&px< -91&&Math.abs(Math.abs(pz)-39)<7.8){trip84(pz<0?15:16);return true}
 return false
}
function build84(dome){
 const a=terrain84
 a.root.children.forEach(m=>m.userData.temp=true)
 base.add(a.root)
 continent={parts:new Map([[place,{root:a.root,spots}]]),dome}
 scene.fog.density=.005
 const [x,z]=a.spawn,X=place===15?x-4:x+2,Z=place===15?z-4:z+4,y=a.height(X,Z)
 const g=group(base,X,y,Z)
 for(const side of [-1,1])box(g,side*1.8,1.9,0,.14,3.8,.22,'!#77ffda')
 sign(X,y+3.8,Z+.12,'JJ:AM WORLD',4,.82);sign(X,y+3.8,Z-.12,'JJ:AM WORLD',4,.82,false)
 roomSpot(X,Z,'JJ:AM WORLD',()=>enter(14,[14,-86,place===15?-39:39,-Math.PI/2,0,Math.PI/2]))
 if(wallsReady()){parkGuests97();rebuildDots();wallState.scan=null;wallState.district=-1;wallTick()}else restorePaint()
 resize3()
}
function elevation84(x,z){return terrain84.height(x,z,level84==null?undefined:level84+jumpY)}
function step84(nx,nz){
 if(slide)return [nx,nz]
 const n=Math.ceil(Math.hypot(nx-px,nz-pz)/.15)
 let x=px,z=pz,h=level84
 for(let k=0;k<n;k++){
 const X=x+(nx-px)/n,Z=z+(nz-pz)/n,y=(place===15&&jumpY?level84:h)+jumpY
 const ok=(u,v)=>!terrain84.blocked(u,v,y)&&(!ski84||terrain84.water(u,v))
 if(ok(X,Z)){x=X;z=Z}else if(ok(X,z))x=X;else if(ok(x,Z))z=Z
 h=terrain84.height(x,z,y)
 }
 return [x,z]
}
function gradeSpeed84(dt,slope){
 // 41 · ramp momentum: steeper slopes count up to ~±1.25 (previously >=0.58 was zeroed out)
 const target=clamp(slope/.32,-1.55,1.55)
 grade84=clamp(grade84+dt*(target*(target>0&&holdJump!==null?15:8.2)-grade84*(Math.abs(target)<.04?1.8:.64)),-5.6,holdJump!==null?13:9.5)
 return Math.max(slope<-.15?1.1:3,boardSpeed+grade84)
}
function nextRail84(s){
 const r=s.track78,p=r.s===0?r.a:r.b
 let best=place===15?-Infinity:.6,next
 for(const [a,b] of terrain84.rails)for(const dir of [1,-1]){
 const q=dir===1?a:b
 if(Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])>.16)continue
 let u=b[0]-a[0],v=b[2]-a[2],l=Math.hypot(u,v)
 if(l<.01)continue
 u/=l;v/=l
 const dot=(u*r.u+v*r.v)*s.dir*dir
 let score=dot
 if(place===15){
 if(dot<-.96)continue
 const side=clamp(stick[0]+(keysDown.d||keysDown.arrowright?1:0)-(keysDown.a||keysDown.arrowleft?1:0),-1,1)
 const turn=(r.u*v-r.v*u)*s.dir*dir
 const down=clamp((a[1]-b[1])*dir/l,-.6,.6)
 score=dot+down*.39+side*turn*1.42
 }
 if(score>best){best=score;next={dir,track78:{a,b,u,v,l,s:dir===1?0:l}}}
 }
 if(next)Object.assign(s,next)
 return !!next
}
