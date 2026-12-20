let layout=localStorage.keyLayout||(matchMedia('(pointer:fine)').matches?'16':'8'),quickId=0,chatTimer
const keyRows=['Z','S','X','D','C','V','G','B','H','N','J','M',',','2','W','3','E','R','5','T','6','Y','7','U','I','9','O']
const codes=keyRows.map(s=>s===','?'Comma':isNaN(+s)?'Key'+s:'Digit'+s),padCodes='ZXCVASDFQWER1234'.split('').map(s=>isNaN(+s)?'Key'+s:'Digit'+s)
function releaseKeys(){for(let id of Object.keys(held))lift(id)}
let fullChoice=null
const portraitKeys=matchMedia('(orientation: portrait)')
function visibleLayout(){
 if(!document.body.classList.contains('keysFull'))return layout
 return fullChoice||(portraitKeys.matches?'rows':'16')
}
portraitKeys.addEventListener('change',()=>{
 fullChoice=null
 if(playing&&!mode&&document.body.classList.contains('keysFull'))drawKeyboard()
})
function cycleKeys(){
 if(document.body.classList.contains('keysFull')){
 fullChoice=visibleLayout()==='rows'?'16':'rows'
 render();return
 }
 layout=layout==='8'?(innerWidth<710?'rows':'16'):layout==='rows'?'16':'8';localStorage.keyLayout=layout;render()}
function expandKeys(){fullChoice=null;document.body.classList.toggle('keysFull');render()}
function drawKeyboard(){
 releaseKeys()
 const view=visibleLayout(),root=$('keys'),split=!mode&&view==='rows',wide=!mode&&view==='16',count=mode?16:view==='8'?13:27
 $('layoutBtn').textContent=mode?'16 PAD':split?'8+8':view+' ♫'
 $('layoutBtn').disabled=!!mode
 document.body.classList.toggle('stackKeys',split)
 root.replaceChildren();root.className=mode?'grid':split?'split':''
 const lines=mode?[root]:Array.from({length:split?2:1},()=>{let l=document.createElement('div');l.className='pianoLine';root.append(l);return l})
 let w=0
 for(let j=0;j<count;j++){
 let p=mode?12-4*Math.floor(j/4)+j%4:j,b=document.createElement('button');b.dataset.p=p
 let label=mode===3?names[drumSlots[p]]:mode===2?'CUT '+(p+1):notation(p+oct*12)
 if(!mode&&p%12===0)b.title=label+' · B♯'+(3+oct+Math.floor(p/12))
 if(!mode&&p%12===5)b.title=label+' · E♯'+(4+oct+Math.floor(p/12))
 let high=split&&p>=14,whites=wide?16:8
 if(!mode&&label.includes('#')){
 b.className='black';b.style.width=62/whites+'%'
 b.style.left=(100*(w-(high?8:0))-(split&&p===13?62:31))/whites+'%'
 }else w++
 b.innerHTML=esc(label)+'<small>'+(mode?'ZXCVASDFQWER1234'[p]:keyRows[p])+'</small>'
 lines[high?1:0].append(b)
 }
 $('gear').dataset.skin=me.case;$('gear').dataset.tier=me.case>=21?'wing':me.case>=6&&me.case<=12?'ice':'solid'
 let color=me.case>=13?gearColor[me.case]:me.case>=4?gemColors[me.case-4]:palette[me.case]
 $('gear').style.setProperty('--shell',color)
 $('expand').textContent=document.body.classList.contains('keysFull')?tr('축소','Exit'):tr('펼치기','Full')
}
function audition(i,b){listen(i);document.querySelectorAll('#results .auditioning').forEach(x=>x.classList.remove('auditioning'));b.classList.add('auditioning');let v=preview;v.addEventListener('ended',()=>{if(preview===v)b.classList.remove('auditioning')})}
function quickChat(){freeCursor();
 if(!live||$('modal').open)return
 fold74(false);releaseKeys();resetMove();$('quickform').hidden=false
 $('chatline').placeholder=tr('근처에 말하기 · 이번 접속 중 기록','Nearby · this session')
 $('chatline').focus()
}
function endChat(){$('chatline').blur();$('quickform').hidden=true;$('chatline').value=''}
function chatToast(name,s){
 const box=$('recentChat'),line=document.createElement('div'),by=document.createElement('b')
 const bottom=!$('chat74').classList.contains('expanded76')||box.scrollHeight-box.scrollTop-box.clientHeight<18
 by.textContent=name;line.append(by,document.createTextNode('  '+s));box.append(line)
 if(box.childElementCount>100)box.firstChild.remove()
 if(bottom||name===me.name)box.scrollTop=box.scrollHeight
 $('chat74').classList.add('received76')
 if($('chat74').classList.contains('fold'))$('quickbtn').classList.add('unread74')
}
$('quickform').onsubmit=e=>{e.preventDefault();let s=$('chatline').value.trim()
 if(s){ownBubble=s;bubbleUntil=performance.now()+7500;quickId=Date.now();chatToast(me.name,s)}endChat()}
