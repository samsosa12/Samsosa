places.push('Seoul 2088','Ember Island','Australia','Mongolia','SOSA Records','Echo Cave')
Object.assign(bandNames,{4:['진','비비','민','주하','누리','한별','윤'],5:['Nalu','Kai','Rua','Ami','Lani','Mo','Tai'],6:['Ollie','Jo','Cleo','Arlo','Matilda','Luna','Ash'],7:['Bat','Nar','Bataa','Solongo','Saruul','Anu','Bold']})
const routeLine=[0,4,1,2,5,6,7,10],nextZone=d=>routeLine[(routeLine.indexOf(place)+d+8)%8]
const skies={4:['#0d103b','#9e6092','#282740'],5:['#634187','#ffaf71','#e3b579'],6:['#148cca','#ffe7c0','#c87549'],7:['#398ede','#fce6cb','#90bb54'],8:['#211220','#402d34','#875341'],9:['#171428','#181425','#393548']}
let obstacles=[],wild=[],lightsFX=[],rainFX,ride=false,jumpY=0,upV=0,spinY=0,gesture='',boardSpeed=0,returnCity=0,wet=0
function road(i){
 if(!routeLine.includes(i))return;makeCourse(i);buildPark(i)
 if(i===2){
 for(let x of [36,42])for(let z of [.6,5.4])cyl(base,x,.64,z,.089,1.28,.09,'#704733')
 sign(39,1.65,.6,'EMBER ISLAND   /   BOARD',5,.84)
 }
 if(i!==5){
 const pavement=['#847373','#847373','#c89768',null,'#373148',null,'#c58b5b','#91ae51',null,null,'#444154'][i]
 if(i>=4)box(base,0,.007,3,86,.026,4,pavement)
 for(let d of [-1,1]){
 for(let n=0;n<6;n++)box(base,d*(37.5+n),.042,3,.9,.018,4.35,n%2?'#967968':'#ac8d72')
 for(let z of [.72,5.28]){
 cyl(base,d*40,1.1,z,.05,2.2,.05,dark);ball(base,d*40,2.25,z,.14,.24,.14,'!#ffdf93')
 }
 }
 }
 if([0,4,6].includes(i))for(let j=-24;j<=24;j++){let h=ramp(-24+j/4,-12,i);box(base,-24+j/4,h/2,-12,.27,h+.03,6,j%4?'#995249':'#ebad86');for(let d of [-1,1])box(base,-24+j/4,h+.03,-12+d*3,.27,.07,.08,'!#ffe3a3')}
}
function ramp(x,z,i=place){if((i===5&&Math.abs(x)>28||i===2&&x>36)&&Math.abs(z-3)<2.21)return .072;if(away84(i)&&terrain84?.i===i)return elevation84(x,z);if(i===14)return plaza78?.roof94?.(x,z)||height78(x,z);return [0,4,6].includes(i)&&Math.abs(x+24)<=6.14&&Math.abs(z+12)<3.1?3.75*((x+24)/6)**2:Math.max(parkHeight(x,z,i),roofY(i,x,z))}
function blaze(x,z){
 obstacles.push([x,z,1.29,1.06,'solid'])
 for(let j=0;j<9;j++)ball(base,x+.73*Math.sin(j*.7),.18,z+.73*Math.cos(j*.7),.28,.21,.27,'#564442')
 for(let j=0;j<6;j++)lightsFX.push(mesh(scene,cone,x+rnd()*.5-.25,.57,z+rnd()*.5-.25,.29,1,.3,j%2?'!#ffc552':'!#ff693b'))
 const lamp=new T.PointLight(0xff8131,9,7);lamp.position.set(x,1.4,z);scene.add(lamp)
}
function region(i){
 const wood='#57312c',amber='!#ffbf68',sea='#32839d'
 if(i===10)berlinBuildings();if(i===4){
 for(let j=-11;j<=11;j++){
 let x=j*4,h=8+rnd()*21,c=['!#fc689e','!#79e5ef','!#ffbe52','!#a881ff'][(j+12)%4]
 box(base,x,h/2,-22,3.94,h,6,j%2?'#303354':'#251d35')
 for(let k=0;k<3;k++)for(let y=2;y<h-1;y+=1.12)if(rnd()<.63)box(base,x+k-1,y,-18.96,.63,.48,.1,rnd()<.4?c:amber)
 box(base,x-1.93,h/2,-18.82,.1,h,.14,c)
 if(j%2===0){let a=box(scene,x,6,-18.72,7.5,3.4,.2,c);lightsFX.push(a);sign(x,6,-18.55,['한강   2088','서울 밤','반짝   STUDIO','새벽시장','별빛 FM','소리 상점'][(j+12)/2%6],7,1.52)}
 box(base,x,0,-6,3.99,.035,.07,c)
 box(base,x,0,6,3.99,.035,.07,c)
 if(j%2)box(base,x,.02,3,1.85,.02,.13,ivory)
 }
 for(let j=-30;j<=30;j+=12)building(j,15,11.8,6+rnd()*16,j,false)
 sign(6,2.5,12.06,'SEOUL   /   STYLE',6,1,false);sign(-6,2.5,12.06,'SOSA   LP',6,1,false)
 for(let j=-4;j<=4;j++){let x=12+j*.38;box(base,x,.041,3,.23,.02,4,'#bbb6c8')}
 }
 if(i===5){
 for(const s of [-1,1])for(let j=0;j<15;j++){
 box(base,s*(28.5+j),.036,3,1.01,.072,4.28,j%2?'#906b56':'#a37961')
 if(j%3===0)for(const d of [-1,1])cyl(base,s*(28.5+j),.18,3+2.07*d,.082,.68,.082,'#573928')
 }
 box(base,0,-.32,-2,86,.56,100,sea);box(base,0,-.14,-3,58,.28,34,skies[5][2])
 for(let d of [-1,1])for(let j=0;j<55;j++)box(base,d*(30+rnd()*16),-.024,rnd()*37-21,rnd()*2+.25,.03,.06,'!#87cecf')
 blaze(0,2)
 for(let x of [-21,-14,13,22]){cyl(base,x,1,-14,2,2,2,wood);mesh(base,cone,x,2.85,-14,2.75,2.3,2.75,'#cc9043');box(base,x,.8,-12,.98,1.6,.22,dark);tree(x-3,0,-12.5,1.5,true)}
 for(let j=-4;j<=4;j++)ball(base,j*1.2,2,-19,2,5-Math.abs(j)*.5,3,'#474052')
 ball(base,0,.5,-16.45,2.4,3,1,'#181524')
 }
 if(i===6||i===7){
 for(let j=0;j<33;j++){let x=rnd()*128-64;ball(base,x,0,-37-rnd()*15,13,3+rnd()*11,14,i===6?'#a44734':'#537e55')
 for(let k=0;k<4;k++)ball(base,x+k*2,13+j%7+Math.sin(k),-38+j%13,3,1.35,2,'!#fff6e6')}
 for(let x of [-36,-15,6,25,36]){
 if(i===6){tree(x,0,-15,1.8);ball(base,x+4,.2,-15,1.8,1.5,2,'#a33c25')}
 else{cyl(base,x,1,-17,2.5,2,2.5,ivory);mesh(base,cone,x,2.63,-17,2.8,1.52,2.8,ivory);cyl(base,x,1.81,-17,2.53,.19,2.53,'#27768f');box(base,x,.89,-14.5,1.2,1.75,.14,'#be562a')}}
 for(let j=0;j<460;j++)mesh(base,cone,rnd()*89-45,.11,rnd()*13-19,.09,.3,.09,i===7?'#b1d561':'#c9a451')
 for(let j=0;j<(i===6?4:12);j++)fauna(j,i===6)
 }
 if(i===8){
 for(let d of [-1,1]){box(base,d*21,3,-3,1,6,31,wood);box(base,0,3,d*15-3,42,6,.5,wood)}
 box(base,0,6,-3,42,.25,31,dark)
 for(let x=-18;x<=18;x+=4){
 box(base,x,2.1,-17,3.98,4.2,1,wood)
 for(let j=0;j<4;j++)for(let k=0;k<5;k++){let y=.65+j*.96,u=x+(k-2)*.76;box(base,u,y,-16.4,.72,.75,.12,palette[Math.floor(rnd()*12)]);cyl(base,u,y,-16.3,.29,.08,.29,dark).rotation.x=1.57;cyl(base,u,y,-16.23,.084,.05,.084,gold).rotation.x=1.57}
 for(let z of [-11,1,9])box(base,x,5.8,z,3,.14,.14,amber)}
 sign(0,4.84,-16.2,'SOSA   /   RECORDS',13,1.27)
 for(let x of [-5,0,5]){box(base,x,.58,-10,4.6,1.16,1.9,wood);for(let k=0;k<40;k++)box(base,x+k%4*1.09-1.6,1.23,-10.8+Math.floor(k/4)*.16,1,.51,.09,palette[k%12]).rotation.x=-.31}
 box(base,-12,.07,-3,10,.08,9,'#942e32')
 for(let n=-3;n<=3;n++){for(let [x,z,w,l] of [[-12+n,-6,1,1.3],[-15,n-3,1.3,1],[-9,n-3,1.3,1]])box(base,x,.35,z,w,.56,l,'#df9446')}
 box(base,-12,.86,-6.6,7,1,.2,wood);for(let x of [-15.6,-8.4])box(base,x,.86,-3,.2,1,7,wood)
 cyl(base,-12,.36,-3,1.3,.55,1.3,wood)
 box(base,12,1,-7,6,.27,1.7,wood);box(base,12,2,-7.6,3.5,1.7,.18,dark)
 for(let n=0;n<24;n++)box(base,10.39+n*.14,2,-7.48,.1,.12+rnd()*1.3,.05,'!#62ffda')
 for(let d of [-1,1]){box(base,12+d*2.34,.49,-7,.23,.98,1,dark);box(base,12+d*2.34,1.68,-7,.74,1,.76,dark)}
 cyl(base,17,.84,-6,.04,1.68,.04,dark);ball(base,17,1.68,-6,.17,.32,.17,ivory)
 box(base,6,.5,4,4,1,1,wood);sign(6,2.74,4,'SOSA   GOODS',4,.66)
 }
 if(i===9){
 for(let j=0;j<55;j++)for(let d of [-1,1])ball(base,j-27,2,d*16-3,2,6,2,'#443746')
 for(let d of [-1,1])for(let j=-18;j<=12;j+=2)ball(base,d*21,3,j,2,6,2,'#493b47')
 box(base,0,7,-3,45,1,35,dark);for(let x of [-13,-5,5,13])blaze(x,-11)
 redrawMural()
 }
}
function fauna(j,roo){
 let o=group(scene),c=roo?'#ae6036':ivory,head=roo?1.66:.82
 ball(o,0,roo?.9:.62,0,.37,roo?.67:.41,.51,c)
 ball(o,0,head,.34,.28,.31,.35,roo?c:'#4b3934')
 for(let d of [-1,1]){
 ball(o,d*.15,head+.26,.33,.082,roo?.26:.1,.097,c).rotation.z=-d*.32
 ball(o,d*.14,head+.04,.61,.04,.053,.04,dark)
 ball(o,d*.23,.32,0,.14,.36,.21,roo?c:dark)
 if(roo){ball(o,d*.24,.1,.22,.13,.1,.39,c);ball(o,d*.26,1.09,.35,.1,.13,.34,c)}else ball(o,d*.23,.32,.31,.1,.31,.09,dark)
 }
 if(roo){link(o,[0,.7,-.21],[0,.09,-1.3],.13,c);if(!j){ball(o,0,.85,.45,.32,.28,.23,'#ffcb89');ball(o,0,1.16,.56,.17,.18,.17,c);for(let d of [-1,1]){ball(o,d*.09,1.33,.56,.045,.15,.052,c);ball(o,d*.07,1.17,.72,.026,.03,.03,dark)}}}
 wild.push({o,j,roo})
}
function roomSpot(x,z,n,action){return Object.assign(addSpot(x,z,n,'room'),{action})}
function indoors(){
 if(place===8){
 roomSpot(0,10,'EXIT',()=>me.indoor78===8?enter(14,[14,21,-4.5,0,0,Math.PI]):enter(returnCity,[returnCity,-6,9,0,0,Math.PI]))
 for(let x of [-5,0,5])roomSpot(x,-9,'LP · '+tr('듣기','Listen'),()=>lpShop())
 roomSpot(-12,-5.7,tr('소파 · 앉기','Sit'),()=>{px=-12;pz=-5.85;heading=0;gesture='seat';yaw=Math.PI})
 roomSpot(12,-6,'MIDI · DAW',()=>{if(!playing)instrument();tracks()})
 roomSpot(17,-6,'MIC · REC',()=>{if(!playing)instrument();micPanel()})
 let s=roomSpot(6,4,'DJ MISO · GOODS',()=>profileUI(1,true,true))
 s.a=body({...profileAt(7),phones:3},false);s.a.o.position.set(6,0,3);s.bpm=88
 }else roomSpot(4,-14,tr('동굴 방명록','Cave notes'),()=>community('cave')),roomSpot(0,-14,tr('벽화 그리기','Paint a mural'),paintMural),roomSpot(0,10,'EXIT',()=>enter(5,[5,0,-12,Math.PI,0,0]))
}
function redrawMural(){
 let c=document.createElement('canvas');c.width=768;c.height=384
 let g=c.getContext('2d');g.fillStyle='#674133';g.fillRect(0,0,768,384);g.strokeStyle='#eebf70';g.lineWidth=6;g.lineCap='round'
 let map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 let m=new T.Mesh(new T.PlaneGeometry(10,5),new T.MeshBasicMaterial({map}));m.position.set(0,3,-16.7);m.userData.temp=true;scene.add(m);scene.userData.mural={c,g,map}
 const wall=scene.userData.mural,key='cave'+me.name
 wall.key=key;wall.undo=[];wall.redo=[]
 if(localStorage[key]){
 let img=new Image();wall.loading=true
 img.onload=()=>{g.drawImage(img,0,0);map.needsUpdate=true;wall.loading=false}
 img.onerror=()=>wall.loading=false;img.src=localStorage[key]
 }
}
function paintMural(){
 const wall=scene.userData.mural,{c,g,map,key,undo,redo}=wall
 if(wall.loading)return toast(tr('벽화를 불러오는 중','Loading mural'))
 popup(tr('내 벽화 · 이 기기','My mural · This device'),'<div id=stone></div><div class=row><button id=pen></button><button id=backInk>↶ '+tr('실행 취소','Undo')+'</button><button id=nextInk>↷ '+tr('다시 실행','Redo')+'</button><button id=clearInk>'+tr('내 그림 지우기','Clear mine')+'</button><button class=accent onclick="closeBox()">✓ OK</button></div>')
 c.style.cssText='width:100%;touch-action:none';$('stone').append(c)
 let active=null,erase=false
 const mode=()=>{$('pen').textContent=erase?tr('펜으로 전환','Use pen'):tr('지우개','Eraser');$('pen').classList.toggle('on',erase)}
 $('pen').onclick=()=>{erase=!erase;mode()};mode()
 const sync=()=>{$('backInk').disabled=!undo.length;$('nextInk').disabled=!redo.length;map.needsUpdate=true}
 function save(){sync();try{localStorage[key]=c.toDataURL()}catch{toast(tr('기기 저장 공간을 확인해 줘','Could not save mural'))}}
 function push(stack){stack.push(g.getImageData(0,0,768,384));if(stack.length>12)stack.shift()}
 function go(from,to){if(active!==null||!from.length)return;push(to);g.putImageData(from.pop(),0,0);save()}
 $('backInk').onclick=()=>go(undo,redo);$('nextInk').onclick=()=>go(redo,undo)
 $('clearInk').onclick=async()=>{if(active===null&&await ask97(tr('내 벽화를 모두 지울까?','Clear your mural?'))){push(undo);redo.length=0;g.fillStyle='#674133';g.fillRect(0,0,768,384);save()}}
 function dot(e){let r=c.getBoundingClientRect();return [(e.clientX-r.x)*768/r.width,(e.clientY-r.y)*384/r.height]}
 c.onpointerdown=e=>{if(active!==null)return;active=e.pointerId;c.setPointerCapture(active);push(undo);redo.length=0;g.lineWidth=erase?34:6;g.strokeStyle=erase?'#674133':'#eebf70';g.beginPath();let [x,y]=dot(e);g.moveTo(x,y);g.lineTo(x+.01,y);g.stroke();sync()}
 c.onpointermove=e=>{if(e.pointerId===active){g.lineTo(...dot(e));g.stroke();map.needsUpdate=true}}
 c.onpointerup=c.onpointercancel=c.onlostpointercapture=e=>{if(e.pointerId===active){active=null;save();if(!erase&&e.type==='pointerup')goal('note')}}
 sync()
}
function rideToggle(silent=false){if(ski84)return skiToggle84();if(cast84||swim84())return;if(jet84)jetToggle84();
 if(playing||place===13||place===11||(place===8||place===9))return;if(ride&&place===5&&Math.abs(px)>28&&Math.abs(pz-3)>2)return toast(tr('물 위에서는 보드를 타야 해.','Ride across water.'))
 if(!ride&&!unlocked('board'))return journal();coast48=null;braking48=0;if(ride)clearFlow();ride=!ride;if(ride&&jumpY>0&&!runLine.air&&place!==3){flowAir();if(runLine.air)runLine.air.jetDrop88=true}if(ride)goal('mount');gesture='';ding();rideUI();if(!silent&&ride&&place!==3)toast(tr('지도 → FLOW 코스 · 5초 콤보','Map → FLOW course · 5s chain'))
}
function rideUI(){
 $('rideBtn').textContent=ride?tr('내리기','Walk'):boardName()+(matchMedia('(pointer:fine)').matches?' [B]':'')
 $('rideBtn').hidden=(place===8||place===9||place===11);$('leapBtn').hidden=place===13||place===3||(place===8||place===9)
 $('leapBtn').textContent=tr('점프','Jump')
 $('rideBtn').classList.toggle('on',ride)
}
function flipAngle(){
 const f=runLine.air?.flip
 if(!ride||!f)return 0
 let u=Math.min(1,f.elapsed/f.duration)
 return Math.PI*2*(f.turns||1)*(u-.055*Math.sin(2*Math.PI*u))
}
function flipPose(a,yaw,angle){
 const total=Math.PI*2*((a===hero&&runLine.air?.flip?.turns)||1)
 const level=angle===0||angle>=total-.001
 a.shadow.visible=level&&!a.deck?.visible&&!a.breaking
 if(level)return
 const rot=new T.Quaternion().setFromAxisAngle(new v3(Math.cos(yaw),0,-Math.sin(yaw)),-angle)
 a.o.quaternion.premultiply(rot)
 a.o.position.add(new v3(0,-.73,0).applyQuaternion(rot)).y+=.73
 a.legs.forEach(({leg,shin})=>{leg.rotation.x=-1.08;shin.rotation.x=1.44})
}
let holdJump=null,holdStart=0,charge48=-1,jumpCharge4=1
function jumpPress(e){
 if(cast84)return
 if(jet84||swim84()){thrust84=true;if(e)e.currentTarget.setPointerCapture(e.pointerId);return}
 if(slide?.kind==='rail'){holdStart=performance.now();holdJump=e?.pointerId??'space';if(e)e.currentTarget.setPointerCapture(e.pointerId);return}
 if(ride&&runLine.air&&!slide&&(jumpY||upV)){repeat83=e?.pointerId??'space';if(e)e.currentTarget.setPointerCapture(e.pointerId);return leap()}
 if(!ride||jumpY||upV||slide||!(area84()||place===14||onLand(place)))return leap()
 if(holdJump!==null)return
 if(e)e.currentTarget.setPointerCapture(e.pointerId)
 holdStart=performance.now();holdJump=e?.pointerId??'space'
}
function jumpRelease(e){thrust84=false;
 if(repeat83===(e?.pointerId??'space'))repeat83=null
 if(holdJump!==(e?.pointerId??'space'))return
 const holdMs=performance.now()-holdStart
 // Steering: knee-bend charging — tap = low quick ollie (~0.45×), hold ~0.25s = full-height maximum jump (1.0×)
 const ratio=clamp(.45+.55*Math.min(1,holdMs/250),.45,1)
 const kick=holdMs>=250&&!jumpY&&!upV&&!slide
 holdJump=null;if(ride&&!playing&&!$('modal').open){jumpCharge4=ratio;leap();if(kick&&runLine.air){runLine.air.kick=0;upV+=.75}}
}
window.addEventListener('blur',()=>holdJump=null)
function flightLeft91(){
 const v=upV-8.5*delta
 return (v+Math.sqrt(v*v+34*jumpY))/17
}
const BACKFLIP9={minPeak:1.65,minRemain:.3} // 조건부 공중 백덤블링: 풀 차징 점프·높은 램프 이탈처럼 충분히 높이 떴을 때만
function leap(){
 if(ride&&runLine.air&&!playing&&!slide&&(jumpY||upV)){
 let air=runLine.air,remain=(upV+Math.sqrt(upV*upV+34*jumpY))/17
 // 높이 게이트: 발동 보정 전 이 점프의 최고 높이(현재 높이 + 남은 상승분)와 남은 체공 시간을 함께 본다.
 // 평지 톡 탭 올리(peak ~0.3~0.5m)는 절대 안 걸리고, 무릎 굽힘 풀 차징(peak ~1.85~2.3m)·높은 램프(3.5m+)만 통과.
 const airPeak=Math.max(air.peak9||0,jumpY+(upV>0?upV*upV/34:0))
 if(!air.flip&&airPeak>=BACKFLIP9.minPeak&&remain>=BACKFLIP9.minRemain){
 if(upV>0){upV+=1.35;remain=(upV+Math.sqrt(upV*upV+34*jumpY))/17}
 const peak=jumpY+upV*upV/34
 // 높은 공중일수록 360°→720°: 풀 차징 평지 점프는 한 바퀴, 높은 램프 에어는 두 바퀴 (연속 체인 없음)
 const turns=peak<4.6?1:2
 // 착지 직전(약 0.08초 전)에 회전을 끝내 깔끔하게 서서 착지한다
 const duration=clamp(Math.min(remain-.08,.82*turns),.26,1.65)
 air.grip85=0;air.turn=0;spinY=0;air.rotations85=(air.rotations85||0)+1;air.flip={elapsed:0,turns,duration};clickBeat(ac.currentTime,true)}
 return
 }
 if(slide){unhook(true);return}if(!jumpY&&!upV&&place!==3&&((area84()||place===14||onLand(place))||place===11)&&!playing){if(place!==11)flowAir();const cr=clamp(jumpCharge4||1,.45,1);jumpCharge4=1;upV=ride?(7.35+boardSpeed*.13)*cr:5.2*Math.max(.72,cr);takeoff93();gesture='';if(ride)goal('jump');clickBeat(ac.currentTime,false)}}
