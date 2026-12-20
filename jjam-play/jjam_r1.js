// JJ:AM Remaster · Phase 1 (skeleton, visibility, art spec)
// - all city maps open (plaza 14 · New York 0 · Berlin 10 · Chiang Mai 2 · Ember Island 5 · Tokyo 1 · Seoul 2088 4 · Australia 6 · Mongolia 7 · Rio 15 · Pattaya 16)
// - floor neon guide for the first 60 seconds in the plaza (spawn → Sosa → Jay → plaza), with skip
// - night-street readability accents (curbs, crossings, entrances)
'use strict';
const R1=(()=>{
 const MAPS=[
  {i:14,ko:'메인맵',en:'Main map',name:'JJAM WORLD',sub:['중앙 광장 · 상점 · JAM DJ','Central plaza · shops · JAM DJ'],color:'#ffc987'},
  {i:0,ko:'뉴욕',en:'New York',name:'NEW YORK',sub:['강변 야경 · LP숍 · 헤어샵','River lights · LP shop · hair salon'],color:'#ff9a76'},
  {i:10,ko:'베를린',en:'Berlin',name:'SOSA CLUB',sub:['야경 거리 · JAM DJ · MC','Night street · JAM DJ · MC'],color:'#9c9bff'},
  {i:2,ko:'치앙마이',en:'Chiang Mai',name:'PAW CLUB',sub:['호숫가 거리 · 강물이 · cos','Lakeside · Gangmul · cos'],color:'#63e6dc'},
  {i:5,ko:'무인도',en:'Ember Island',name:'EMBER ISLAND',sub:['에코 케이브 · 해변 버스킹','Echo Cave · beach buskers'],color:'#ffb454'},
  {i:1,ko:'도쿄',en:'Tokyo',name:'REN CUSTOM LAB',sub:['시부야 거리 · Ren 커스텀 랩','Shibuya streets · Ren custom lab'],color:'#8fd0ff'},
  {i:4,ko:'서울 2088',en:'Seoul 2088',name:'SEOUL 2088',sub:['한강 야경 · 네온 거리','Han River night · neon streets'],color:'#ff7bb5'},
  {i:6,ko:'호주',en:'Australia',name:'BONDI',sub:['본다이 해변 · 옷 상점 · 헤어샵','Bondi beach · store · hair salon'],color:'#f2d06b'},
  {i:7,ko:'몽골',en:'Mongolia',name:'MONGOLIA',sub:['초원 노을 · 거리 연주','Steppe sunset · buskers'],color:'#a8d86b'},
  {i:15,ko:'리우',en:'Rio',name:'RIO',sub:['옥상 다운힐 · 레일 그라인드','Rooftop downhill · rail grind'],color:'#9bff52'},
  {i:16,ko:'파타야',en:'Pattaya',name:'PATTAYA',sub:['해변 도로 · 낚시','Beach road · fishing'],color:'#61ffeb'}
 ]
 const LOCKED=[]
 const state={guide:null,tex:null,started:0,hiding:0,timer:0,chip:null}
 return {MAPS,LOCKED,state}
})()

function r1MapCards(active){
 const cards=R1.MAPS.map(m=>{
  const on=m.i===active
  return '<button class="r1MapCard'+(on?' on':'')+'" style="--c:'+m.color+'" onclick="r1Trip('+m.i+')">'+
   '<i class="r1Ring"></i><span><b>'+tr(m.ko,m.en)+'</b><small>'+m.name+' · '+tr(m.sub[0],m.sub[1])+'</small></span>'+
   (on?'<em>'+tr('현재 위치','Here')+'</em>':'<em>↗</em>')+'</button>'
 }).join('')
 const locked=R1.LOCKED.map(([ko,en])=>'<span class="r1LockedChip">'+tr(ko,en)+'</span>').join('')
 return '<div class="r1WorldNav"><div class="r1MapCards">'+cards+'</div>'+
  (locked?'<div class="r1LockedRow"><span class="r1LockedLabel">'+tr('준비 중','Coming soon')+'</span>'+locked+'</div>':'')+'</div>'
}

