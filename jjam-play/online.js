let key='',loginId=newId(),saveSeq=0,switched=false,leaving=false
let peers=new Map(),connected=false,events=[],seqNo=0,saveTimer,chatMode='chat',reply=0,lastFeed='',busy=false,chatTime=0,epoch=Date.now()
async function api(op,data={},k=key){
 if(op==='save')++saveSeq
 return firebaseApi(op,data,k)}
let lastSync=0,spotDirty=false
function rememberSpot(force=false){
 tick81()
 if(switched||leaving||!live||localStorage[slot+'jamKey']!==key)return
 const spot=[place,px,pz,yaw,pitch,heading,altitude,ground,...frame.toArray()]
 if(spot.some((n,i)=>n!==me.lastSpot?.[i])){
 me.lastSpot=spot;saveMe();spotDirty=true
 }
 if(force||(spotDirty&&Date.now()-lastSync>8000)){
 lastSync=Date.now();spotDirty=false;clearTimeout(saveTimer)
 api('save',{data:me}).catch(()=>spotDirty=true)
 }
}
setInterval(()=>{if(!document.hidden)rememberSpot()},800)
function queueSave(){if(switched||leaving)return;clearTimeout(saveTimer);saveTimer=setTimeout(()=>api('save',{data:me}).catch(()=>toast(tr('기기에만 저장됨','Local save only'))),450)}
function recovery(){popup(tr('개인 세이브 코드','Private save code'),tr('다른 기기로 외형과 지갑, 반려동물을 옮길 때 써. 이 코드가 있으면 누구나 네 정보를 바꿀 수 있어. 절대 공유하지 마.','Transfer your appearance, wallet and pet. Never share this secret. Anyone with it can control your profile.')+'<p><input readonly id=secret style="width:100%" value="'+key+'"></p><button onclick="copyText(key)">'+tr('복사','Copy')+'</button>');keep()}
async function copyText(x){try{await navigator.clipboard.writeText(x);toast(tr('복사 완료','Copied'))}catch{await input97('Copy',x)}}
async function recover(){
 if(entering)return
 let k=(await input97(tr('개인 세이브 코드 입력','Private save code')))?.trim()
 if(!k)return
 try{
 const s=listSlots().find(s=>localStorage[s+'jamKey']===k)??slotPrefix+newId()+'_'
 if(!/^[a-f0-9]{64}$/.test(k))throw Error()
 let r=await api('load',{},k),p=JSON.parse(r.data)
 if(!p?.name)throw Error()
 if(!live)return enterProfile(s,k,p,p.name)
 if(k===key||!await ask97(tr('이 기기에 캐릭터를 추가하고 시작 화면으로 돌아갈까?','Add this character and return to the title?')))return
 if(!localStorage[s+'jamKey']){localStorage[s+'jamKey']=k;localStorage[s+'jamPerson']=r.data}
 location.reload()
 }catch{notice97(tr('코드와 연결 상태를 확인해 줘.','Check your code and connection.'))}
}
function appearance(){let {name,skin,shirt,pants,shoe,hat,eyes,hair,dye,fit,sex,face,case:c,pet}=me;return {expression88:me.expression88,build83:me.build83,bandTint85:me.bandTint85,band83:me.band83,low83:me.low83,piano:unlocked('piano'),design:me.design,tint:me.tint,phones:me.phones,chain:me.chain,bracelet:me.bracelet,ring:me.ring,name,skin,shirt,pants,shoe,hat,eyes,hair,dye,fit,sex,face,case:c,pet:pet&&!me.hidePet?{type:pet.type,name:pet.name,wear:pawSet(pet.wear)}:null}}
function emitNote(ev,at=ac.currentTime){if(ev[0]>=builtins||soloOrbit())return;events.push([++seqNo,Date.now()-epoch+(at-ac.currentTime)*1000,...ev.slice(0,4),ev[6]]);events=events.slice(-24)}
function parsePeer(d){
 let v=d.p;if(!v||!Number.isFinite(d.x)||!Number.isFinite(d.z))throw 0
 let p={expression88:clamp(v.expression88|0,0,4),build83:clamp(v.build83|0,0,2),bandTint85:validDye(v.bandTint85)?v.bandTint85:null,band83:clamp(v.band83|0,0,7),low83:!!v.low83,piano:v.piano===true,design:safeStyle(v.design),tint:validDye(v.tint)?v.tint:null,name:String(v.name).slice(0,16),pet:v.pet&&{wear:pawSet(v.pet.wear),type:clamp(v.pet.type|0,0,11),name:String(v.pet.name).slice(0,15)}}
 for(let k of ['skin','shirt','pants','shoe','hat','eyes','hair','dye','fit','sex','face','case'])p[k]=clamp(v[k]|0,0,k==='case'?pianoNames.length-1:k==='skin'?4:k==='hair'?24:k==='fit'?3:k==='eyes'?5:['shirt','shoe','pants'].includes(k)?(k==="shoe"?47:59):11)
 for(let k of extrasWear)p[k]=clamp(v[k]|0,0,7);return p}
