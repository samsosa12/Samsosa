places[11]='SOSA CLUB'
skies[11]=['#090719','#1e1034','#191321']
let nightCast=[],queueCast=[],facets,clubLamp
function enterClub(){enter(11)}
function decks3(root,z){
 for(let d of [-1,1]){
 for(let j=0;j<3;j++)cyl(root,d*3, .56+j*.68,z+.51,.31,.09,.31,'#111421').rotation.x=1.57
 for(let j=0;j<3;j++)cyl(root,d*3,.56+j*.68,z+.575,.12,.07,.12,'!#635597').rotation.x=1.57
 for(let j=0;j<7;j++)box(root,d*(.08+j*.064),1.24,z,.034,.1,.33,'!#ffa376')
 cyl(root,d*.92,1.33,z,.41,.04,.41,'#110e1e')
 cyl(root,d*.92,1.36,z,.11,.03,.11,'!#ff758c')
 }
}
function clubInterior(){
 nightCast=[]
 scene.children.forEach(l=>{if(l.isLight)l.intensity=.32})
 box(base,0,-.12,-2,40,.24,38,'#181922')
 box(base,0,10,-2,40,.2,38,dark)
 for(let d of [-1,1]){
 box(base,d*19.5,5,-2,1,10,38,dark)
 box(base,0,5,-2+d*16,40,10,.6,'#231e32')
 for(let j=0;j<9;j++){
 box(base,d*18.92,4,10-j*3,.12,8,.17,j%2?'!#7c34ef':'!#f93474')
 box(base,d*(1+j),4,-17.6,.14,3+j%3,.15,'!#ee2765')
 }
 box(base,d*3,1.2,-12,1,2.4,1,dark)
 }
 box(base,0,.6,-12,4,1.2,1.3,dark);decks3(base,-12)
 sign(0,4.7,-13,'FELIX   /   SOSA CLUB',7,1)
 box(base,14,.62,-2,1.6,1.24,10,'#493251');sign(14,3,-4,'BAR',3,.8)
 for(let j=0;j<5;j++){
 const z=j*4-10;cyl(base,-12,.54,z,1.24,1.08,1.24,'#352338')
 for(let x of [-12.4,-12,14]){cyl(base,x,x===14?1.42:1.26,z,.077,.36,.077,'#329070');cyl(base,x,x===14?1.66:1.5,z,.041,.14,.041,gold)}
 }
 facets=group(scene,0,6,0);ball(facets,0,0,0,1,1,1,'#6f5c95')
 for(let j=0;j<100;j++){let y=j/50-1,r=Math.sqrt(1-y*y);box(facets,r*Math.sin(j*2.4),y,r*Math.cos(j*2.4),.16,.16,.16,j%3?'!#cc9aff':'!#ffffff')}
 clubLamp=new T.PointLight(0xcc4488,50,17);scene.add(clubLamp)
 for(let j=0;j<23;j++){
 const a=body(profileAt(j%16),false);nightCast.push(a)
 a.o.position.set(j===0?0:j===1?15:((j-2)%7-3)*2.25+Math.sin(j),0,j===0?-13:j===1?-2:Math.floor((j-2)/7)*4-6+Math.cos(j))
 a.o.rotation.y=j<2?0:Math.PI+Math.sin(j)*1.2
 }
}
function clubSpots(){
 setClubSong(Math.floor(Date.now()/180000));streetStatus()
 roomSpot(0,9,'EXIT',()=>me.indoor78===11?enter(14,[14,0,47,Math.PI,0,0]):enter(10,[10,-16,8,0,0,Math.PI]))
 if(house80()){
 roomSpot(0,-9,'Vela · ♫ INFO',clubMenu)
 roomSpot(-12,-1,'CITRUS BAR',()=>popup('CITRUS BAR',['Yuzu Fizz','Pink Grapefruit','Sunset Cooler','Peach Tonic'].map((s,j)=>'<button onclick="barOrder('+j+')">'+s+' · ● '+(25+10*j)+'</button>').join('')))
 return
 }
 roomSpot(0,-10.6,'Felix · ♫ INFO',clubMenu)
 roomSpot(12,-2,'BAR',()=>popup('SOSA BAR',['Lime soda','Ginger beer','Cola','Pils','Radler','Riesling','Spritz','Tonic'].map((s,j)=>'<button onclick="barOrder('+j+')">'+s+' · ● '+(25+10*j)+'</button>').join('')))
}
function barOrder(j){buy83('bottle',25+j*10)}
function clubStreet(){
 queueCast=[]
 for(let j=0;j<14;j++){
 const a=body({...profileAt(j),...(j<2?{skin:4,shirt:13,pants:13,eyes:3}:{})},false)
 queueCast.push(a);a.o.position.set(j?-14.5:-17.5,0,10.8);if(j<2){
 a.o.scale.set(1.32,1.14,1.24)
 box(a.torso,0,.49,.235,.16,.25,.022,ivory)
 box(a.torso,0,.435,.252,.047,.22,.018,'#171727')
 for(let d of [-1,1])box(a.face,.085*d,.015,.254,.163,.081,.035,'#101220')
 };a.o.rotation.y=Math.PI
 }
}
function clubTape(n){
 if(house80())return houseTape80(n)
 let bpm=130+Math.floor(n/4)%16,r=n%12-6,l=blank(13);l.street=true
 for(let i=0;i<128;i++){
 let k=i%16,b=i>>4,root=r+[0,0,-2,-5][b>>1]
 const hit=(id,p,g,len)=>l.a.push([id,p,0,1,i/4,len,1,g])
 if(!(b===7&&k>11)&&k%4===0)hit(13,0,.93,.72)
 if(k%8===4)hit(14,0,.48,.38)
 if(k%4===2||b%4===3&&k%2)hit(15,0,.27,.24)
 if(k%4===2||k===n%4+8)hit(0,root-12,.76,.43)
 if((k+3*n+b)%7===1)for(let p of [0,3,7,10])hit(1+n%5,root+p,.23,.6+n%3*.36)
 }
 return {...state(),title:['Kraft','Nebel','Kabel','Ost'][n%4]+' / '+n%997,tempo:bpm,layers:[l],idx:0,sel:0,ni:0,barStart:0,barEnd:8,jamming:false,files:{}}
}
let nightHouse80=false,nightSlot=-1,nightSong,clubMuted=false
function setClubSong(n){
 if(n!==nightSlot||nightHouse80!==house80()){nightHouse80=house80();
 nightSlot=n;nightSong=clubTape(n)
 if(booth)booth.next=-1
 }
 const text=(house80()?'♫ DJ Vela  ·  ':'♫ Felix  ·  ')+nightSong.title+'  ·  '+nightSong.tempo+' BPM  ›'
 if($('nowFelix').textContent!==text)$('nowFelix').textContent=text
}
function clubAudio(){
 if(place===11&&live)setClubSong(Math.floor(Date.now()/180000))
 const now=Date.now()/1000
 if(!live||place!==11||clubMuted||listening||document.hidden||!ac||ac.state==='suspended'){
 if(booth&&booth.next!==-1){booth.out.gain.setTargetAtTime(0,booth.ctx.currentTime,.025);booth.next=-1}
 return
 }
 if(!booth||booth.ctx!==ac){let out=ac.createGain();out.gain.value=0;out.connect(monitor74(ac));booth={out,next:-1,ctx:ac}}
 if(house80()&&!booth.meter){
 const m=booth.meter=ac.createAnalyser()
 m.fftSize=2048;m.smoothingTimeConstant=.26;m.maxDecibels=-10
 booth.bins=new Uint8Array(m.frequencyBinCount);booth.out.connect(m)
 }
 booth.out.gain.setTargetAtTime((house80()?.65:.48)*(prefs.street??.68),ac.currentTime,.06)
 let tick=15/nightSong.tempo,k=(house80()?now%180:now)/tick
 if(booth.next<k-1||booth.next>k+8)booth.next=Math.ceil(k)
 while(booth.next<k+2){
 const j=booth.next++
 const breakBar=house80()&&j%512>=480
 for(let e of nightSong.layers[0].a)if((!house80()||j*tick<180)&&e[4]*4===j%128&&!(breakBar&&(e[0]===115||e[0]>=165)))sound(e,ac.currentTime+Math.max(.002,(j-k)*tick),ac,booth.out,e[7],e[5]*4*tick,true)
 }
}
setInterval(()=>{if(place===11||booth?.next>=0)clubAudio()},55)
function clubMenu(){
 wake();stopListen();clubAudio()
 const n=Math.floor(Date.now()/180000)
 popup(house80()?'DJ Vela · ANTI HOUSE CLUB':'Felix · SOSA CLUB','<p>'+tr('현재 재생 중 · 아래에서 지난 곡을 들어봐','Now playing · Browse previous sets below')+'</p>'+Array.from({length:48},(_,i)=>i).map(i=>{let v=clubTape(n-i);return '<p>'+(i?'-'+i*3+' min':'LIVE')+' · '+v.title+' · '+v.tempo+' BPM <button onclick="previewTape(clubTape('+(n-i)+'),this)">▶</button> <button onclick="wav(clubTape('+(n-i)+'),this)">↓ WAV</button> <button onclick="archiveSet('+(n-i)+',this)">♡ '+tr('8마디 저장','Save 8 bars')+'</button></p>'}).join(''))
}
function archiveSet(n,b){db(s=>{s.add(clubTape(n),Date.now()).onsuccess=()=>{b.disabled=true;b.textContent='✓'}})}
function nightFrame(t){
 if(place===10)queueCast.forEach((a,j)=>{
 let q=(t*.53+j*1.2)%7.2;if(j<8)q=7.2-q
 if(j>=2&&j<8){a.o.position.set(-16-Math.max(0,q-1),0,10+Math.max(0,1-q)*2.6);a.o.rotation.y=q<1?0:1.57;a.o.visible=q>.1}
 if(j>=8&&j<10){a.o.position.set(-16+q,0,11-q*.48+Math.sin(q*3+j)*.34);a.o.rotation.y=2;a.torso.rotation.z=Math.sin(t*3+j)*.16}
 animate(a,j<2||j>=10?0:.52,t)
 if(j===10||j===11){a.o.position.set(-20+(j-10)*.82,0,7.72);a.torso.rotation.z=.16*Math.cos(t*2);a.arms[j-10].arm.rotation.z=j===10?-1.4:1.4}
 if(j===12){a.o.position.set(-25,.34,10);a.o.rotation.x=1.55}
 if(j===13){a.o.position.set(-24,0,8.5);a.arms[1].arm.rotation.z=2+.5*Math.cos(t*4);a.torso.rotation.x=.25+.25*Math.sin(t*3)}

 })
 const now=Date.now()/1000,n=Math.floor(now/180)
 if(place===11){
 setClubSong(n)
 let phase=(house80()?now%180:now)*nightSong.tempo*Math.PI/30
 if(house80())houseFrame80(t,phase);else{facets.rotation.y=t;clubLamp.position.set(Math.sin(t)*6,4,Math.cos(t)*5);clubLamp.color.setHSL(t*.14%1,.85,.56)}
 nightCast.forEach((a,j)=>{animate(a,0,t);if(j<2){a.arms[0].arm.rotation.x=-1+.16*Math.cos(phase);a.arms[1].arm.rotation.x=-.85;return}let p=phase*(j%3?1:.5)+j;a.torso.rotation.z=.14*Math.cos(p);a.o.position.y=.085*(1+Math.sin(p));a.arms[0].arm.rotation.x=-1.4+Math.sin(p)*.72;a.arms[1].arm.rotation.x=j%2?-.5:-2+.6*Math.cos(p)})
 }
}

