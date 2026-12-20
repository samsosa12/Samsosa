const winter88=()=>live&&christmas83&&place===14
let arena88=null
function down88(){return winter88()&&arena88?.down>performance.now()}
function snowGround88(tint){
 tint.onBeforeCompile=s=>{
 s.vertexShader='varying vec3 snowWorld;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
 vec4 snowPos=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 snowPos=instanceMatrix*snowPos;
 #endif
 snowWorld=(modelMatrix*snowPos).xyz;`)
 s.fragmentShader='varying vec3 snowWorld;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec3 axis=cross(dFdx(snowWorld),dFdy(snowWorld));
 float flatness=abs(axis.y)/max(length(axis),0.00000001);
 float blanket=smoothstep(.64,.97,flatness)*smoothstep(-.42,-.04,snowWorld.y);
 float frost=.47+.05*sin(snowWorld.x*1.7+sin(snowWorld.z*.83))+.028*cos(snowWorld.z*4.);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.64,.79,1.)*frost+.13*diffuseColor.rgb,blanket*.93);`)
 }
}
function village88(){
 arena88={active:false,k:0,d:0,chain:0,hits:0,down:0,safe:0,hit:0,charge:0,release:0,events:[],seen:new Set(),balls:[],men:new Set(),query:0,log:[],root:base}
 for(const [x,z] of [[-39,29],[41,29],[-43,-32],[41,-34]]){
 const o=group(base,x,height78(x,z),z)
 const dir=z>0?Math.PI:0;o.rotation.y=dir
 for(let i=0;i<7;i++){
 const r=3.25*Math.cos(i*.21),n=Math.ceil(r*6.1)
 for(let j=0;j<n;j++){
 const a=(j+i%2*.5)*Math.PI*2/n,X=r*Math.sin(a),Z=r*Math.cos(a)
 if(i<5&&Z>0&&Math.abs(X)<1.14)continue
 box(o,X,.245+i*.48,Z,2*Math.PI*r/n+.013,.475,.64,(i+j)%3?'#c7ddee':'#adcadd').rotation.y=a
 if(i===0)obstacles.push([x+X*Math.cos(dir),z+Z*Math.cos(dir),.58,3.34,'solid'])
 }
 }
 ball(o,0,3.32,0,1.49,.39,1.49,'#cbdff5')
 cyl(o,0,.045,0,2.92,.08,2.92,'#87aece')
 for(let d of [-1,1]){box(o,d*1.23,1,3.08,.43,2,1.39,'#b4d0ed');ball(o,d*1.23,2.11,3.56,.145,.17,.13,'!#ffcc77')}
 box(o,0,2.4,3.12,2.87,.46,1.4,'#d9eafa')
 box(o,0,.45,-2.38,2.32,.82,.65,'#92b9d8')
 for(let d of [-1,1])ball(o,d*.78,.98,-2.37,.24,.23,.21,'!#ffd092')
 optimize(o,base)
 }
}
function spawnMan88(st,id,x,z){
 if(st!==arena88||!winter88()||st.men.has(id))return
 st.men.add(id)
 const o=group(base,x,height78(x,z),z)
 for(const [y,r] of [[.52,.65],[1.22,.52],[1.87,.433]])ball(o,0,y,0,r,r,r,'#e5f1ff')
 for(const s of [-1,1]){
 ball(o,s*.145,1.94,.397,.043,.048,.044,dark)
 link(o,[s*.32,1.32,0],[s*.99,1.61,0],.04,'#643826')
 link(o,[s*.76,1.5,0],[s*.79,1.7,0],.031,'#643826')
 }
 mesh(o,cone,0,1.823,.515,.087,.32,.088,'#f68d38').rotation.x=Math.PI/2
 cyl(o,0,1.562,0,.45,.14,.45,'#b83954')
 cyl(o,0,2.197,0,.46,.068,.46,dark);cyl(o,0,2.36,0,.286,.3,.286,dark)
 for(let j=0;j<3;j++)ball(o,0,1.34-.14*j,.506,.044,.044,.044,dark)
 // Share a draw call per material and geometry across the plaza.
 st.batches??=new Map()
 o.updateMatrix()
 const sets=new Map()
 for(const m of o.children){
  const key=m.geometry.uuid+m.material.uuid
  if(!sets.has(key))sets.set(key,[])
  sets.get(key).push(m)
 }
 for(const [key,parts] of sets){
  let batch=st.batches.get(key)
  if(!batch){
   batch=new T.InstancedMesh(parts[0].geometry,parts[0].material,parts.length*100)
   batch.count=0;base.add(batch);st.batches.set(key,batch)
  }
  for(const m of parts){
   m.updateMatrix()
   batch.setMatrixAt(batch.count++,m.matrix.clone().premultiply(o.matrix))
  }
  batch.instanceMatrix.needsUpdate=true;batch.boundingSphere=null
 }
 base.remove(o)
 obstacles.push([x,z,.74,2.42,'solid'])
}
async function men88(build=false){
 const st=arena88
 if(!winter88()||!st||st.wait)return
 const x=Math.round((px-Math.sin(yaw)*2.5)*10)/10,z=Math.round((pz-Math.cos(yaw)*2.5)*10)/10
 if(build&&(jumpY||ride||jet84||down88()||height78(x,z)>.1||Math.abs(x)>94||Math.abs(z)>85||Math.hypot(x,z)<6||obstacles.some(a=>clearance(a,x,z)<1.4)||spots.some(s=>Math.hypot(x-s.x,z-s.z)<3)))return toast(tr('앞쪽에 빈 눈밭이 필요해','Face an open patch of snow'))
 st.wait=true;st.query=performance.now()+15000
 try{
 const rows=await api('winter88',build?{x,z}:{})
 if(st!==arena88||!winter88())return
 for(const row of rows)spawnMan88(st,row.id,+row.x,+row.z)
 if(build)toast(tr('눈사람 완성! 스프레이로 꾸며 봐','Snowman ready! Try your spray'))
 }catch{if(build)toast(tr('다른 빈 곳에서 잠시 후 다시 시도해 줘','Try another open spot shortly'))}
 finally{st.wait=false}
}
function toggleSnow88(e){
 const s=arena88
 if(!winter88()||!s)return
 if(!s.active&&(ride||jet84||playing||spray48||jumpY))return toast(tr('걸어다닐 때 시작할 수 있어','Start while on foot'))
 if(down88())return
 s.active=!s.active;s.charge=0;s.down=s.safe=s.hits=0
 if(s.active){if(e?.isTrusted)wake();if(e?.code==="KeyN"||e?.pointerType==="mouse"||(!e?.pointerType&&e&&matchMedia("(pointer:fine)").matches))lockMouse90();heading=yaw+Math.PI;s.k=s.d=s.chain=0;s.round=Date.now();seated83=false;gesture='';toast(tr('눈싸움 · 꾹 누르고 떼면 던져! 머리 1회 · 몸 2회','Snow fight · Hold and release · Head 1 / Body 2'))}
 else{
  s.round=0
  if(e?.code!=='KeyN'&&document.pointerLockElement===stage)freeCursor()
 }
 expedite89()
}
function snowPacket88(){
 const s=arena88
 if(!winter88()||!s)return
 const t=performance.now()
 s.events=s.events.filter(e=>e.until>t)
 return {r:s.round||0,k:s.k,d:s.d,c:s.chain,h:s.hits,q:!!s.charge,down:Math.max(0,s.down-t),safe:Math.max(0,s.safe-t),events:s.events.slice(-6).map(e=>e.data)}
}
function sendSnow88(data){
 data.id=Date.now().toString(36)+Math.random().toString(36).slice(2,6)
 arena88.events.push({data,until:performance.now()+2800});expedite89()
}
function feed88(killer,victim){
 const s=arena88,t=performance.now()
 s.log.push({t,txt:killer+'  ❄  '+victim});s.log=s.log.slice(-3)
}
function seenSnow88(a,p){
 if(!winter88()||!arena88||!p)return
 const s=arena88,t=performance.now()
 a.snow88={active:!!p.r,round:p.r,k:p.k|0,d:p.d|0,chain:p.c|0,charge:!!p.q,down:t+clamp(p.down||0,0,1700),safe:t+clamp(p.safe||0,0,3800),hit:a.snow88?.hit||0}
 if(!Array.isArray(p.events))return
 for(const e of p.events.slice(-6)){
 if(!e||typeof e.id!=='string'||s.seen.has(e.id))continue
 s.seen.add(e.id)
 if(s.seen.size>512)s.seen.delete(s.seen.values().next().value)
 if(e.ko){
 const name=String(e.ko).slice(0,16);feed88(name,a.p.name)
 if(name===me.name&&s.active&&s.round===e.r){s.k++;s.chain++;toast(s.chain>1?'❄ '+s.chain+' STREAK':'❄ KO')}
 continue
 }
 if(!Array.isArray(e.end)||e.end.length!==3||!e.end.every(Number.isFinite))continue
 const end=new v3(...e.end)
 if(end.distanceTo(a.m.o.position)>46)continue
 const start=Array.isArray(e.start)&&e.start.length===3&&e.start.every(Number.isFinite)?new v3(...e.start):a.m.o.position.clone().add(new v3(0,1.44,0))
 if(start.distanceTo(end)>43)continue
 const npc=Number.isInteger(e.npc)&&e.npc>=0?snowTargets94()[e.npc]:null
 ballFlight88(start,end,clamp(jamNow()-e.at||0,0,400),e.to||npc?2:e.surface?1:0,false,npc)
 if(e.to!==me.name||end.distanceTo(new v3(px,ramp(px,pz)+jumpY+1,pz))>5||s.safe>t)continue
 s.hit=t
 if(!s.active||!p.r||s.round!==e.r)continue
 s.hits+=e.head?2:1
 if(s.hits<2){toast(tr('❄ 한 번 더 맞으면 쓰러져','❄ One hit left'));continue}
 s.hits=0;s.chain=0;s.d++;s.down=t+1450;s.safe=s.down+2000;s.charge=0
 resetMove();feed88(a.p.name,me.name);sendSnow88({ko:a.p.name,r:p.r})
 }
}
function ballFlight88(from,to,age=0,impact=0,local=false,npc=null){
 if(arena88.balls.length>=28)return
 const o=group(scene,...from.toArray())
 ball(o,0,0,0,.172,.172,.172,'!#65caff')
 ball(o,0,.033,0,.165,.165,.165,'!#ffffff')
 const tail=Array.from({length:6},(_,i)=>{
 const r=.12-.016*i
 return ball(scene,...from.toArray(),r,r,r,i%2?'!#7aeaff':'!#f9ffff')
 })
 const len=clamp(165+from.distanceTo(to)*13,210,625)
 arena88.balls.push({o,tail,from,to,impact,local,npc,t:performance.now()-Math.min(age,len*.68),len})
}
function scoop88(e){
 const s=arena88
 if(!winter88()||!s?.active||down88()||s.charge||$('modal').open||!$('quickform').hidden||e.button!==0)return
 if(e.pointerType==='touch'&&e.currentTarget===stage)return
 e.preventDefault();e.stopImmediatePropagation()
 if(e.pointerType==='mouse'&&e.currentTarget===stage)lockMouse90()
 s.charge=performance.now();s.pointer=e.pointerId
 if(!document.pointerLockElement)try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}
}
function toss88(e){
 const s=arena88
 if(!winter88()||!s?.charge||e.pointerId!==s.pointer)return
 const t=performance.now(),power=clamp((t-s.charge)/580,0,1)
 s.charge=0
 if(down88()||!s.active||$('modal').open)return
 s.release=t
 const ray=new T.Raycaster();ray.setFromCamera({x:0,y:0},cam)
 ray.near=cam.position.distanceTo(hero.o.position.clone().add(new v3(0,1.32,0)))+.08
 ray.far=ray.near+9+power*28
 const cover=base.children.filter(m=>m.isInstancedMesh&&!m.userData.ink&&m.visible)
 const hits=ray.intersectObjects(cover,false)
 let distance=hits[0]?.distance??ray.far,target=null,head=false
 const npcs=snowTargets94()
 for(const a of [...peers.values(),...npcs.map((o,npc)=>({m:{o},npc}))]){
 if(!a.m.o?.visible)continue
 for(const [y,r] of [[1.71,.34],[1.20,.42],[.76,.39],[.34,.34]]){
 const center=a.m.o.position.clone().add(new v3(0,y*a.m.o.scale.y,0)),pt=ray.ray.intersectSphere(new T.Sphere(center,r),new v3())
 if(!pt)continue
 const d=pt.distanceTo(ray.ray.origin)
 if(d>=ray.near-.3&&d<distance){distance=d;target=a;head=y>1.5}
 }
 }
 const end=ray.ray.at(distance,new v3())
 // All visible samples, including the trail, follow the exact sight ray.
 const from=ray.ray.at(Math.min(ray.near,distance-.01),new v3())
 const surface=!target&&hits.length>0
 if(typeof bell16==='function')bell16('throw',target?1:0,power)
 ballFlight88(from,end,0,target?2:surface?1:0,true,npcs[target?.npc])
 if(target?.snow88)target.snow88.hit=t
 sendSnow88({surface,npc:target?.npc,start:from.toArray(),at:jamNow(),end:end.toArray(),head,to:target?.p?.name,r:target?.snow88?.round})
}
function score88(s){
 return s?.active?'  ❄ '+s.k+'K '+s.d+'D'+(s.chain>1?' ×'+s.chain:''):''
}
function winterPose88(a,s){
 if(!s)return
 const t=performance.now(),arm=a.arms[1].arm
 if(!a.hand88&&s.charge)a.hand88=ball(a.arms[1].elbow,0,-.414,.05,.143,.143,.143,'!#f3fbff')
 if(a.hand88)a.hand88.visible=!!s.charge
 if(s.down>t){
 const f=clamp(Math.min((1450-s.down+t)/270,(s.down-t)/360),0,1)
 a.o.rotation.x=-f*1.53;a.o.position.y+=.25*f
 a.arms.forEach(({arm},i)=>arm.rotation.z=(i?1:-1)*.91)
 }else if(s.safe>t){
 if(!a.aura88){
 a.aura88=group(a.o)
 for(let j=0;j<9;j++)mesh(a.aura88,gemGeo,.5*Math.cos(j*2),.14+.224*j,.49*Math.sin(j*2),.055,.104,.055,'!#94ffed')
 }
 a.aura88.visible=Math.floor(t/105)%2===0;a.aura88.rotation.y=t*.006
 }else if(s.charge){
 const u=a===hero?clamp((t-s.charge)/410,0,1):1
 a.torso.position.y-=.42*(1-u);a.torso.rotation.x=.98*(1-u)
 arm.rotation.x=-.63-1.85*u;a.arms[1].elbow.rotation.x=-.58
 for(const {leg,shin} of a.legs){leg.rotation.x=-1*(1-u);shin.rotation.x=1.78*(1-u)}
 }else if(t-s.release<310)arm.rotation.x=-2.63+(t-s.release)*.006
 else if(s.hit&&t-s.hit<360)a.torso.rotation.x=-.4*Math.sin(Math.PI*(t-s.hit)/360)
 if(a.aura88&&s.safe<=t)a.aura88.visible=false
}
function snowFrame88(){
 const s=arena88,ok=winter88()&&!!s,t=performance.now()
 if(!ok&&s){arena88=null}
 const show=live&&!playing&&!spray48&&!$('modal').open&&$('quickform').hidden
 const walk=show&&!ride&&!jet84&&!swim84()&&!cast84&&(area84()||onLand(place)||place===14)
 $('sprint88').hidden=!walk
 $('snowUI88').hidden=!ok||!walk
 if(!ok)return
 if(!walk){s.charge=0;if(ride||jet84||playing||spray48){s.active=false;s.round=0}}
 if(t>s.query&&key)men88()
 if(s.build){
 const frac=(t-s.build)/1050
 if(frac>=1){s.build=0;men88(true)}
 else{hero.torso.rotation.x=.82;hero.arms.forEach(({arm},i)=>arm.rotation.x=-.74+.32*Math.sin(frac*17+i))}
 }
 winterPose88(hero,s)
 for(let i=s.balls.length-1;i>=0;i--){
 const b=s.balls[i],u=clamp((t-b.t)/b.len,0,1)
 b.o.position.lerpVectors(b.from,b.to,u)
 for(let j=0;j<b.tail.length;j++){
 const f=clamp(u-(j+1)*12/b.len,0,1),o=b.tail[j]
 o.position.lerpVectors(b.from,b.to,f)
 }
 if(u>=1){if(b.impact)burst92(s,b,t);b.o.removeFromParent();for(const p of b.tail)p.removeFromParent();s.balls.splice(i,1)}
 }
 dust92(s,t)
 if(s.marker89&&t>=s.marker89){s.marker89=0;$('aim88').style.borderColor=''}
 $('snowUI88').classList.toggle('battle',s.active)
 $('toggle88').textContent=s.active?'❄ OFF':tr('❄ 눈싸움','❄ Fight')
 $('snowScore88').textContent=s.active?score88(s)+(s.down>t?' KO':s.safe>t?' ✧':s.hits?' ♥':' ♥♥'):''
 $('log88').textContent=s.log.filter(l=>t-l.t<4700).map(l=>l.txt).join('\n')
 $('aim88').style.transform='translate(-50%,-50%) scale('+(s.charge?1+Math.min(1,(t-s.charge)/570):1)+')'
}
function setup88(){
 document.body.insertAdjacentHTML('beforeend','<div id=snowUI88 hidden><section><button id=toggle88>❄</button><button id=man88>☃ ＋</button><button id=throw88>❄</button></section><div id=aim88></div><div id=scoreBox88><b id=snowScore88></b><div id=log88></div></div></div><button id=sprint88 hidden>⇈</button>')
 $('toggle88').onclick=toggleSnow88
 $('toggle88').title=tr('N 눈싸움 켜기/끄기 · Tab 마우스 전환','N snow fight · Tab cursor')
 $('man88').onclick=()=>{if(winter88()&&!arena88.build&&!arena88.wait)arena88.build=performance.now()}
 $('man88').title=tr('앞에 눈사람 만들기','Build a snowman')
 $('throw88').onpointerdown=scoop88
 // r9 · mobile run: tap toggles ON/OFF (stays on while you use the same thumb to jump)
 const syncRun88=()=>{const b=$('sprint88');if(!b)return;b.classList.toggle('on',runTouch88);b.setAttribute('aria-pressed',String(runTouch88));b.title=runTouch88?tr('달리기 ON · 탭하면 끄기','Run ON · tap to stop'):tr('달리기 · 탭하면 유지','Run · tap to toggle');b.setAttribute('aria-label',b.title)}
 $('sprint88').onpointerdown=e=>{e.preventDefault();runTouch88=!runTouch88;syncRun88()}
 $('sprint88').title=tr('달리기 · 탭하면 유지','Run · tap to toggle');$('sprint88').setAttribute('aria-label',$('sprint88').title)
 stage.addEventListener('pointerdown',scoop88,true)
 stage.addEventListener('click',e=>{if(winter88()&&arena88?.active)e.stopImmediatePropagation()},true)
 window.addEventListener('pointermove',e=>{
  if(!arena88?.charge||arena88.pointer!==e.pointerId||e.pointerType!=='mouse'||document.pointerLockElement||inspection||!winter88())return
  yaw-=e.movementX*.004*(prefs.mouse79??1)
  pitch=clamp(pitch+e.movementY*.003*(prefs.mouse79??1),-1.33,1.29)
  heading=yaw+Math.PI
 },true)
 window.addEventListener('pointerup',toss88,true)
 window.addEventListener('pointercancel',e=>{if(e.pointerId===arena88?.pointer&&arena88)arena88.charge=0})
 window.addEventListener('blur',()=>{if(arena88)arena88.charge=0})
}
if(document.body.nodeType===1){setup88();hotkeys91()}