function removePeer(a){scene?.remove(a.m.o);if(a.pet)scene.remove(a.pet)}
function receive(rows){
 let keepIds=new Set()
 for(let [id,d] of rows){try{
 if(area84()||place===14)watchInk(id,d.ink)
 if(place===14&&Math.hypot(d.x-px,d.z-pz)>40)continue
 if(onLand(place)){
 let dx=wrappedDX(d.x-worldX(place,px))
 if(Math.abs(dx)>35)continue
 watchInk(id,d.ink)
 d.x=px+dx
 }
 let p=parsePeer(d),str=JSON.stringify(p),a=peers.get(id)
 if(!a||a.epoch!==d.epoch){
 if(a)removePeer(a)
 a={p,str,m:peerBody97(p),last:0,epoch:d.epoch,pet:p.pet?dressAnimal(animalModel(p.pet.type),p.pet.wear):null}
 a.m.o.position.set(d.x,0,d.z);peers.set(id,a)
 }else{
 if(a.str!==str){
 const {name,pet,...look}=p,{name:oldName,pet:oldPet,...before}=a.p
 if(JSON.stringify(look)!==JSON.stringify(before)){peerBody97(p,a.m);a.home=null}
 if(pet?.type!==oldPet?.type||JSON.stringify(pet?.wear)!==JSON.stringify(oldPet?.wear)){
 a.pet?.removeFromParent()
 a.pet=pet?dressAnimal(animalModel(pet.type),pet.wear):null
 }
 a.p=p;a.str=str
 }
 if(a.m.o.parent!==scene)scene.add(a.m.o)
 if(a.pet&&a.pet.parent!==scene)scene.add(a.pet)
 }
 if(place===14)seenSnow88(a,d.snow88)
 a.sprint91=!!d.sprint91;a.mode84=d.vehicle84|0;a.can=safeCan(d.can);a.aud=clamp(d.aud|0,0,10);a.ride=!!d.ride;a.m.grip85=clamp(+d.grab85||0,0,1);a.kick=Number.isFinite(d.kick)?performance.now()-clamp(d.kick,0,1)*1000:null;a.crouch=!!d.crouch;a.slide=a.ride&&['rail','wall'].includes(d.slide)?d.slide:null;a.side=d.side===-1?-1:1;a.flip=a.ride?clamp(+d.flip||0,0,Math.PI*2):0;a.spin=Number.isFinite(d.spin)?clamp(d.spin,-pi,pi):0;a.h=clamp(+d.h||0,-5,90);a.pose=String(d.pose||"").slice(0,10);keepIds.add(id);a.id=id;a.x=place===3?clamp(d.x,-68,68):onLand(place)?d.x:clampX(d.x);a.z=place===3?clamp(d.z,-69,72):clampZ(d.z);a.alt=place===3?clamp(+d.alt||0,-20,52):0;a.g=d.g??-1;a.q=Array.isArray(d.q)&&d.q.length===4&&d.q.every(Number.isFinite)?new T.Quaternion(...d.q).normalize():new T.Quaternion();a.yaw=Number(d.yaw)||0;a.talk=String(d.talk||'').slice(0,110);a.play=!!d.play;a.bpm=Number.isInteger(d.beat)&&d.beat>=50&&d.beat<=210?d.beat:0;a.voice=d.voice;samplePeer83(a,d);if(d.quick&&a.quick!==d.quick&&a.talk&&distance(a)<12){a.quick=d.quick;chatToast(a.p.name,a.talk)}stageRig(a)
 for(let e of d.events.slice(-24)){
 if(!Array.isArray(e)||e.length!==7||!e.every(Number.isFinite))continue
 let [n,t,i,pitch,l,h,v]=e;if(n<=a.last)continue;a.last=n
 if(distance(a)>10||soloOrbit()||d.t-t>1400||!Number.isInteger(i)||i<0||i>=builtins||Math.abs(pitch)>60||l<0||h>1||l>=h||v<.25||v>2)continue
 let now=ac.currentTime
 if(linked&&a.bpm===tempo&&Number.isFinite(d.stamp)){
 let delay=(d.stamp+(t-d.t)-jamNow())/1000+240/tempo
 if(delay<-.04||delay>240/tempo+.45)continue
 sound([i,pitch,l,h,0,1,v],now+Math.max(.005,delay),ac,master,prefs.friends*(1-distance(a)/10),1.55,true);continue}
 if(!a.ref||a.ref+t/1000<now-.09||a.ref+t/1000>now+1)a.ref=now+.065-t/1000
 a.hit=performance.now();sound([i,pitch,l,h,0,1,v],Math.max(now,a.ref+t/1000),ac,master,prefs.friends*(1-distance(a)/10),1.55,true)
 }}catch{}}
 for(let [id,a] of peers)if(!keepIds.has(id)){removePeer(a);peers.delete(id)}
}
function renderPeers(t){for(let a of peers.values()){let o=a.m.o,c=o.position,d=Math.hypot(a.x-c.x,a.z-c.z);if(a.flipOffset)c.sub(a.flipOffset);a.m.breakOffset=0;let beforeFlip;const pose83=peerPose83(a,c);o.rotation.set(0,pose83.yaw,0,"YXZ");animate(a.m,a.mode84===1?0:a.sprint91&&pose83.speed>1?6.9:pose83.speed,t,a.play?.65+Math.sin(t*7)*.34:0);if(place!==3)c.y=pose83.h+(a.ride?(a.slide==='rail'?.55:hoverLift(t)):0);a.m.remoteKick=a.kick==null?null:(performance.now()-a.kick)/1000;a.m.remoteCrouch=a.crouch;poseBody(a.m,a.ride,a.pose,a.slide?0:a.h,a.spin,t,a.p.case);stride93(a.m,a.sprint91&&pose83.speed>1,pose83.flight93,!a.ride&&!a.play&&!a.pose&&!a.mode84&&place!==3);wearCan(a.m,a.can,t);showHeld83(a.m,a.held83,t);sit83(a.m,a.sitting83&&!a.ride);a.m.pack.visible=!a.ride&&a.p.piano&&!a.m.breaking;beforeFlip=c.clone();flipPose(a.m,a.yaw,a.flip);a.flipOffset=c.clone().sub(beforeFlip);vehicle84(a.m,a.mode84,t,a.p.case);if(place===14)winterPose88(a.m,a.snow88);if(a.slide)slidePose(a.m,a.slide,a.side,t);if(place===3){c.y+=(a.alt-c.y)*Math.min(1,delta*7);if(a.g===-1&&!a.ride)floatPose(a.m,t,Math.min(1,d*.5));else{a.m.shadow.visible=true;a.m.arms.forEach(h=>h.arm.rotation.z=0)}o.quaternion.premultiply(a.q)}tag(...new v3(0,2.17,0).applyQuaternion(a.q).add(c).toArray(),(a.voice&&speaking(a.id)?'🔊 ':'')+a.p.name+score88(a.snow88)+(a.bpm?' ♫ '+a.bpm:''),'#81ffe8',a.talk);if(a.pet){petMotion(a.pet,t,d*3);a.pet.position.set(c.x-.68,c.y,c.z+.16);tag(c.x-.68,c.y+.89,c.z,a.p.pet.name)}}}
function population(r){
 let label=r?tr('전체 '+r.total+' · 여기 '+r.here,'Online '+r.total+' · Here '+r.here):tr('연결 중…','Connecting…')
 $('population').textContent=label
 if($('onlineCount'))$('onlineCount').textContent=label
}
let timer89,urgent89=false
function expedite89(){
 if(!netStarted||!live)return
 if(busy){urgent89=true;return}
 clearTimeout(timer89);timer89=setTimeout(pulse,0)
}
async function pulse(){
 clearTimeout(timer89)
 if(!live||switched||leaving||busy||document.hidden)return;busy=true;let city=place
 const sent=performance.now()
 try{let data={flight93:flight93(),sprint91:running88()&&!jumpY&&boardSpeed>5.1,snow88:snowPacket88(),vehicle84:mode84(),district:place,held83:heldPacket83(),sit83:seated83&&!ride,can:canState(),ink:inkPacket(),grab85:runLine.air?.grip85,kick:runLine.air?.kick,crouch:holdJump!==null,slide:slide?.kind,side:slide?.side,flip:flipAngle(),spin:spinY%(2*Math.PI),ride:ride&&!playing,h:ski84?terrain84.sea+jumpY-.29:swim84()?terrain84.sea-1.21-dive84:jumpY+ramp(px,pz),pose:gesture,aud:guestCount,q:frame.toArray(),g:ground,alt:altitude,beat:linked?tempo:0,stamp:jamNow(),quick:quickId,voice:voiceFlag(),p:appearance(),x:onLand(place)?worldX(place,px):px,z:pz,epoch,yaw:playing||spray48?yaw+Math.PI:heading,t:Date.now()-epoch,talk:performance.now()<bubbleUntil?ownBubble:'',play:playing,events}
 let rows=await api('meet',{data});if(city===place||onLand(city)&&onLand(place)){clockSample(sent,rows.server);receive(rows.rows);voiceUpdate(rows);population(rows);connected=true;checkReplies()}}catch{connected=false;population()}
 finally{
 busy=false
 const fighting=place===14&&arena88?.active
 const interval=fighting?95:peers.size?150:1100
 const wait=urgent89?0:!connected?800:Math.max(35,interval-(performance.now()-sent))
 urgent89=false;timer89=setTimeout(pulse,wait)
 }
}
let netStarted=false
function startNetwork(){population();events=[];receive([]);if(!netStarted){netStarted=true;pulse()}}
document.onvisibilitychange=()=>{tick81();if(document.hidden){bankFlow();closeVoice();rememberSpot(true);resetMove();finish();quietBand();ac?.suspend();$('opening').pause()}else{if(!live)startTheme();ac?.resume();if(!busy)pulse()}}
window.addEventListener('pagehide',()=>{rememberSpot(true);persistSong();if(live)firebaseApi('leave',{},key).catch(()=>{})})
function nestPosts(arr){
 const byId=new Map(arr.map(p=>[p.id,{...p,children:[]}]))
 let roots=[],out=[]
 for(let p of byId.values()){
 const parent=byId.get(p.parent)
 if(parent&&parent.id<p.id)parent.children.push(p)
 else roots.push(p)
 }
 function visit(p,depth){p.depth=depth;out.push(p);p.children.forEach(v=>visit(v,depth+1))}
 roots.forEach(p=>visit(p,0));return out
}
function community(board='wall'){
 reply=0;chatMode=board;lastFeed=''
 popup(board==='cave'?tr('동굴 방명록','Cave notes'):tr('소통','Social'),'<p id=onlineCount>'+$('population').textContent+'</p><div class=row><button onclick="community(&quot;chat&quot;)">'+tr('채팅','Chat')+'</button><button onclick="community(\'wall\')">'+tr('방명록','Guestbook')+'</button><button class=accent onclick="copyText(location.origin+location.pathname)">'+tr('게임 링크 복사','Copy game link')+'</button></div><small>'+places[place]+' · '+(board==='chat'?tr('월드 채팅 · 공개','World chat · public'):board==='cave'?tr('동굴 · 공개','Cave · public'):tr('전체 방명록 · 공개','Global guestbook · public'))+'</small><div id=feed></div><small id=reply></small><form class=row onsubmit="sendPost(event)"><input required autocomplete=off class=space maxlength=240 id=wordsIn><button class=accent>'+tr('보내기','Send')+'</button></form>')
 refreshFeed()
}
async function refreshFeed(op='read',opts={}){
 let board=chatMode
 try{let arr=await api(op,{board,name:me.name,...opts});if(!$('feed')||board!==chatMode)return false
 let s=nestPosts(arr.reverse()).map(v=>'<div class=post style="margin-left:'+Math.min(3,v.depth)*12+'px"><b>'+esc(v.author)+'</b> <small>#'+v.id+(v.parent?' ↪ #'+v.parent:'')+'</small>　'+esc(v.body)+'<br><button onclick="replyTo('+v.id+')">↩</button>'+(v.mine?'<button onclick="editPost('+v.id+')">'+tr('수정','Edit')+'</button><button onclick="deletePost('+v.id+')">'+tr('삭제','Delete')+'</button>':'')+'</div>').join('')
 if(s!==lastFeed){lastFeed=s;$('feed').innerHTML=s;$('feed').scrollTop=$('feed').scrollHeight}return true}catch{if($('reply'))$('reply').textContent=tr('잠시 후 다시 시도해 줘.','Please try again.');return false}}