function r1Trip(i){
 if(!mapOpen(i))return toast(tr('준비 중인 지역이에요','Coming soon'))
 if(i===place)return closeBox()
 if(loading78||recording||recorder||running||playing||spray48)return toast(tr('먼저 연습이나 작업을 끝내 줘','Finish your session first'))
 closeBox()
 if(i===14){enter(14)}
 else if(i>=15)trip84(i)
 else enter(i)
}

// World selector (used by the main-map button and the M map panel) · every city map open
function travel84(){
 if(loading78||recording||recorder||running||playing||spray48)return toast(tr('먼저 작업을 종료해 줘','Finish your session first'))
 popup('JJ:AM  /  WORLD',r1MapCards(place)+'<p><small>'+tr('모든 지역을 자유롭게 오갈 수 있어. 카드를 누르면 바로 이동해.','Every district is open. Tap a card to travel.')+'</small></p>')
}

// Local map for mainland cities with the world-selector header
function r1CityMap(){
 const c=$('map'),g=c.getContext('2d'),X=x=>430+x*9,Y=z=>164+z*8.2
 const cards=document.createElement('div');cards.className='r1NavHost';cards.innerHTML=r1MapCards(place);c.before(cards)
 const flowBar=document.createElement('div');flowBar.className='row r1FlowBar'
 if(courseNames[place]){
  const b=document.createElement('button');b.className='accent';b.textContent='▶ FLOW · '+courseNames[place];b.onclick=startLine;flowBar.append(b)
  const rail=document.createElement('button');rail.textContent=tr('펜스','Fence');rail.onclick=railStart;flowBar.append(rail)
  const help=document.createElement('button');help.textContent='FLOW ?';help.onclick=flowGuide;flowBar.append(help)
 }
 if(flowBar.children.length)c.before(flowBar)
 g.fillStyle='#28343f';g.fillRect(0,0,860,300);g.fillStyle='#3d6d86';g.fillRect(0,0,860,11);g.fillStyle='#9a8872';g.fillRect(0,Y(1),860,33)
 g.fillStyle='#ffffff22';g.fillRect(0,Y(5),860,5)
 const list=[...spots,{x:px,z:pz,n:me.name,type:'me'}]
 list.forEach((s,idx)=>{
  const x=X(s.x),y=Y(s.z);g.fillStyle=s.type==='shop'?'#ffac4c':s.type==='me'?'#77fffa':s.type==='lp'?'#ffd28c':'#ffefcf';g.beginPath();g.arc(x,y,10,0,pi);g.fill()
  const label=s.type==='me'?'◆':s.type==='lp'?'LP':s.n.startsWith('✂')?tr('헤어','Hair'):s.n.includes('PAW')?tr('펫샵','Pets'):s.type==='shop'?tr('상점','Shop'):s.n
  const above=(idx%2===0)||s.z>6;const ly=above?y-16:y+25
  g.font='bold 15px Arial';g.textAlign='center';g.lineWidth=4;g.strokeStyle='#0d1420';g.strokeText(label,x,ly);g.fillStyle=s.type==='me'?'#9ffcf2':s.type==='shop'?'#ffc27a':s.type==='lp'?'#ffd9a0':'#e9f3ff';g.fillText(label,x,ly)
  if(s.type!=='me'){let b=document.createElement('button');b.textContent=s.n;if(s.type==='shop'||s.type==='lp')b.className='accent';b.onclick=()=>isDoor(s)?doorRoute(s):s.type==='shop'?toStore():s.type==='lp'?toLP():navigate(s.x,s.z+(s.z>6?-1.9:1.9),s.n);$('pins').append(b)}
 })
 c.onclick=e=>{let r=c.getBoundingClientRect(),x=(e.clientX-r.left)*860/r.width,y=(e.clientY-r.top)*300/r.height;let s=spots.find(a=>Math.hypot(X(a.x)-x,Y(a.z)-y)<38);if(s&&isDoor(s))doorRoute(s);else if(s?.type==='shop')toStore();else if(s?.type==='lp')toLP();else if(s)navigate(s.x,s.z+(s.z>6?-1.9:1.9),s.n);else navigate(clampX((x-430)/9),clampZ((y-164)/8.2),places[place])}
}