// A sloped bypass along the west edge. Mesh samples and movement use the same surface.
const roofs={
 0:[-4,2.8,'#754541','#ffbc71'],1:[-4.9,3.1,'#4b526d','#ff9586'],2:[-4,1.9,'#835234','#9df0b6'],
 4:[-4.8,3.6,'#3e426f','!#51fff3'],5:[-4,1.35,'#73523a','#fed288'],6:[-4,2.3,'#96492e','#ffbea3'],
 7:[-4,1.6,'#6a7e3d','#d5e489'],10:[-4.4,3.2,'#423a4e','!#ff6995']
}
function roofY(i,x,z){
 const r=roofs[i];if(!r)return 0
 let u=x+(i===5?27:39),v=z-r[0]
 if(i!==5&&x>=-26&&x<=-15.1&&Math.abs(z+8.4)<=1.02)
   return .96+(r[1]-.96)*((-15.1-x)/10.9)**(i===7||i===2?1.7:1)
 if(u<0||u>22)return 0
 if(Math.abs(v)<=1.5)return r[1]*Math.min(1,u/7,(22-u)/7)
 if(u>=9&&u<=13&&v< -1.5&&v>=-4.5)return r[1]
 return 0
}
function roofLine(i){
 if(!roofs[i])return
 const [z,h,c,l]=roofs[i],x=i===5?-27:-39
 if(i!==5)for(let k=0;k<44;k++){
   const w=10.9/44,X=-26+w*(k+.5),Y=roofY(i,X,-8.4)
   box(base,X,Y/2,-8.4,w+.002,Y,2.04,c)
   box(base,X,Y,-9.37,w+.002,.04,.08,l)
 }
 for(let j=0;j<88;j++){
 let X=x+(j+.5)*.25,y=roofY(i,X,z)
 box(base,X,y/2,z,.251,y,3,c)
 for(let d of [-1,1])if(d>0||j<36||j>=52)box(base,X,y,z+d*1.45,.251,.046,.09,l)
 if(j>=28&&j<60&&j%5===0)box(base,X,h*.46,z+1.505,.85,h*.52,.016,i===7||i===5?c:l)
 }
 box(base,x+11,h/2,z-3,4,h,3,c)
 for(let j=0;j<4;j++)box(base,x+9.5+j,h+.01,z-4.22,.8,.024,.14,l)
 if(i===5)for(let d of [-1,1])for(let j=0;j<40;j++)box(base,d*(27.2+j*.4),-.055,3,.38,.11,4.4,'#925939')
}
function hearPrevious(b){
 const a=offeredLoop;previewTape({...state(),title:loopTitle(a),tempo:a.bpm,layers:[loopLayer(a)],jamming:false,barStart:0,barEnd:8,files:{}},b)
}
const linesKo=['철교 밑에 흐르는 밤','발끝으로 누르는 다음','회색 벽에 새기는 이름','궤도 위에 새벽을 실은','빛이 번져, 멈춰 선 신호','비트 위로, 비켜 난 미로','내일은 멀어, 오늘을 걸어','닫혔던 길을 박자로 열어']
const linesEn=['Steel in the sky, bass in the street','Wheel on the rail, chase that beat','Ink on the brick, name in the rain','Kick on the one, ride that train','Cold river glows, night moves slow','Low wire hums, let that flow','No map in my hand, no time to stay','Drums in the dark, carve out a way']
linesEn.push(...["Red light flickers on my coat", "Night bus singing every note", "No sleep till the east turns gold", "New heat when the tracks turn cold", "Footprints fade in the pouring rain", "One more loop on the midnight train", "Two small coins and a broken phone", "Still make beats on the ride back home", "Black wax spins in a basement shop", "Cut that kick let the needle drop", "Sharp left turn by the old hotel", "Chrome wheels ring like a silver bell", "Dust on my sleeve but my shoes stay clean", "Slide through the gap where the grass grows green", "Last little spark in a city of stone", "Turn that spark to a sound of my own", "Blue ink drips from a paper crown", "Four quick kicks shake the whole town", "White chalk lines on a vacant lot", "Take my time when the drums get hot", "Bass so deep that the windows bend", "Send that tape to a long lost friend", "Lights go out but the crowd stays near", "One more verse for the ones still here"]);linesKo.push(...["빨간 불빛 번진 코트", "막차가 부르는 노트", "동쪽이 금빛일 때까지", "차가운 철로에 열기 가득히", "빗속에 지워진 어제의 나", "막차를 타고 한 바퀴 더 가", "동전 두 개와 깨진 폰", "집 가는 길에도 비트를 켜", "지하 가게 돌아가는 검은 판", "킥을 빼고 바늘이 닿는 순간", "오래된 호텔 옆 모퉁이", "은종처럼 울리는 바퀴", "소매엔 먼지 신발은 새것", "초록이 자란 틈을 가르며", "돌로 된 도시 마지막 불씨", "내 소리로 살려 내 다시", "종이 왕관 파란 잉크가", "킥 네 번에 흔들리는가", "빈터에 그어 놓은 하얀 선", "드럼이 달아올라도 천천히 걷던", "창을 휘게 하는 베이스", "옛 친구에게 부치는 테이프", "불이 꺼져도 남은 사람들", "그들을 위해 한 소절 더"])
function flowOffset(a,n){
 if(a.part<6)return 0
 return [[0,0,.5,0],[.5,0,0,.75],[0,1,0,.5],[.75,.25,.5,0]][a.part%4][n%4]
}
function barLine(a,n){
 if(a.part>=6){
 const x=a.part-6,group=(x+(a.j===3?2:0))%4
 const order=[0,1,2,3],r=Math.floor(x/4)
 const first=order.splice(r%4,1)[0],second=order.splice(Math.floor(r/4),1)[0]
 return 8*group+2*[first,second,...order][Math.floor(n/2)]+n%2
 }
 return ((a.part*6)+(a.j===3?14:0)+n)%32}