function replyTo(i){reply=i;$('reply').textContent='↩ #'+i;$('wordsIn').focus()}
async function editPost(id){let body=await input97(tr('새 내용','New text'));if(body)refreshFeed('edit',{id,body})}
async function deletePost(id){if(await ask97(tr('삭제할까?','Delete?')))refreshFeed('delete',{id})}
let postGuard4={last:0,body:'',at:0}
async function sendPost(e){e.preventDefault();let body=$('wordsIn').value.trim();if(!body)return;const now=Date.now();if(now-postGuard4.last<1800){if($('reply'))$('reply').textContent=tr('잠깐! 도배 방지 · 2초에 1번까지','Slow down · 1 post per 2s');return}if(body===postGuard4.body&&now-postGuard4.at<12000){if($('reply'))$('reply').textContent=tr('같은 글은 잠시 뒤에 다시 보내 줘','Same message · wait a moment');return}postGuard4={last:now,body,at:now};if(await refreshFeed('add',{parent:reply,body})){if(chatMode==='chat'){ownBubble=body;bubbleUntil=performance.now()+7400}$('wordsIn').value='';$('reply').textContent='';reply=0}}
setInterval(()=>{if($('feed')&&$('modal').open)refreshFeed()},2800)

function stageRig(a){
 const p=a.m.pack
 if(!a.home)a.home={parent:p.parent,pos:p.position.clone(),rot:p.rotation.clone()}
 if(a.play){
 a.m.o.add(p);p.position.set(0,1,.59);p.rotation.set(Math.PI/2,0,Math.PI/2,'XYZ')
 if(a.p.case===12)p.rotation.set(0,Math.PI,1.1)
 }else if(p.parent!==a.home.parent){a.home.parent.add(p);p.position.copy(a.home.pos);p.rotation.copy(a.home.rot)}
 p.visible=a.p.piano
}
function endDeviceSession(saved){
 if(switched)return
 switched=true;clearTimeout(saveTimer);resetMove();freeCursor()
 finish();closeVoice();quietBand();ac?.suspend();releaseSlot?.()
 const wrap=document.createElement('dialog')
 wrap.id='deviceEnd'
 wrap.innerHTML='<h2>'+ (saved?tr('서버 저장 완료','Saved to server'):tr('다른 기기에서 접속했어','Active on another device'))+'</h2><p>'+tr('이 기기의 저장을 멈췄어. 사용할 기기에서 새로 시작한 뒤 이어하기를 눌러 줘.','Saving stopped on this device. Reopen the game and continue on your chosen device.')+'</p><button class=accent>'+tr('시작 화면으로','Back to title')+'</button>'
 document.body.append(wrap);wrap.oncancel=e=>e.preventDefault();wrap.querySelector('button').onclick=()=>location.reload();wrap.showModal()
}
async function saveAndSwitch(){
 if(leaving||switched)return
 let msg=$('swapMsg'),btn=$('swapDevice')
 if(recorder||recording||bonusBusy||collecting){msg.textContent=tr('녹음이나 보상 처리를 끝내고 다시 눌러 줘.','Finish recording or collecting rewards first.');return}
 bankFlow();if(playing)endShow()
 leaving=true;clearTimeout(saveTimer);btn.disabled=true
 msg.textContent=tr('서버 저장 확인 중…','Checking server save…')
 try{
 me.lastSpot=[place,px,pz,yaw,pitch,heading,altitude,ground,...frame.toArray()]
 saveMe();persistSong()
 const saved=await api('save',{data:me})
 if(!saved.stamp)throw Error()
 endDeviceSession(true)
 }catch{leaving=false;btn.disabled=false;msg.textContent=tr('저장 확인 실패. 연결을 확인하고 다시 시도해 줘.','Could not confirm save. Check connection and retry.')}
}

let lastReplyCheck=0
async function checkReplies(){
 if(Date.now()-lastReplyCheck<45000||!slot||!key)return
 lastReplyCheck=Date.now()
 let who=slot
 try{
 const note=await api('replyNotice')
 if(slot!==who||!note?.id||note.id<=Number(localStorage[who+'replySeen']||0))return
 localStorage[who+'replySeen']=note.id
 toast(note.author+tr('님이 방명록에 답글을 달았어.',' replied to your guestbook post.'))
 }catch{}
}