window.addEventListener('keydown',e=>{
 if(!live||e.isComposing)return
 if(e.ctrlKey&&e.code==='KeyW'){e.preventDefault();if(!e.repeat)exit83();return}
 if(cast84&&e.code==='Space'&&!$('modal').open&&$('quickform').hidden){e.preventDefault();cast84.hold=true;return}
 if(key84(e))return
  if(spray48?.lens){e.preventDefault();spray48.lens.key(e.code);return}
 if(e.code==='Escape'&&!$('quickform').hidden){endChat();return}
 if($('modal').open&&$('insertKeys')&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!(e.target.tagName==='INPUT'&&e.target.type!=='range')&&e.target.tagName!=='TEXTAREA'){
 const n=codes.indexOf(e.code==='KeyQ'?'Comma':e.code)
 if(n>=0){e.preventDefault();if(!e.repeat)$('insertKeys').play(n,'kbd'+e.code);return}
 }
 if(spray48&&e.code==='KeyQ'&&!e.repeat&&!$('modal').open){e.preventDefault();shake83(true);return}
 if(spray48&&e.code==='KeyF'&&!$('modal').open&&$('quickform').hidden&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.target.isContentEditable){
 e.preventDefault();if(!e.repeat)spray48.sampleColor();return
 }
 const sprayControl=spray48&&e.target.tagName==='INPUT'&&['range','color'].includes(e.target.type)&&e.target.closest?.('#sprayBar')
 if(!sprayControl&&['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return
 if(spray48&&!$('modal').open&&['KeyE','KeyB'].includes(e.code)){
 if(e.ctrlKey||e.metaKey||e.altKey||e.target.isContentEditable||!$('quickform').hidden)return
 e.preventDefault()
 if(!e.repeat)spray48.selectTool(e.code==='KeyE',true)
 return
 }
 if($('modal').open){
 if($('deskBody')?.hidden){
 if($('deskKeys')){let n=(mode?padCodes:codes).indexOf(!mode&&e.code==='KeyQ'?'Comma':e.code);if(n>=0&&!e.repeat)press($('deskKeys').children[n],'kbd'+e.code)}
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
 return}
 if(!$('roll'))return
 if(e.code==='Delete'||e.code==='Backspace'){e.preventDefault();if(!e.repeat&&trackFocus&&e.code==='Delete')removeLane(sel);else if(!e.repeat&&targets().length)modify('del')}
 else if((e.ctrlKey||e.metaKey)&&e.code==='KeyZ'){e.preventDefault();historyGo(e.shiftKey)}
 else if((e.ctrlKey||e.metaKey)&&e.code==='KeyA'){e.preventDefault();scope=2;roll()}
 else if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
 else if(e.code==='ArrowUp'||e.code==='ArrowDown'){e.preventDefault();modify('pitch',e.code==='ArrowUp'?1:-1)}
 else if(e.code==='ArrowRight'||e.code==='ArrowLeft'){e.preventDefault();nextNote(e.code==='ArrowRight'?1:-1)}
 return
 }
 if(spray48&&e.code==='KeyZ'&&(e.ctrlKey||e.metaKey)&&!e.altKey&&!e.target.isContentEditable&&$('quickform').hidden){
 e.preventDefault()
 if(!e.repeat)spray48.history(e.shiftKey)
 return
 }
 if(e.code.startsWith('Control')&&!e.repeat&&!playing&&!ride&&!jet84&&!jumpY&&!cast84&&place!==3&&!down88()){
  pendingCtrl83=true;seated83=true;path=null;return
 }
 if(e.ctrlKey||e.metaKey||e.altKey)return
 if(e.code==='Escape'&&document.body.classList.contains('keysFull')){expandKeys();return}
 if(e.code==='Enter'){e.preventDefault();if(!e.repeat)quickChat();return}
 if(playing){
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle();return}
 let p=(mode?padCodes:codes).indexOf(!mode&&e.code==='KeyQ'?'Comma':e.code)
 if(p>=0&&!e.repeat){e.preventDefault();press($('keys').querySelector('[data-p="'+p+'"]'),'kbd'+e.code)}
 return
 }

 if(!spray48&&!editing&&$('quickform').hidden&&!$('modal').open&&!e.target.isContentEditable){
  if(e.code==='KeyV'&&held83){e.preventDefault();if(!e.repeat)consume83();return}
  const shortcut={KeyR:'rod84',KeyJ:'ski84',KeyT:'directTracks',KeyG:'pose74',KeyO:'opts74',KeyH:'man88'}[e.code]
  if(shortcut){
   const b=$(shortcut)
   if(b&&!b.disabled&&b.getClientRects().length){
    e.preventDefault();if(!e.repeat)b.click()
   }
   return
  }
  if(e.code==='KeyN'&&winter88()){
   e.preventDefault();if(!e.repeat)toggleSnow88(e);return
  }
  if(e.code==='Tab'&&!e.shiftKey&&stage.requestPointerLock){
   e.preventDefault()
   if(!e.repeat){
    if(document.pointerLockElement===stage){if(arena88)arena88.charge=0;freeCursor()}
    else lockMouse90()
   }
   return
  }
 }
 if(e.code==='KeyZ'&&!spray48&&!editing&&!e.target.isContentEditable&&$('quickform').hidden&&(place===14||onLand(place)||area84())){
 e.preventDefault();if(!e.repeat)jetToggle84();return
 }
 if(e.code==='KeyI'&&!e.repeat&&!spray48){e.preventDefault();myInfo();return}
 if(e.code==='KeyP'&&!editing&&!e.target.isContentEditable&&$('quickform').hidden&&(spray48||(area84()||place===14||onLand(place)))){
 e.preventDefault()
 if(!e.repeat){inspectEnd();aimSpray(e)}
 return
 }
 if(e.code==='KeyF'&&near&&!e.target.isContentEditable&&$('quickform').hidden){e.preventDefault();if(!e.repeat)talk();return}
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)jumpPress()}if(e.code==='KeyB'&&!e.repeat)rideToggle()
 let k=e.code.replace('Key','').toLowerCase();keysDown[k]=1
 if(!e.repeat&&k==='e')instrument();if(!e.repeat&&k==='m')mapView()
})
window.addEventListener('keyup',e=>{if(e.code==='KeyQ')shake83(false);if(e.code.startsWith('Control')&&!e.ctrlKey){pendingCtrl83=seated83=false}if(e.code==='Space'){if(cast84)cast84.hold=false;jumpRelease()};keysDown[e.code.replace('Key','').toLowerCase()]=false;lift('kbd'+e.code)})
window.addEventListener('blur',()=>{pendingCtrl83=seated83=false;releaseKeys()})
new ResizeObserver(()=>{if(playing)setTimeout(()=>document.body.style.setProperty('--deck',$('gear').offsetHeight+'px'),0)}).observe($('gear'))
function mailBadge(){$('inbox').textContent=me.welcomeReceived?'✉':'✉ 1';$('inbox').classList.toggle('accent',!me.welcomeReceived)}
function inboxPanel(){
 popup(tr('우편함','Inbox'),`<article class=letter><small>JJ:AM　/　01　　FROM　samsosa</small><h2>${esc(me.name)}${tr(', 이곳에 온 걸 환영해!',', welcome to JJ:AM!')}</h2><p>${tr('뉴욕 강가에 앉아 건반 하나만 눌러 봐. 옆에서 누군가 박자를 얹어 줄지도 몰라. 틀려도 괜찮아. 여기선 네가 좋아하는 소리를 찾는 게 전부니까.','Try a single note by the river in New York. Someone might join in with a beat. It’s okay to miss a note. You’re here to find the sounds you love.')}</p><p>${tr('첫 공연을 위한 작은 선물이야. 언젠가 길에서 만나면 우리 같이 한 곡 하자.','Here’s a little gift for your first show. When we cross paths, let’s play a song together.')}</p><button class=accent id=takeGift onclick="takeWelcome()" ${me.welcomeReceived?'disabled':''}>● 5,000　${me.welcomeReceived?tr('수령 완료','Claimed'):tr('코인 받기','Claim coins')}</button><p id=giftStatus></p></article>`)
}
let collecting=false
async function takeWelcome(){
 if(me.welcomeReceived||collecting)return
 collecting=true;$('takeGift').disabled=true
 try{
 clearTimeout(saveTimer)
 const balance=me.coins
 await api('save',{data:me})
 const r=await api('welcome')
 if(!r.claimed)throw Error()
 me.coins=r.balance+(me.coins-balance);me.welcomeReceived=r.claimed;keep();mailBadge()
 if($('takeGift'))closeBox()
 wake();ding();toast(tr('환영 선물  ✦  +5,000 코인','Welcome gift  ✦  +5,000 coins'))
 }catch{if($('takeGift')){$('takeGift').disabled=false;$('giftStatus').textContent=tr('연결 상태를 확인하고 다시 눌러 줘.','Check connection and try again.')}}
 finally{collecting=false}
}

