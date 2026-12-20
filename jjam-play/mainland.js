// World positions wrap once around the mainland. Rendering uses a floating origin
// so local physics, recorded locations and precision remain the same on every lap.
const span=86,loopLength=routeLine.length*span
const onLand=i=>routeLine.includes(i)
const worldX=(i,x)=>routeLine.indexOf(i)*span+x
const wrappedDX=x=>x-loopLength*Math.round(x/loopLength)
const offsetX=(i,from=place)=>wrappedDX(worldX(i,0)-worldX(from,0))
const atmospheres=[
 ['#10132f','#a96372','#314841'],['#64b6e7','#ffe4c2','#637174'],['#579cbb','#ffdaa3','#749956'],['#030312','#0f1031','#3c4c6a']
]
const skyAt=i=>atmospheres[i]||skies[i]
let continent=null
function useChunk(a){
 ;({place,base,train,walkers,spots,players,animal,fish,obstacles,wild,lightsFX}=a)
}
function newChunk(i,root){
 place=i;scene=root;base=group(root);train=fish=null
 walkers=[];spots=[];players=[];animal=[];obstacles=[];wild=[];lightsFX=[];seed=835+i
 drawDistrict(i,skyAt(i)[2],i===0)
 const terrain=base
 const crowd=group(root);skipHidden81(crowd);scene=crowd
 populate()
 for(let a of spots)if(a.a)a.a.o.visible=false
 for(let a of walkers){a.o.visible=false;if(a.dog)a.dog.visible=false}
 // Instanced terrain is now part of root. Release the individual source objects.
 terrain.clear()
 return {root,crowd,place,base:terrain,train,walkers,spots,players,animal,fish,obstacles,wild,lightsFX}
}
function buildLand(dome,sun){
 const current=place,world=scene
 const parts=new Map(),hemi=world.children.find(a=>a.isHemisphereLight)
 for(let i of routeLine){
 let root=group(world);skipHidden81(root);root.name=places[i]
 parts.set(i,newChunk(i,root))
 }
 scene=world;useChunk(parts.get(current))
 continent={parts,world,dome,sun,hemi};streetMural()
 if(wallsReady()){
 parkGuests97();rebuildDots();wallState.scan=null;wallState.district=-1;wallTick()
 }else restorePaint()
 world.fog.density=.0165
 orientWorld()
}
function orientWorld(){
 for(let [i,a] of continent.parts)a.root.position.x=offsetX(i)
}
const blendA=new T.Color(),blendB=new T.Color()
function skyBlend(k,a,b,t){return blendA.set(skyAt(a)[k]).lerp(blendB.set(skyAt(b)[k]),t)}
function landFrame(t){if(place===14)return frame78(t)
 if(!continent||!onLand(place))return
 const {parts,dome,hemi,sun}=continent
 const toward=nextZone(px<0?-1:1),d=clamp((Math.abs(px)-12)/62,0,.5),u=d*d*(3-2*d)
 const night=i=>i===0||i===4||i===10?1:0
 const v=night(place)*(1-u)+night(toward)*u
 dome.position.x=px
 dome.material.uniforms.hi.value.copy(skyBlend(0,place,toward,u))
 let haze=skyBlend(1,place,toward,u)
 dome.material.uniforms.low.value.copy(haze);scene.fog.color.copy(haze)
 hemi.intensity=(1.94-.72*v)*(1-wet*.42);sun.intensity=(2.21-.28*v)*(1-wet*.42)
 hemi.color.set(0xfff3dd).lerp(blendB.set(0xffc9de),v)
 sun.color.set(0xffdfad).lerp(blendB.set(0xffb473),v)
 for(let [i,a] of parts){
 const dx=a.root.position.x,dist=Math.abs(dx-px)
 a.root.visible=dist<161
 if(!a.root.visible)continue
 if(a.train)a.train.position.x=(t*6)%134-90
 a.crowd.visible=dist<67
 if(i===place)continue
 if(a.crowd.visible){
 for(let s of a.spots)if(s.a){
 const visible=Math.hypot(s.x+dx-px,s.z-pz)<20
 s.a.o.visible=visible
 if(visible)animate(s.a,0,t,.43+.32*Math.sin(t*7))
 }
 for(let w of a.walkers){
 const pos=w.o.position
 w.o.visible=Math.hypot(pos.x+dx-px,pos.z-pz)<15
 if(w.dog)w.dog.visible=w.o.visible
 if(w.o.visible)animate(w,0,t)
 }
 }
 }
}
function crossLand(dir,x,z){
 leaveWall()
 const next=nextZone(dir),shift=dir*span
 useChunk(continent.parts.get(next));orientWorld()
 px=x-shift;pz=z
 if(path)path.x-=shift
 if(runLine.air)runLine.air.x-=shift
 runLine.passes.clear()
 if(pet)pet.position.x-=shift
 for(let a of peers.values()){
 a.x-=shift;if(a.frames83)for(const f of a.frames83)f.x-=shift;a.m.o.position.x-=shift;if(a.pet)a.pet.position.x-=shift
 }

 near=null;petQuest=0;fishTime=0
 if(activeBus)quietBand()
 if(rainFX)rainFX.visible=false
 rememberSpot(true)
 const label=$('districtName')
 label.textContent=places[next]
 label.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,offset:.14,transform:'translateY(0)'},{opacity:1,offset:.69},{opacity:0}],{duration:2450})
}
function acrossTo(i,x=0,z=3){
 const off=wrappedDX(worldX(i,x)-worldX(place,px))
 navigate(px+off,z,places[i])
 if(unlocked('board')&&!ride&&(i===5||Math.abs(off)>48))rideToggle(true)
 if(Math.abs(off)>7)path.via=true
 if(Math.abs(off)>2){yaw=off>0?-Math.PI/2:Math.PI/2;pitch=.08}
}
function overview(){
 const wrap=document.createElement('div')
 wrap.id='worldStrip'
 const header=document.createElement('header')
 header.textContent=tr('지상 전체 지도 · 서로 이어진 순환로','WORLD MAP · One continuous loop')
 wrap.append(header)
 const row=document.createElement('div');wrap.append(row)
 const localNames=tr(['뉴욕','도쿄','치앙마이','','서울','무인도','호주','몽골','','','베를린'],places)
 for(let i of routeLine){
 const b=document.createElement('button')
 b.style.setProperty('--zone',skyAt(i)[0]);b.style.setProperty('--horizon',skyAt(i)[1])
 b.className=i===place?'here':''
 b.title=places[i]
 b.innerHTML='<b>'+localNames[i]+'</b><small>'+(i===place?tr('현재 위치','Here'):Math.round(Math.abs(wrappedDX(worldX(i,0)-worldX(place,px))))+' m')+'</small>'
 if(i===place){let marker=document.createElement('i');marker.style.left=clamp((px+43)/86*100,3,97)+'%';b.append(marker)}
 b.onclick=()=>acrossTo(i);row.append(b)
 }
 const hint=document.createElement('small')
 hint.textContent=tr('지역을 누르면 길을 따라 이동해. 베를린과 뉴욕도 이어져 있어.','Tap a district to ride there. Berlin loops back to New York.')
 wrap.append(hint)
 $('map').before(wrap)
 row.scrollLeft=row.querySelector('.here').offsetLeft-row.offsetLeft-row.clientWidth/2+31
 if(place===2)hint.textContent=tr('오른쪽 선착장에서 보드로 바다를 건너면 무인도야.','Ride east across the water to Ember Island.')
}