// Cache both impacts per audio context. The soft tail is common to both.
function crunch92(s,person,p){
 if(!ac||ac.state!=='running'||!prefs.env)return
 const distance=p.distanceTo(new v3(px,ramp(px,pz)+jumpY+1.4,pz))
 if(distance>42)return
 if(s.audio92!==ac){s.audio92=ac;s.samples92=[]}
 const k=person?1:0
 if(!s.samples92[k]){
  const sr=ac.sampleRate,b=s.samples92[k]=ac.createBuffer(1,Math.ceil(sr*.32),sr)
  const data=b.getChannelData(0)
  let soft=0,bass=0,last=0
  for(let i=0;i<data.length;i++){
   const t=i/sr,n=2*Math.random()-1
   soft+=.24*(n-soft);bass+=.035*(n-bass)
   const hit=person?(.64*Math.sin(6.283*(99*t+1.15*(1-Math.exp(-48*t))))+bass*1.1+soft*.32)*Math.exp(-25*t):
   (.48*(n-last)+soft*.9)*Math.exp(-46*t)+soft*.6*Math.exp(-105*Math.abs(t-.026))
   const dust=(soft*.49+n*.095)*Math.exp(-14*t)*(1-Math.exp(-230*t))
   data[i]=Math.tanh(hit+dust)*Math.min(1,t*900,(data.length-i)/500)
   last=n
  }
 }
 const src=ac.createBufferSource(),gain=ac.createGain()
 src.buffer=s.samples92[k];gain.gain.value=.55*prefs.env/(1+distance*.085)
 src.connect(gain).connect(monitor74(ac));src.start()
}
function burst92(s,b,t){
 const person=b.impact===2
 if(b.npc)flinch94(s,b.npc,t)
 if(b.local&&person){s.marker89=t+220;$('aim88').style.borderColor='#ffac55'}
 if(!s.cloud92){
  const flakes=new T.InstancedMesh(orb,mat('!#ffffff'),256)
  flakes.frustumCulled=false;flakes.count=0;scene.add(flakes)
  s.cloud92={flakes,parts:[],m:new T.Matrix4()}
 }
 const parts=s.cloud92.parts,back=b.from.clone().sub(b.to).normalize()
 for(let j=0;j<32;j++){
  const a=Math.random()*Math.PI*2,h=Math.random()*2-1,r=Math.sqrt(1-h*h)
  const dir=new v3(r*Math.sin(a),h,r*Math.cos(a)).multiplyScalar(1.4+Math.random()*3.7)
  dir.addScaledVector(back,1.4);dir.y+=1.4
  parts.push({x:b.to.x+back.x*.09,y:b.to.y+back.y*.09,z:b.to.z+back.z*.09,dir,t,life:.22+Math.random()*.23,size:.037+Math.random()*.084})
 }
 if(parts.length>256)parts.splice(0,parts.length-256)
 crunch92(s,person,b.to)
 if(typeof bell16==='function')bell16(person?'hit':(b.impact?'surface':'throw'),person?1:0,b.local?1:0)
}
function dust92(s,t){
 const cloud=s.cloud92
 if(!cloud)return
 const {flakes,parts,m}=cloud
 let n=0
 for(const q of parts){
  const age=(t-q.t)/1000,u=age/q.life
  if(u>=1)continue
  const d=.035+age*(1-.48*u),r=q.size*(1-u)
  m.makeScale(r,r*.88,r).setPosition(q.x+q.dir.x*d,q.y+q.dir.y*d-5*age*age,q.z+q.dir.z*d)
  flakes.setMatrixAt(n,m);parts[n++]=q
 }
 parts.length=flakes.count=n;flakes.visible=n>0
 if(n)flakes.instanceMatrix.needsUpdate=true
}

function snowTargets94(){
 return [...walkers,...players.map(p=>p.a),...line83,...(frost83?.couple||[])].map(a=>a?.o).concat(frost83?.crowds||[],frost83?.vendors94||[])
}
function flinch94(s,o,t){
 if(!o)return
 ;(s.reacts94??=new Map()).set(o,t)
}
function react94(s,t){
 if(!s?.reacts94)return
 for(const [o,start] of s.reacts94){
  const u=clamp((t-start)/430,0,1)
  o.rotation.x=-.32*Math.sin(u*Math.PI)*(1-u*.45)
  if(u>=1){o.rotation.x=0;s.reacts94.delete(o)}
 }
}