// Inspection is a camera-only offset. World heading, steering and spray aim stay intact.
let inspection=null
function inspectStart(e){
 if(e.button!==2||!live||playing||editing||$('modal').open||!$('quickform').hidden)return
 e.preventDefault()
 spray48?.endMouse()
 inspection={angle:yaw,tilt:place===3?pitch+.12:orbitTilt87(),pid:e.pointerId,x:e.clientX,y:e.clientY}
 if(document.pointerLockElement!==stage&&e.pointerId!=null){try{stage.setPointerCapture(e.pointerId)}catch{}}
}
function inspectTurn(e){
 if(!inspection)return
 const unlocked86=document.pointerLockElement!==stage
 const dx=unlocked86&&Number.isFinite(e.clientX-inspection.x)?e.clientX-inspection.x:e.movementX||0
 const dy=unlocked86&&Number.isFinite(e.clientY-inspection.y)?e.clientY-inspection.y:e.movementY||0
 inspection.x=e.clientX;inspection.y=e.clientY
 inspection.angle-=dx*.006*(prefs.mouse79??1)
 inspection.tilt=clamp(inspection.tilt+dy*.004*(prefs.mouse79??1),-1.19,1.43)
}
function inspectEnd(){inspection=null}
function inspectView(camera,x,y,z){
 const {angle,tilt}=inspection
 const targetY=y+1.12,reach=(ride?4.1:3.35)*Math.cos(tilt)
 camera.position.set(x+reach*Math.sin(angle),targetY+reach*Math.tan(tilt),z+reach*Math.cos(angle))
 camera.lookAt(x,targetY,z)
}
stage.addEventListener('contextmenu',e=>{if(live&&!editing&&!$('modal').open)e.preventDefault()})
window.addEventListener('pointerdown',e=>{
 if(e.button!==2||e.pointerType!=='mouse'||e.target.closest?.('input,textarea,select,button,dialog,[contenteditable=true]'))return
 inspectStart(e)
},true)
window.addEventListener('pointermove',e=>{
 if(!inspection||document.pointerLockElement===stage||e.pointerId!==inspection.pid)return
 inspection.pointer86=true;inspectTurn(e)
},true)
window.addEventListener('contextmenu',e=>{if(inspection)e.preventDefault()},true)
stage.addEventListener('mousedown',e=>{if(!inspection)inspectStart(e)})
window.addEventListener('mouseup',e=>{if(e.button===2)inspectEnd()})
window.addEventListener('pointerup',e=>{if(e.button===2)inspectEnd()})
window.addEventListener('pointercancel',inspectEnd)
window.addEventListener('blur',inspectEnd)
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==stage)inspectEnd()})
function freeCursor(){inspectEnd();if(document.pointerLockElement===stage)document.exitPointerLock()}
function lockMouse90(){
 if(document.pointerLockElement===stage||!stage.requestPointerLock)return
 const fail=()=>toast(tr('마우스 잠금이 제한됐어 · 화면을 드래그해 조준','Mouse lock unavailable · drag to aim'))
 try{stage.requestPointerLock()?.catch(fail)}catch{fail()}
}
stage.addEventListener('click',e=>{
 if(spray48||!live||playing||editing||$('modal').open||!$('quickform').hidden||e.pointerType!=='mouse'||!stage.requestPointerLock)return
 if(document.pointerLockElement===stage)return freeCursor()
 lockMouse90()
})
document.addEventListener('pointerlockchange',()=>{
 if(document.pointerLockElement===stage){heading=yaw+Math.PI;if(spray48)return;if(arena88?.active)return toast(tr('마우스 조준 · 좌클릭 던지기 · N 종료 · Tab 커서','Mouse aim · Click to throw · N leave · Tab cursor'));toast(tr('마우스로 시점 조절 · Tab 커서 전환','Mouse look · Tab toggles cursor'))}
 else{if(arena88)arena88.charge=0;resetMove()}
})
document.addEventListener('mousemove',e=>{
 if(inspection){if(document.pointerLockElement===stage||!inspection.pointer86)inspectTurn(e);return}
 if(document.pointerLockElement!==stage)return
 if(spray48)return spray48.mouseLook(e)
 if(slide&&place===15&&(e.movementX||e.movementY))slide.manual89=performance.now()+1900
 yaw-=e.movementX*.0026*(prefs.mouse79??1);pitch=clamp(pitch+e.movementY*.002*(prefs.mouse79??1),place===3?-1.24:playing?-.29:-1.33,place===3?1.13:playing?.53:1.29);heading=yaw+Math.PI
})
window.addEventListener('blur',freeCursor)
let linkStart=0,linked=false,offset=0,samplesRT=[],nextBeat=0
function clockSample(sent,server){
 const end=performance.now(),rtt=end-sent
 if(!Number.isFinite(server))return
 samplesRT.push([rtt,server-(sent+end)/2]);samplesRT=samplesRT.slice(-16)
 let best=samplesRT.reduce((a,b)=>a[0]<b[0]?a:b)[1]
 offset=!offset||Math.abs(best-offset)>200?best:offset+(best-offset)*.15
}
function jamNow(){return performance.now()+offset}
function barWait(){
 const len=240000/tempo
 return (len-(jamNow()+100)%len+100)/1000
}
function syncPanel(){
 let crew=[...peers.values()].filter(a=>a.bpm&&distance(a)<10)
 popup(tr('함께 연주','Play together'),'<p>'+tr('두 사람 모두 SYNC를 켜고 같은 BPM을 사용해. 내 소리는 즉시, 상대의 연주는 한 마디 뒤 같은 박자에 들려. 마이크는 실시간이야.','Both turn on SYNC at the same BPM. Hear yourself immediately and your partner one bar later. Voice stays live.')+'</p><div class=row><button class=accent onclick="joinBeat(tempo)">SYNC · '+tempo+' BPM</button><button onclick="joinBeat(0)">'+tr('바로 듣기','Live')+'</button></div>'+crew.map(a=>'<p><button onclick="joinBeat('+a.bpm+')">'+esc(a.p.name)+' · '+a.bpm+' BPM ↗</button></p>').join(''))
}
function joinBeat(v){
 if(v&&(!offset||!connected||soloOrbit()))return toast(tr('도시에서 연결 후 사용해 줘','Connect in a city first'))
 wake();finish();events=[];linked=!!v;nextBeat=0
 if(v){setTempo(v);metro=true;goal('sync');const first=ac.currentTime+barWait();linkStart=first+4*B();for(let i=0;i<4;i++)clickBeat(first+i*B(),!i)}
 $('duet').classList.toggle('on',linked);sync();closeBox()
}
let idleAt=0,idleIndex=0,idleTempo=0
const metroClicks=new Set()
function toggleMetro(){if(!metro)goal("met");
 wake();metro=!metro;idleAt=0;nextBeat=0
 if(!metro){
 for(const o of metroClicks)o.stop()
 metroClicks.clear()
 if(!running)$('counter').textContent='—'
 }
 sync();idleTick()
}
function idleTick(){idleAt=0
}