const hoverLift=t=>.55+.052*Math.sin(3*t)
const isDoor=s=>s.type==='shop'||s.type==='lp'||s.type==='room'&&(area84()||place===14||onLand(place)||s.n==='EXIT'||s.n.startsWith('DJ MISO'))
let lastDoor=null
function approachDoor(speed){
 if(lastDoor&&(!spots.includes(lastDoor)||distance(lastDoor)>2.35))lastDoor=null
 if(place===14&&ramp(px,pz)+jumpY>4)return false
 if(!speed||playing||jumpY>.08||slide||$('modal').open||place===3)return false
 let s=spots.find(s=>isDoor(s)&&distance(s)<1.27)
 if(!s||s===lastDoor||path&&Math.hypot(path.x-s.x,path.z-s.z)>1.5)return false
 near=s;talk();return true
}
function doorRoute(s){
 navigate(s.x,s.z+(s.z<0?.75:-.75),s.n)
 Object.assign(path,{via:onLand(place)&&Math.abs(px-s.x)>4,shop:true,startYaw:yaw,startPitch:pitch})
}
function atlas(){
 overview();roadMap()
 let c=$('map'),scroll=document.createElement('div')
 scroll.className='atlasScroll';c.before(scroll);scroll.append(c)
 const w=344,h=192
 c.width=2*w*8;c.height=2*h;c.style.width=w*8+'px'
 const g=c.getContext('2d');g.scale(2,2)
 let pins=[],X=(i,x)=>worldX(i,x)*4+w/2,Y=z=>105+z*5
 function dot(x,y,r,col){g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
 g.fillStyle='#174465';g.fillRect(0,0,w*8,h)
 for(let [j,i] of routeLine.entries()){
 let l=w*j,pad=i===5?56:0
 g.fillStyle=['#28354a','#303e55','#27544a','','#3b305b','#927142','#764636','#476139'][i]||'#4b3546';g.fillRect(l+pad,8,w-pad*2,h)
 g.fillStyle='#ffffff0e'
 for(let k=0;k<27;k++)g.fillRect(l+pad+5+k%9*(w-pad*2)/9,37+Math.floor(k/9)*31,18,22)
 g.fillStyle=i===5?'#fff2bf':'#febb75';g.fillRect(l+pad,118,w-2*pad,4)
 g.fillStyle="#98ffe9";g.font="bold 10px Arial";g.textAlign="left";g.fillText("↗ "+places[tunnels[i]],X(i,-8),Y(-16)+16)
 if(i===5)for(let k=0;k<10;k++){g.fillStyle='#8ae9ed';g.fillRect(l+k*6,119,3,2);g.fillRect(l+w-56+k*6,119,3,2)}
 g.textAlign='center';g.fillStyle='#ffdda1';g.font='bold 12px Arial';g.fillText(places[i].toUpperCase(),l+w/2,25)
 for(let s of continent.parts.get(i).spots){
 let x=X(i,s.x),y=Y(s.z),shop=isDoor(s),col=shop?'#ffba69':'#f4efe4'
 let name=s.type==='lp'?'LP':s.n.startsWith('✂')?'✂':s.n.includes('PAW')?'PAW':s.type==='shop'?tr('상점','Shop'):s.n
 const giver=giverInCity(s,i)
 if(giver){col='#ffe156';name=(questActive()?'◆ ':'! ')+name;dot(x,y,9,col)}
 dot(x,y,6,'#18202c');dot(x,y,4,col)
 g.font='bold 10px Arial';g.lineWidth=3;g.strokeStyle='#17212a';g.strokeText(name,x,y<43?y+17:y-9);g.fillStyle=col;g.fillText(name,x,y<43?y+17:y-9)
 const go=()=>{
 if(i===place&&shop)return doorRoute(s)
 acrossTo(i,s.x,s.z+(s.z>6?-1:1)*(shop?.75:1.8))
 }
 pins.push({x,y,go})
 if(i===place){let b=document.createElement('button');b.textContent=s.n;if(shop)b.className='accent';b.onclick=go;$('pins').append(b)}
 }
 }
 for(let a of peers.values())dot((X(place,a.x)+8*w)%(8*w),Y(a.z),4,'#b598ff')
 let x=X(place,px),y=Y(pz)
 dot(x,y,14,'#70ffdf38');dot(x,y,8,'#122331');dot(x,y,5,'#70ffdf')
 scroll.scrollLeft=x-scroll.clientWidth/2
 c.onclick=e=>{
 let r=c.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top
 const p=pins.find(a=>Math.hypot(a.x-x,a.y-y)<17)
 if(p)return p.go()
 acrossTo(routeLine[Math.min(7,Math.floor(x/w))],(x%w-w/2)/4,clampZ((y-105)/5))
 }
}