// ---- Floor neon guide (first 60 seconds in JJAM WORLD) ----
const R1_GUIDE_PATH=[[0,20],[4.5,19.6],[8.9,19.2],[10.6,23.2],[12,28.1],[9.2,25.8],[4,25.6],[-4,25.6],[-9.2,25.8],[-12,28.1],[-10.4,23],[-8.8,20.4],[-5.6,15.6],[-1.8,10.2],[0,5.2],[0,3.4]]
function r1GuideTexture(){
 const cv=document.createElement('canvas');cv.width=64;cv.height=128
 const g=cv.getContext('2d')
 g.clearRect(0,0,64,128)
 g.lineCap='round';g.lineJoin='round'
 g.strokeStyle='rgba(255,255,255,.22)';g.lineWidth=12;g.beginPath();g.moveTo(9,102);g.lineTo(32,62);g.lineTo(55,102);g.stroke()
 g.strokeStyle='#ffffff';g.lineWidth=7;g.beginPath();g.moveTo(10,100);g.lineTo(32,60);g.lineTo(54,100);g.stroke()
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=T.ClampToEdgeWrapping;tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true
 return tex
}
function r1BuildGuide(){
 const pts=R1_GUIDE_PATH
 let total=0;const lens=[]
 for(let i=1;i<pts.length;i++){const l=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);lens.push(l);total+=l}
 const N=pts.length-1
 const posm=new Float32Array((N+1)*2*3),uvm=new Float32Array((N+1)*2*2),colm=new Float32Array((N+1)*2*3)
 const cA=new T.Color('#58e8e2'),cB=new T.Color('#a57cff'),cC=new T.Color('#ffe3ad'),col=new T.Color()
 let s=0
 for(let i=0;i<=N;i++){
  const a=pts[Math.max(0,i-1)],b=pts[Math.min(N,i+1)]
  let dx=b[0]-a[0],dz=b[1]-a[1];const dl=Math.hypot(dx,dz)||1;dx/=dl;dz/=dl
  const nx=-dz,nz=dx,w=.42
  if(i>0)s+=lens[i-1]
  const u=s/2.5,px=pts[i][0],pz=pts[i][1]
  const k=i/N, t=k<.5?k*2:(1-k)*2
  if(k<.5)col.copy(cA).lerp(cB,t);else col.copy(cC).lerp(cB,t)
  // store x,z in posm (world y applied in geometry)
  posm[i*6]=px+nx*w;posm[i*6+1]=0.045;posm[i*6+2]=pz+nz*w
  posm[i*6+3]=px-nx*w;posm[i*6+4]=0.045;posm[i*6+5]=pz-nz*w
  uvm[i*4]=0;uvm[i*4+1]=u;uvm[i*4+2]=1;uvm[i*4+3]=u
  colm[i*6]=col.r;colm[i*6+1]=col.g;colm[i*6+2]=col.b
  colm[i*6+3]=col.r;colm[i*6+4]=col.g;colm[i*6+5]=col.b
 }
 const idx=[]
 for(let i=0;i<N;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(posm,3))
 geo.setAttribute('uv',new T.BufferAttribute(uvm,2))
 geo.setAttribute('color',new T.BufferAttribute(colm,3))
 geo.setIndex(idx);geo.computeBoundingSphere()
 R1.state.tex=r1GuideTexture()
 const mat=new T.MeshBasicMaterial({map:R1.state.tex,vertexColors:true,transparent:true,opacity:.95,depthWrite:false,side:T.DoubleSide})
 const m=new T.Mesh(geo,mat);m.renderOrder=2;m.frustumCulled=false;m.userData.temp=true
 const g=new T.Group();g.add(m);scene.add(g)
 return g
}
function r1GuideChip(){
 if(R1.state.chip)return
 const b=document.createElement('button');b.id='guideSkip';b.type='button';b.textContent='✦ '+tr('가이드 끄기','Hide guide')
 b.onclick=r1SkipGuide
 document.body.append(b);R1.state.chip=b
}
function r1SkipGuide(){
 try{localStorage.r1GuideDone='1'}catch{}
 r1HideGuide(true)
}
function r1HideGuide(instant){
 const s=R1.state;if(!s.guide)return
 if(instant){s.guide.removeFromParent();s.guide=null;s.chip?.remove();s.chip=null;clearTimeout(s.timer);return}
 s.hiding=performance.now();clearTimeout(s.timer)
}
function plazaR1(){
 // Static neon landmarks: stage lip, tree ring, market stops
 const deco=new T.Group();scene.add(deco)
 box(deco,-15,.062,-10.66,20.4,.05,.1,'!#5de6e0')
 box(deco,-15,.055,-10.9,12,.03,.05,'!#a57cff')
 const ring=new T.Mesh(new T.RingGeometry(3.02,3.09,64),new T.MeshBasicMaterial({color:0xb28cff,transparent:true,opacity:.5,depthWrite:false,side:T.DoubleSide}))
 ring.rotation.x=-Math.PI/2;ring.position.set(0,.045,-1.6);ring.userData.temp=true;deco.add(ring)
 for(const m of deco.children)if(m.isMesh)m.userData.temp=true
 // Guide ribbon
 const s=R1.state
 let done=false;try{done=localStorage.r1GuideDone==='1'}catch{}
 if(done){s.guide?.removeFromParent();s.guide=null;s.chip?.remove();s.chip=null;clearTimeout(s.timer)}
 else{
  if(s.guide)s.guide.removeFromParent()
  s.guide=r1BuildGuide();s.started=performance.now();s.hiding=0
  r1GuideChip()
  clearTimeout(s.timer)
  s.timer=setTimeout(()=>{r1HideGuide(false)},60000)
 }
 if(typeof plazaNeon34==='function')plazaNeon34()
}
function frameR1(t){
 const s=R1.state
 if(!s.guide)return
 const now=performance.now()
 if(s.hiding){
  const u=(now-s.hiding)/420
  if(u>=1){s.guide.removeFromParent();s.guide=null;s.chip?.remove();s.chip=null;return}
  s.guide.children[0].material.opacity=.95*(1-u)
 }else{
  const elapsed=(now-s.started)/1000
  s.guide.children[0].material.opacity=.96*(.88+.12*Math.sin(t*4))
  if(s.tex)s.tex.offset.y=-((now-s.started)/1000)/2.5*1.6
  if(elapsed>60)r1HideGuide(false)
 }
}