function verse(a,n){return (en?linesEn:linesKo)[barLine(a,n)]}
function rapRoom(a){
 const r=offerLoop(a)
 popup(a.n,r+mcTools()+'<p>'+Array.from({length:8},(_,i)=>verse(a,i)).join('<br>')+'</p><button onclick="hearPrevious(this)">▶ Beat</button>')
}
let rapBank
async function loadMC(){
 if(!rapBank)rapBank=Promise.all([1,2].map(i=>fetch('./werk-v'+i+'.mp3').then(r=>r.arrayBuffer()).then(x=>ac.decodeAudioData(x)))).then(([v,w])=>{let sr=ac.sampleRate,b=ac.createBuffer(1,sr*128,sr);b.getChannelData(0).set(v.getChannelData(0).subarray(0,sr*32));b.getChannelData(0).set(w.getChannelData(0).subarray(0,sr*96),sr*32);mcBuffer=b;return b}).catch(()=>{rapBank=null})
 return rapBank
}
let mcBuffer
function rapSlice(a,n){let i=barLine(a,n);return 2*(i<8?(a.j===3?8:0)+i:16+(a.j===3?24:0)+i-8)}
function liveLine(a,n,t){
 if(!mcBuffer){loadMC();return}
 const src=ac.createBufferSource(),gain=ac.createGain();src.buffer=mcBuffer
 gain.gain.value=1.35;src.connect(gain).connect(streetGain)
 src.playbackRate.value=a.bpm/90;src.start(t+flowOffset(a,n)*60/a.bpm,rapSlice(a,n),2)
}
async function mcTape(a,b,save){
 wake()
 const sample=await loadMC();if(!sample)return toast('Voice unavailable')
 const sr=sample.sampleRate,pcm=sample.getChannelData(0),l=blank(builtins)
 l.vocal=true;l.name=a.j===2?'MC ECHO':'MC DOT'
 const audio=new Float32Array(sr*16)
 for(let n=0;n<8;n++){
 const start=sr*rapSlice(a,n)
 audio.set(pcm.subarray(start,start+sr*2),n*sr*2)
 l.a.push([builtins,0,n/8,(n+1)/8,n*4+flowOffset(a,n),3,a.bpm/90,.92])
 }
 const v={...state(),files:{[builtins]:[l.name,sr,[audio]]},title:l.name+' / Verse '+(a.part+1),layers:[l],sel:0,ni:0,idx:builtins,tempo:a.bpm,jamming:false,barStart:0,barEnd:8}
 if(save===2){v.layers.push(loopLayer(a));v.title=loopTitle(a)+" MC";return wav(v,b)}
 if(save)db(store=>{store.put(v,Date.now()).onsuccess=()=>{b.textContent='✓';b.disabled=true}})
 else{v.layers.push(loopLayer(a));previewTape(v,b)}
}
function mcTools(){return '<p><button onclick="mcTape(offeredLoop,this,false)">▶ '+tr('랩과 비트','Rap + beat')+'</button><button onclick="mcTape(offeredLoop,this,true)">♡ '+tr('보컬만 테이프에 저장','Save vocal tape')+'</button></p>'}