function poseMenu(){
 popup(tr('포즈','Pose'),(canPin81()?'<button onclick="musicMenu81()">♫ '+tr('음악 놓기','Place music')+'</button> ':'')+['wave','dance','heart','stretch','cheer','toprock','kickstep','headspin',''].map((p,i)=>'<button onclick="gesture=\''+p+'\';ding();closeBox()">'+['✌','♫','♡','☀','🙌','Toprock','Kick Step','Headspin','×'][i]+'</button>').join(' '))
}
function poseBody(a,r,g,h,rot,t,id){
 a.pack.visible=!r&&a.pack.userData.equipped
 let o=a.o
 if(a.breakOffset){o.position.y-=a.breakOffset;a.breakOffset=0}
 if(a.stepping80){a.torso.position.x=0;for(const {leg} of a.legs)leg.rotation.order="XYZ";a.stepping80=false}
 if(a.breaking){o.rotation.x=o.rotation.z=0;for(const {leg} of a.legs)leg.rotation.order='XYZ';a.breaking=false}
 if(r&&!a.deck){
 let mount=a.deck=group(o),dummy=group(mount),deck=keyboardPack(dummy,id,true);mount.add(deck);a.boardPack=deck;dummy.visible=false
 deck.position.set(0,0,0);deck.rotation.set(Math.PI/2,0,0);deck.scale.set(1.4,1.55,.86)
 styleDeck(mount,id)
 }
 if(r)shineGear(a.boardPack,t);if(a.deck){a.deck.visible=r;a.deck.rotation.y=-1.45;a.deck.position.y=-.1;a.deck.userData.trails?.forEach((m,i)=>m.scale.z=.35+.085*(i%4)+.11*Math.sin(t*5+i))}
 if(r&&a.deck){
 const f=clamp(((a===hero?runLine.air?.kick:a.remoteKick)??0)/.25,0,1)
 a.deck.rotation.order='YXZ';a.deck.rotation.z=f*2*Math.PI
 a.deck.position.y-=Math.sin(f*Math.PI)*.155
 }
 o.rotation.y+=rot+(r?1.45:0)
 a.torso.rotation.z=0
 a.legs.forEach(({leg,shin},i)=>{
 let s=i?1:-1,{arm,elbow}=a.arms[i]
 leg.rotation.z=arm.rotation.z=0
 leg.position.set(s*.129,.844,0)
 const foot=a.legs[i].foot
 foot.rotation.set(0,0,0)
 if(r){leg.rotation.z=s*.32;leg.rotation.x=-.24;shin.rotation.x=.64;a.torso.position.y=.7;a.torso.rotation.y=-.64;a.torso.rotation.x=.22;arm.rotation.z=s*.98;if(h>.16&&!(a===hero&&runLine.air?.drop84)){leg.rotation.x=-.65;shin.rotation.x=1.38;arm.rotation.z=i?2.36:-.19;a.torso.position.y=.51;a.torso.rotation.z=.32;arm.rotation.x=-.51}}
 if(r){
 // Align both soles with the deck even on the tucked pose.
 const crouch=a===hero?holdJump!==null&&(!jumpY||slide?.kind==="rail"):a.remoteCrouch
 if(a===hero&&braking48>0&&!h){a.torso.rotation.z=-.36;a.torso.rotation.x=-.14;arm.rotation.z=s*1.22}
 if(crouch){
  // proportional knee bend: light crouch on a tap, full crouch when charged
  const ck=a===hero&&!jumpY?clamp(.3+.7*(charge48/100),.3,1):1
  leg.rotation.x=-.24-.62*ck;shin.rotation.x=.64+.98*ck;leg.rotation.z=s*(.32+.11*ck);a.torso.position.y=.7-.27*ck;a.torso.rotation.x=.22+.46*ck;arm.rotation.z=s*(.98-.64*ck);arm.rotation.x=-.62*ck
 }
 const bent=h>.16&&!(a===hero&&runLine.air?.drop84)||crouch
 leg.position.y=crouch?(.749-.199*(a===hero&&!jumpY?clamp(.3+.7*(charge48/100),.3,1):1)):bent?.62:.749
 leg.position.z=-s*.042-(bent?.03:0)
 const kick=a===hero?runLine.air?.kick:a.remoteKick
 if(kick!=null&&kick<.32){
 const f=kick/.32,reach=Math.sin(Math.PI*clamp(f/.45,0,1)),tuck=Math.sin(Math.PI*clamp(f/(i?.84:1),0,1))
 leg.rotation.x-=tuck*(i?.61:.36);shin.rotation.x+=tuck*(i?.72:.45)
 leg.rotation.z+=s*(i?.18*tuck:.52*reach)
 leg.position.y+=.095*tuck
 arm.rotation.z=s*(1.05+(i?.86:.27)*tuck);arm.rotation.x=-.35+s*tuck*.56
 a.torso.rotation.z=.17+.19*Math.sin(f*Math.PI);a.torso.rotation.x=.28
 }
 foot.quaternion.copy(leg.quaternion).multiply(shin.quaternion).invert()
 foot.rotateY(-s*.18)
 }
 if(g==='seat'){leg.rotation.x=-1.49;leg.rotation.z=0;shin.rotation.x=1.48;a.torso.position.y=.66;arm.rotation.z=s*.23}
 if(g==='heart'){arm.rotation.z=s*2.49;elbow.rotation.z=s*1.38}
 else{elbow.rotation.z=0;if(g==='stretch')arm.rotation.z=s*(2.82+.14*Math.cos(t*2));if(g==='cheer')arm.rotation.z=s*(2.18+.43*Math.cos(t*9))}
 if(g==='wave'&&i){arm.rotation.z=2.27+.24*Math.sin(t*9);elbow.rotation.x=-.43}
 if(g==='dance'){arm.rotation.z=s*(1.2+.86*Math.cos(t*6));a.torso.rotation.z=.24*Math.sin(t*6)}
 })
 if(a.wasGrip85)a.face.rotation.y=a.face.rotation.z=0
 const grip=r?(a===hero?runLine.air?.grip85:a.grip85):0
 if(grip)grabPose85(a,grip)

 a.wasGrip85=!!grip
 if(!r&&!h&&g==='headspin')break79(a,g,t)
 if(!r&&!h&&(g==='toprock'||g==='kickstep'))steps80(a,g,t)
}
function break79(a,g,t){
 const o=a.o,flare=g==='flare',mill=g==='mill',hand=g==='1990'
 const q=t*(flare?5.2:mill?6.1:hand?8.4:10),wave=Math.sin(q),sweep=Math.cos(q)
 a.breaking=true;a.pack.visible=false
 a.torso.position.y=.84;a.torso.rotation.set(0,0,0)
 o.rotation.order='YXZ'
 o.rotation.y+=q
 // Flare transfers support between palms. Windmill rolls across the shoulders.
 o.rotation.x=flare?.19+.24*sweep:mill?2.06+.2*Math.cos(2*q):hand?.13:.045
 o.rotation.z=flare?.42*wave:mill?.64*wave:Math.PI+(hand?.19+.055*wave:.04*wave)
 for(let i=0;i<2;i++){
 const side=i?1:-1,{leg,shin,foot}=a.legs[i],{arm,elbow}=a.arms[i]
 if(flare){
 const lift=Math.max(0,side*wave)
 leg.rotation.set(-side*1.24*sweep,0,side*(1.53+.42*side*wave),'ZXY')
 shin.rotation.x=.08+.14*lift
 arm.rotation.set(.1+.31*sweep,0,side*(.32+1.14*lift))
 elbow.rotation.x=-.16-.92*lift
 }else if(mill){
 leg.rotation.set(side*(.57+.4*sweep),0,side*(1.04+.19*wave),'ZXY')
 shin.rotation.x=.14+.27*Math.max(0,side*sweep)
 arm.rotation.set(-.56-.52*side*wave,0,side*(2.04+.44*side*sweep))
 elbow.rotation.x=-1.18+.35*wave
 }else{
 leg.rotation.set(side*(.31+.26*wave),0,side*(hand?.31+.24*sweep:.62+.24*wave))
 shin.rotation.x=i?.24:.97+.47*sweep
 arm.rotation.set(hand&&i?0:-.54,0,side*(hand?(i?Math.PI-.10:1.23+.29*sweep):1.08))
 elbow.rotation.x=hand&&i?-.04:-.68
 }
 foot.rotation.x=.12
 }
 // Compute the low contact from this rig rather than a fixed lift.
 o.updateWorldMatrix(true,false)
 const baseY=o.matrixWorld.elements[13],pt=new v3()
 let floor=Infinity
 function contact(part,y,r){part.updateWorldMatrix(false,false);floor=Math.min(floor,pt.set(0,y,0).applyMatrix4(part.matrixWorld).y-baseY-r)}
 contact(a.torso,.53,.2);contact(a.face,.035,.32)
 for(const {arm,elbow} of a.arms){contact(arm,0,.13);contact(elbow,-.323,.095)}
 for(const {leg,shin,foot} of a.legs){contact(leg,0,.16);contact(shin,0,.11);contact(foot,0,.115)}
 a.breakOffset=-floor;o.position.y-=floor
}
function advanceWorld(t){
 let charge=holdJump===null?0:Math.min(100,Math.floor((performance.now()-holdStart)/2.5))
 if(charge48!==charge){
 charge48=charge
 const jump=$('leapBtn')
 jump.style.backgroundImage=charge?'linear-gradient(90deg,#267268 '+charge+'%,transparent '+charge+'%)':''
 jump.textContent=charge===100?tr('킥플립','FLIP'):tr('점프','Jump')
 }
 if(jet84||swim84())return rain88(t)
 if(place===3)return
 noHook=Math.max(0,noHook-delta);if(!slide&&(jumpY||upV)){const priorY=jumpY;upV-=17*delta;jumpY=Math.max(0,jumpY+upV*delta)
 let a=runLine.air
 if(a){
 if(a.peak9==null)a.peak9=jumpY+(upV>0?upV*upV/34:0)
 if(a.flip){
 const f=a.flip,left=flightLeft91()
 // steady rotation that finishes just before touchdown (never chains a second flip)
 if(left<=.06)f.elapsed=f.duration
 else if(f.elapsed<f.duration)f.elapsed=Math.min(f.duration,f.elapsed+delta)
 }
 if(a.kick!=null)a.kick+=delta
 a.peak=Math.max(a.peak,jumpY+ramp(px,pz))
 let steer=stick[0]+(keysDown.d||keysDown.arrowright?1:0)-(keysDown.a||keysDown.arrowleft?1:0)
 if(!grabAir85(a,steer)&&!a.flip&&!a.turn&&Math.abs(steer)>.62&&(upV>1||a.jetDrop88))a.turn=Math.sign(steer)
 if(a.turn){
 // Steering: whole-turn spin scaled by air height — 360° on normal air, 720° on high ramp air
 const step=Math.PI*2,remaining=flightLeft91()
 let angle=Math.abs(spinY)
 if(a.spinGoal91==null){const peak=Math.max(a.peak9||0,jumpY+(upV>0?upV*upV/34:0));a.spinGoal91=step*(peak<4.6?1:2)}
 const gap=a.spinGoal91-angle
 if(a.lastSpin91!==a.spinGoal91||remaining>.94){
  a.lastSpin91=a.spinGoal91
  a.finish91=remaining+delta<.82
 }
 const held=Math.abs(steer)>.62
 const increment=held&&a.finish91?gap*delta/(remaining+delta):delta*Math.max(step/.58,gap/Math.max(.05,remaining))
 spinY=a.turn*(remaining<=.004?a.spinGoal91:Math.min(a.spinGoal91,angle+increment))
 }
 }
 if(priorY>=.58&&jumpY<.58&&upV<0&&!path&&courseNames[place]&&px>-15&&px<1&&Math.abs(pz-railZ)<.5){
 if(ride&&noHook<=0&&(!a?.flip||a.flip.elapsed>=a.flip.duration))hook('rail',Math.sign(Math.sin(heading))||1,1)
 else pz=railZ+(pz<railZ?-1:1)*.5
 }
 if(upV<=0&&place===15&&!slide){
 const snap=rioHook86(px,pz,priorY)
 if(slide){[px,pz]=snap;level84=elevation84(px,pz)}
 else rioSeparate86()
 }
 if(upV<=0)settleStreet()
 if(!jumpY){if(hero)hero.lead93=0;repeat83=null;if(a?.flip&&a.flip.elapsed>=a.flip.duration)goal("flip");flowLand();upV=spinY=0}}
 lightsFX.forEach((a,j)=>{if(place===4)a.scale.y=3.26+.26*Math.sin(3*t+j);else a.scale.y=1+.32*Math.sin(t*10+j)})
 wild.forEach(({o,j,roo})=>{
 let duel=roo&&j>1&&Math.sin(t*.35)>.52,s=t*(roo?1:.4)+j*1.6
 o.position.set(duel?12+(j===2?-1:1)*(.75+.12*Math.sin(s*10)):Math.sin(s*.32)*(roo?9:6)+j*(roo?5:2)-9,roo?Math.abs(Math.sin(s*4))*(duel?.18:.85):0,-5-j%3*2+(duel?j%3*2:Math.sin(s)))
 if(o.position.x>3&&o.position.x<23&&o.position.z>-8.3)o.position.z=-8.3
 o.rotation.y=duel?(j===2?1:-1)*1.57:Math.atan2(Math.cos(s*.32)*3,Math.cos(s));o.rotation.x=duel?.31*Math.sin(t*9+j*3):.13*Math.cos(s*4)
 })
 rain88(t)
}
function rain88(t){
 if(!rainFX)return
 let wetNow=place!==5&&Date.now()/1000%300<46
 wet+=((wetNow?1:0)-wet)*delta
 rainFX.visible=wet>.1
 if(!continent)for(let l of scene.children)if(l.isLight)l.intensity=(l.userData.dry??=l.intensity)*(1-wet*.42)
 if(localAmbient?.bus)localAmbient.bus.gain.value=prefs.env*(1+wet*2)
 if(!rainFX.visible)return
 rainFX.position.set(px,ramp(px,pz)+Math.max(0,jumpY-2),pz)
 rainFX.children.forEach((m,j)=>{let y=9-(t*12+j*.71)%9;m.position.y=y<.54?.03:y;m.scale.set(y<.54?.091:.009,y<.54?.025:.29,.009)})
}
function startWeather(){
 rainFX=null;wet=0;if(place===14&&christmas83)return;if(!(area84()||place===14||onLand(place)))return
 rainFX=group(scene);rainFX.visible=false
 for(let j=0;j<130;j++)box(rainFX,rnd()*18-9,0,rnd()*18-9,.01,.26,.01,'!#9bbed5')
}
function destination(ctx){
 if(ctx!==ac||place!==9)return monitor74(ctx)
 if(!ctx.cavern){let g=ctx.createGain(),d=ctx.createDelay(),f=ctx.createGain();d.delayTime.value=.24;f.gain.value=.42;g.connect(monitor74(ctx));g.connect(d).connect(f);f.connect(d);f.connect(monitor74(ctx));ctx.cavern=g}
 return ctx.cavern
}
function caveAudio(){
 if(!ac||!master)return
 if(ac.caveSend){master.disconnect(ac.caveSend);ac.caveSend=null}
 if(place===9){let d=ac.createDelay(),f=ac.createGain();d.delayTime.value=.31;f.gain.value=.38;master.connect(d).connect(f);f.connect(d);f.connect(monitor74(ac));ac.caveSend=d}
}
function roadMap(){
 let bar=document.createElement('div');bar.className='row'
 if(courseNames[place]){
 let btn=document.createElement('button');btn.className='accent';btn.textContent='▶ FLOW · '+courseNames[place];btn.onclick=startLine;bar.append(btn)
 let rail=document.createElement('button');rail.textContent=tr('펜스','Fence');rail.onclick=railStart;bar.append(rail)
 let help=document.createElement('button');help.textContent='FLOW ?';help.onclick=flowGuide;bar.append(help)
 }
 if(place===8||place===9){let b=document.createElement('button');b.textContent='↩ EXIT';b.onclick=()=>spots.find(s=>s.n==='EXIT').action();bar.append(b)}
 if(bar.children.length)$('map').before(bar)
}
function districtCostume(a,j){
 if(j===3||j===7)a.dog=animalModel(j===3?0:1)
 if(j!==0&&j!==6&&place!==5)return
 let t=a.torso,c=['#b05a39','#75479e','#b55133','#a05748','#ba395a','#8d623b','#665036','#166c98'][place]||'#282639'
 if([1,2,4,5,7].includes(place)){
 mesh(t,jacketForm,0,.32,0,.356,.67,.257,place===4?ivory:c)
 mesh(t,cone,0,-.018,0,.49,.94,.34,c)
 cyl(t,0,.16,0,.376,.14,.284,place===1?'#ffad75':'#efbf66')
 for(let d of [-1,1])link(t,[d*.14,.62,.21],[0,.42,.26],.026,ivory)
 if(place===4){link(t,[0,.45,.28],[.16,.09,.29],.035,c);link(t,[0,.44,.28],[-.13,.32,.28],.042,c)}
 if(place===7)cyl(a.face,0,.34,0,.34,.13,.34,'#8a3148')
 if(place===5&&j%3===0){let pole=group(t,.51,.27,0);cyl(pole,0,0,0,.024,1.88,.024,'#805237');mesh(pole,cone,0,1,0,.084,.24,.07,ivory)}
 }else{cyl(a.face,0,.24,0,.48,.06,.48,c);cyl(a.face,0,.32,0,.31,.17,.31,c);link(t,[-.15,.62,.21],[.14,.38,.22],.054,'#c73131')}
}
function wanderTalk(){
 if(playing)return
 let a=walkers.find(a=>a.o.visible&&Math.hypot(a.o.position.x-px,a.o.position.z-pz)<1.96)
 if(!a)return
 near={n:tr('인사','Say hi'),action:()=>{a.route.rest=performance.now()/1000+4;a.route.hello=a.route.rest;toast(a.dog?tr('우리 강아지도 네 음악을 좋아해!','My dog loves your music!'):tr('다음엔 여기서 한 곡 들려줘.','Play something for us here sometime.'))}}
}
function styleDeck(mount,id){
 let c=gearColor[id]||ivory
 if(id===25)return
 if(id===26){for(let s of [-1,1])for(let j=0;j<7;j++)ball(mount,s*.31,0,.19*j-.56,.07,.06,.09,ivory);return}
 if(id<4||id>=13&&id<21)return
 for(let d of [-1,1]){
 let edge=box(mount,d*.27,-.04,-.35,.031,.022,1.32,'!'+c)
 if(id>=10)for(let n=0;n<5;n++){
 let m=mesh(mount,gemGeo,d*(.31+.055*Math.sin(n*.9)),0,.31-n*.23,.061,.053,.13,n%2?'!'+c:'!#fffceb');m.rotation.y=d*.27}
 if(id>=21)for(let n=0;n<4;n++){
 let trail=box(mount,d*(.249-.043*n),-.056,-.97-n*.02,.023,.018,.48+n*.07,id===28?['!#a1fff8','!#6dbef4','!#ad82ff','!#ff8cf6'][n]:'!'+c)
 ;(mount.userData.trails??=[]).push(trail)}
 }
}
let releaseSeen=false
setInterval(async()=>{
 if(!live||document.hidden||releaseSeen||spray48||rec83||recording||recorder||running||$('modal').open)return
 try{
 let r=await fetch('./release.json',{cache:'no-store'});if(!r.ok||!(r.headers.get('content-type')||'').includes('json'))return
 let data=await r.json()
 if(data.build&&data.build!=='jjam94'&&!recording&&!recorder&&!rec83&&!running&&!$('modal').open){
 releaseSeen=true;popup(tr('업데이트가 도착했어','Update ready'),'<p>'+tr('작업을 저장한 뒤 다시 시작해 줘.','Save your work before restarting.')+'</p><button onclick="closeBox()">'+tr('나중에','Later')+'</button> <button onclick="persistSong();rememberSpot(true);allowExit88=true;location.reload()">'+tr('다시 시작','Restart')+'</button>')
 }
 }catch{}
},180000)
let boardMoving=false
function boardSound(speed){
 if(typeof customBoardCue13==='function'&&customBoardCue13(speed))return
 hoverAudio(speed)
 const moving=ride&&!playing&&speed>.2
 if(moving===boardMoving||!ac)return
 boardMoving=moving
 let o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime
 o.type='triangle';o.frequency.value=moving?110:295;o.frequency.exponentialRampToValueAtTime(moving?295:90,t+.24)
 g.gain.value=0;g.gain.linearRampToValueAtTime(.13*prefs.env,t+.03);g.gain.exponentialRampToValueAtTime(.0001,t+.33)
 o.connect(g).connect(monitor74(ac));o.start(t);o.stop(t+.34)
}
let motor48=null,coast48=null,braking48=0
function hoverAudio(speed){
 if(typeof customBoardLoop13==='function'&&customBoardLoop13(speed))return
 if(!ac)return
 const active=ride&&!playing&&!document.hidden&&!$('modal').open
 if(!active&&!motor48)return
 if(!motor48){
 const out=ac.createGain(),base=ac.createOscillator(),whine=ac.createOscillator(),air=ac.createBufferSource(),filter=ac.createBiquadFilter(),wind=ac.createGain(),soft=ac.createGain()
 out.gain.value=wind.gain.value=0;soft.gain.value=.24
 base.type='sine';whine.type='triangle';base.connect(out);whine.connect(soft).connect(out)
 air.buffer=ac.createBuffer(1,ac.sampleRate,ac.sampleRate)
 const b=air.buffer.getChannelData(0);for(let i=0;i<b.length;i++)b[i]=Math.random()*2-1
 air.loop=true;filter.type='bandpass';filter.Q.value=1.6;air.connect(filter).connect(wind).connect(out)
 out.connect(monitor74(ac));for(let src of [base,whine,air])src.start()
 motor48={out,base,whine,air,filter,wind}
 }
 const {out,base,whine,air,filter,wind}=motor48,t=ac.currentTime,k=Math.min(1,speed/9),f=64+76*k+(jumpY?16:0)
 if(!active){out.gain.setTargetAtTime(0,t,.05);for(let src of [base,whine,air])src.stop(t+.32);motor48=null;return}
 base.frequency.setTargetAtTime(f,t,.09);whine.frequency.setTargetAtTime(f*2.008,t,.115)
 filter.frequency.setTargetAtTime(360+1070*k,t,.1);wind.gain.setTargetAtTime(k*.88+(braking48?.65:0),t,.05)
 out.gain.setTargetAtTime(prefs.env*(.019+k*.145)*(activeBus?.48:1),t,.08)
}