// ---- Mainland city readability accents (Chiang Mai + Berlin) ----
function cityR1(i){
 const g=group(scene)
 if(i===2){
  // zebra crossing in front of the shops + cyan curb lines
  for(let k=-4;k<=4;k++)box(g,k*.86,.045,3,.5,.016,3.5,k%2?'#f3ead8':'#e3d7be')
  for(const z of [1.04,4.96])box(g,0,.052,z,86,.02,.065,'!#5de6e0')
  for(const x of [-36,-24,-12,12,24,36])for(const d of [-1,1])box(g,x+d*1.55,.045,2,.05,.018,17.4,'!#a57cff')
  for(const [x,w] of [[-6,6.8],[6,7.4],[14,4.8],[20,4.8],[30,7.4]])box(g,x,.055,11.28,w,.022,.07,'!#5de6e0')
  const lampA=new T.PointLight(0xfff0d8,10,16);lampA.position.set(0,4.2,4.4);scene.add(lampA)
  const lampB=new T.PointLight(0x9ff4ff,7,14);lampB.position.set(14,3.8,8.4);scene.add(lampB)
 }
 if(i===10){
  for(const z of [-1,-1])box(g,0,.06,z,17.1,.02,.05,'!#8f7dff')
  box(g,-16,.06,10.15,2.7,.03,.08,'!#5de6e0')
  const clubLight=new T.PointLight(0xff7fa8,9,12);clubLight.position.set(-16,3.2,9.4);scene.add(clubLight)
 }
 g.traverse(m=>{if(m.isMesh)m.userData.temp=true})
}

// ---- Boot hook: hide the locked orbit tab ----
(function r1Boot(){
 const hide=()=>{const b=$('orbitTab');if(b)b.hidden=true}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',hide);else hide()
})()