// Cross-town routes branch from the promenade. Both ends stay in the live mainland.
const tunnels={0:1,1:0,2:7,7:2,4:10,10:4,5:6,6:5}
function passage(i){
 const dest=tunnels[i],color=roofs[i][3],natural=[2,5,6,7].includes(i)
 for(let side of [-1,1]){
 const x=-8+side*2.2
 box(base,x,1.8,-16.9,.48,3.6,1.8,natural?'#80552b':'#353346')
 box(base,x,1.7,-15.94,.08,3.4,.08,color)
 }
 box(base,-8,3.9,-16.9,5,.9,2,natural?'#75472c':'#39384b')
 sign(-8,3.94,-15.78,'↗  '+places[dest].toUpperCase(),4.5,.74)
 for(let j=0;j<7;j++)box(base,-8,.012,-16-j*.28,3.94,.027,.13,j%2?color:dark)
}
function takePassage(){
 const next=tunnels[place]
 if(next==null||path||playing||Math.abs(px+8)>1.82||pz>-16.7)return false
 useChunk(continent.parts.get(next));orientWorld()
 pz=-14.5;px=-8-(px+8);heading+=Math.PI;yaw+=Math.PI
 if(pet)pet.position.set(px+.56,0,pz)
 if(rainFX)rainFX.visible=false
 near=null;quietBand();runLine.passes.clear();runLine.air=null
 for(let p of peers.values())p.m.o.visible=false
 receive([]);rememberSpot(true)
 const tag=$('districtName');tag.textContent=places[next]
 tag.animate([{opacity:0},{opacity:1,offset:.14},{opacity:1,offset:.69},{opacity:0}],{duration:2450})
 return true
}
