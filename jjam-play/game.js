let en=localStorage.language==='en',place=0,playing=false,live=false,editing=false,px=0,pz=5,heading=Math.PI,path=null,near=null,nowPlaying=null,lastPress=-1e5,fingers=0,applause=0,earn=0,petQuest=0,found=new Set(),lastPay=0,guestCount=0,presses=[],letterTimer,styled
const tr=(a,b)=>en?b:a,esc=x=>String(x).replace(/[&<>"']/g,s=>'&#'+s.charCodeAt(0)+';'),get=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
const places=['USA','Tokyo','Thailand','Orbit'],OPEN_MAPS=[14,0,1,2,4,5,6,7,10,15,16],mapOpen=i=>OPEN_MAPS.includes(i),palette=['#282639','#fbdf9c','#cd5338','#77ae99','#7268af','#dfb538','#89bddb','#d66192','#9ad43c','#635047','#2856a3','#faf4da'],skin=['#f6c39b','#cb8863','#9b5942','#713b2e','#482c27']
let defaults={made:false,name:'',hair:0,dye:0,fit:0,face:0,skin:1,shirt:12,pants:13,shoe:12,hat:0,eyes:0,sex:0,case:0,coins:0,owns:[],pet:null,letters:[],secrets:[],petPass:false},me={...defaults,...get('jamPerson')},prefs={music:.54,street:.68,friends:.8,sens:1,env:.22,quality:1.6,...get('jamPrefs')}
if(prefs.quality===1&&!localStorage.qualityChosen)prefs.quality=1.6
const clothing=['#242736','#eadfca','#1e2b48','#343a4a','#9a6dff','#c4cad6','#162238','#4a3566','#43d9d6','#3a3b45','#22365e','#f1ead9','#ece2cd','#2c2f3c','#9aa3b3','#243250','#d6cbb8','#7047a0','#e6dac2','#2c4750','#5a2c4a','#2b4a7a','#b9b1a1','#1a1d2e']
const previousLook=get('jamPerson')

if(previousLook&&!('eyes' in previousLook)){
 if(!('hat' in previousLook)){
  for(const k of ['shirt','pants','shoe'])if(!me.owns.includes(k+me[k]))me.owns.push(k+me[k])
 }
 me.hat=0;me.eyes=0
 localStorage.jamPerson=JSON.stringify(me)
}
let toastClock
function toast(s){let b=$('toast');b.textContent=s;b.style.animation='none';void b.offsetWidth;b.style.animation='prize .62s';clearTimeout(toastClock);toastClock=setTimeout(()=>b.textContent='',3300)}
function popup(title,html,css=''){stopListen();freeCursor();if($('modal').open&&deskPopup(title,html,css))return;let m=$('modal');m.className=css;m.innerHTML=(title?'<div class=top><h2>'+esc(title)+'</h2><button onclick="closeBox()">✕</button></div>':'')+html;m.scrollTop=0;if(!m.open)m.showModal();resetMove()}
function closeBox(){if($('deskPane')?.hidden===false&&$('deskBody')?.hidden===true&&$('modal').open){tracks();return}focus84='';leaveDJ();stopListen();if(!live&&!editing&&document.querySelector(".installCard")){titlePanel();return}if(lpOpen())stopLP();if($('deskPane')){releaseKeys();if(recording)finish()}if(editing){editing=false;if($('wearNow')){outfit=null;replaceHero()}else loadCity()}$('modal').close();if(live)persistSong()}
function keep(){saveMe();$('money').textContent='● '+me.coins;$('profile').textContent=tr('내 정보','Profile');queueSave()}
function localize(){tab78();icons74();countryNames73();rideUI();
 for(let [k,a,b] of [['directTracks','트랙','Tracks'],['orbitTab','✦ 우주','✦ Orbit'],['mapbtn',place===3?'비행':'지도',place===3?'Fly':'Map'],['travel','이벤트','Events'],['social','방명록','Board'],['edit','소리 편집','Sound edit'],['track','트랙','Tracks'],['save','저장','Save'],['perform',playing?'접기':'악기 꺼내기',playing?'Pack up':'Play']])$(k).textContent=tr(a,b)
 document.documentElement.lang=en?'en':'ko';$('money').textContent='● '+me.coins;$('profile').textContent=tr('내 정보','Profile')
}
let themeWanted=true
function themeStatus(){
 const b=$('themeBtn')
 if(b)b.textContent=($('opening').paused?'▶　':'Ⅱ　')+'NINA　/　MIDNIGHT TRANSIT　·　88 BPM'
}
function startTheme(){
 const a=$('opening')
 if(live||!themeWanted||document.hidden||!a.paused)return
 a.volume=prefs.music*volume74()
 a.play().catch(themeStatus)
}
function boot(){
 showTitle()
 if(!installed()&&new URLSearchParams(location.search).get('install')==='1')installHelp()
}
function showTitle(){
 $('genre').innerHTML=genres.map((n,i)=>'<option value="'+i+'">'+n+'</option>').join('')
 sync();render();localize()
 build(0);requestAnimationFrame(paint)
 titlePanel()
 $('opening').onplaying=$('opening').onpause=themeStatus
 document.addEventListener('click',e=>{if(!live&&!e.target.closest('button'))startTheme()},true)
 startTheme()
}
function titlePanel(){
 popup('',`<p> M I D N I G H T　T R A N S I T </p><h1>JJ<span style="color:#ffb569">:</span>AM</h1><p>Made by samsosa</p><div class=row><button class=accent onclick="language(false)">한국어 ▶</button><button onclick="language(true)">English ▶</button></div><p><button id=themeBtn onclick="openingSwitch()">▶　NINA　/　MIDNIGHT TRANSIT　·　88 BPM</button></p>${installButton()}`,'clear')
}
function language(v){en=v;localStorage.language=en?'en':'ko';wake();startTheme();localize();nameEntry()}
let slot='',savedSlots=[],entering=false,releaseSlot
const slotPrefix='sidebProfile_'
function saveMe(){if(switched)return;localStorage[slot+'jamPerson']=JSON.stringify(me)}
function listSlots(){
 let ids=Object.keys(localStorage).filter(k=>k.startsWith(slotPrefix)&&k.endsWith('_jamKey')).map(k=>k.slice(0,-6))
 if(localStorage.jamKey)ids.unshift('')
 return ids.filter(s=>get(s+'jamPerson')?.name)
}
function nameEntry(fresh=false){
 if(entering)return
 savedSlots=listSlots()
 let choose=!fresh&&savedSlots.length
 let choices=choose?savedSlots.map((s,i)=>'<p><button class=accent onclick="continueSlot('+i+')">'+esc(get(s+'jamPerson').name)+'　▶</button></p>').join('')+'<button onclick="nameEntry(true)">＋ '+tr('새 캐릭터','New character')+'</button>':
 `<input id=nickname maxlength=16 autocomplete=off placeholder="${tr('닉네임 입력','Nickname')}" value=""><button class=accent id=claimBtn onclick="nameNext()">${tr('다음','Next')} →</button>`
 popup('',`<p>J J : A M</p><h2>${choose?tr('이어하기','Continue'):tr('어떤 이름으로 연주할까?','Your stage name')}</h2>${choices}
 <p role=status id=nameHint>${choose?tr('이 브라우저에 저장된 캐릭터를 선택해 줘.','Choose a character saved in this browser.'):tr('공개 닉네임은 캐릭터마다 하나씩 정해 줘.','Choose a unique public nickname.')}</p>
 ${fresh&&savedSlots.length?'<button onclick="nameEntry()">← '+tr('이어하기','Continue')+'</button>':''}
 <button class=accent onclick="backupForm(false)">${tr('아이디로 불러오기','Restore by ID')}</button> <button onclick="recover()">${tr('세이브 코드로 불러오기','Use save code')}</button>
 <p><small>${tr('다른 브라우저에서는 원래 기기의 내 정보 → 세이브 코드가 필요해.','On another browser, use your code from Profile → Save code.')}</small></p><button onclick="titlePanel()">←</button> <button onclick="openingSwitch()">♫ ON / OFF</button>`,'clear')
 if($('nickname'))$('nickname').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)nameNext()}
}
function newId(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')}
function continueSlot(i){
 let s=savedSlots[i],p=get(s+'jamPerson')
 if(p?.name)return enterProfile(s,localStorage[s+'jamKey'],p,p.name)
}
function nameNext(){
 let input=$('nickname')
 if(!input?.value.trim())return input?.focus()
 return enterProfile(slotPrefix+newId()+'_',newId(),{},input.value.trim())
}
async function enterProfile(s,k,p,n){
 if(entering||live)return
 entering=true
 let hint=$('nameHint')
 hint.textContent=tr('확인 중…','Checking…')
 try{
 if(navigator.locks){
 let available=await new Promise((ok,fail)=>navigator.locks.request('sideb-'+k,{ifAvailable:true},lock=>{
 if(!lock)return ok(false)
 return new Promise(done=>{releaseSlot=done;ok(true)})
 }).catch(fail))
 if(!available){hint.textContent=tr('이미 다른 창에서 플레이 중이야. 다른 캐릭터를 골라 줘.','Already playing in another tab. Choose another character.');return}
 }
 let person={...copy(defaults),...p}
 let r=await api('claim',{name:n,data:person},k)
 if(r.error==='full'){hint.textContent=tr('현재 가입 정원 '+r.capacity+'명이 찼어. 기존 계정은 이어하기 또는 세이브 코드로 접속해 줘.','All '+r.capacity+' spots are taken. Continue with an existing character or use your save code.');return}
 if(r.error==='taken'){hint.textContent=tr('이미 사용 중인 이름이야. 본인 캐릭터는 세이브 코드로 불러와 줘.','Name taken. Use your save code to continue.');return}
 if(!r.label){hint.textContent=tr('이름이나 세이브 코드를 확인해 줘.','Check your name or save code.');return}
 returnReady=r.returnReady;backupLinked=r.linkedSave
 if(r.latest){
 const server=JSON.parse(r.latest)
 if(server.season!==6)throw Error('refresh')
 if(p&&p.season!==6&&!localStorage[s+'preSeasonProfile'])localStorage[s+'preSeasonProfile']=JSON.stringify(p)
 person={...copy(defaults),...server}
 }
 delete person._login;delete person._seq
 slot=s;key=k;me=person;me.name=r.label
 if(r.gift?.claimed&&me.welcomeReceived!==r.gift.claimed){me.welcomeReceived=r.gift.claimed;me.coins=r.gift.balance}
 if(r.stats)me.stats29=r.stats
 mailBadge()

 localStorage[slot+'jamKey']=key;saveMe()
 favorites=get(slot+'jamLikes')||[];listened=get(slot+'jamHistory')||[]
 let old=get(slot+'jamProject');if(old?.layers)restore(old)
 tempo=clamp(+localStorage[slot+'jamTempo']||old?.tempo||90,50,210);sync();render();localize()
 normalizeQuest();if(me.made){rememberClothes();await resumeWorld();if(me.build83==null){bodyOffer83();return}if(me.tutorialRevision===11&&!me.intro11){me.intro11=true;keep();journal()}else if(!me.story&&!localStorage[slot+'storySeen']){localStorage[slot+'storySeen']=1;journal()}}else{me.story??={at:0,accepted:-1,paid:[],gift:false,piano:false,board:false};customize()}
 }catch{hint.textContent=tr('연결 또는 저장 실패. 다시 시도해 줘.','Connection or storage failed. Please retry.')}
 finally{entering=false;if(!live&&!editing){releaseSlot?.();releaseSlot=null}}
}
function openingSwitch(){themeWanted=$('opening').paused;if(themeWanted)startTheme();else $('opening').pause();themeStatus()}
const hueNames=['Charcoal','Cream','Navy','Slate','Violet','Silver','Deep Navy','Plum','Cyan','Ash','Cobalt','Ivory']
function changeLook(k,i){
 styled[k]=i
 if(!me.made&&k==='sex'&&i===1&&styled.hair<2){styled.hair=10;if($('s_hair'))$('s_hair').value=10}
 if(k==='sex'&&i===1&&(styled.face===3||styled.face===0)&&styled.hair===10){styled.face=1;$('s_face').value=1}
 if(k==='sex'&&!me.made)for(let slot of ['shirt','pants','shoe'])for(let opt of $('s_'+slot).options)opt.textContent=garment(slot,+opt.value,i)
 if(k==='dye')styled.tint=null
 if(k==='dye')document.querySelectorAll('.dyes button').forEach((b,j)=>b.classList.toggle('picked',i===j))
 showModel(styled)
}
let lookFocus='all'
function lookPart(p){
 lookFocus=p||'all'
 const m=$('modal');if(!m||!m.classList.contains('avatar'))return
 m.querySelectorAll('.lookParts button').forEach(b=>b.classList.toggle('on',b.dataset.part===lookFocus))
 m.querySelectorAll('.looks label').forEach(l=>l.hidden=!(lookFocus==='all'||l.dataset.part===lookFocus))
 m.querySelectorAll('.lookDyes').forEach(d=>d.hidden=!(lookFocus==='all'||lookFocus==='head'))
}
function customize(resume=false){
 editing=true;if(!resume)styled=copy(me)
 if(!resume){lookFocus='all';lookAnim=null}
 if(!me.made){
  for(const k of ['shirt','pants','shoe'])if(styled[k]<12)styled[k]=defaults[k]
  styled.hat=0;styled.eyes=0
 }
 showModel(styled)
 const opts={sex:tr(['남성','여성'],['Male','Female']),hair:hairLabels(),face:faceLabels83(),skin:['01','02','03','04','05'],shirt:clothing,pants:clothing,shoe:clothing}
 if(me.made)for(const k of ['shirt','pants','shoe'])delete opts[k]
 const labels=tr(['성별','머리','얼굴','피부','상의','하의','신발','모자','안경'],['Gender','Hair','Face','Skin','Top','Bottoms','Shoes','Hat','Eyes'])
 const partFor={sex:'head',hair:'head',face:'head',skin:'head',shirt:'top',pants:'bottom',shoe:'shoes'}
 const tabs=me.made?[['all','전체','All'],['head','얼굴·피부','Face']]:[['all','전체','All'],['head','헤어·얼굴','Face'],['top','상의','Top'],['bottom','하의','Bottom'],['shoes','신발','Shoes']]
 const tabsHtml='<div class=lookParts>'+tabs.map(([p,a,b])=>'<button type=button data-part="'+p+'" class="'+(lookFocus===p?'on':'')+'" onclick="lookPart(\''+p+'\')">'+tr(a,b)+'</button>').join('')+'</div>'
 popup('',`<div class="lookhead"><b>${esc(me.name)}</b><small>${tr('↔ 밀어 회전','↔ Swipe')}</small><button class=accent onclick="commitStyle()">${tr('확인','Done')} →</button></div>`+tabsHtml+`<div class=looks>`+Object.entries(opts).map(([k,list],j)=>'<label data-part="'+(partFor[k]||'head')+'">'+labels[j]+'<select id=s_'+k+' onchange="changeLook(\''+k+'\',+this.value)">'+list.map((a,i)=>j<4||(i>=12&&i<17)?'<option value="'+i+'" '+(i===styled[k]?'selected':'')+'>'+(j<4?a:garment(k,i,styled.sex))+'</option>':'').join('')+'</select></label>').join('')+'</div><div class=lookDyes><small>'+tr('머리색','Hair color')+'</small><div class=dyes>'+hairDyes.map((c,i)=>'<button aria-label="'+c+'" class="'+(i===styled.dye?'picked':'')+'" style="background:'+c+'" onclick="changeLook(\'dye\','+i+')"></button>').join('')+'</div></div>','avatar')
 if(!me.made){
 styled.build83??=0
 $('modal').querySelector('.looks').insertAdjacentHTML('afterbegin','<label data-part="head">'+tr('체형','Build')+'<select id=s_build83 onchange="changeLook(\'build83\',+this.value)">'+buildNames83().map((n,j)=>'<option value="'+j+'" '+(styled.build83===j?'selected':'')+'>'+n+'</option>').join('')+'</select></label>')
 }
 requestAnimationFrame(()=>{if(editing){resize3();showModel(styled)}})
 const pickHair=$('s_hair').parentElement
 if(me.made){
 pickHair.remove();$('modal').querySelector('.lookDyes')?.remove()
 }else{
 pickHair.replaceChildren();let b=document.createElement('button');b.type='button';b.textContent='✂ '+tr('헤어 · 염색','Hair & dye');b.onclick=()=>hairStudio(true);pickHair.append(b)
 }
 lookPart(lookFocus)
 turnLook=0
}
function commitStyle(){if(me.made)for(let k of shopTypes)styled[k]=me[k];me=styled;me.made=true;rememberClothes();me.styleConfirmed=true;keep();editing=false;if(live){loadCity();closeBox()}else startMain79(true)}
function cities(){
 popup('',`<small>03　 /　 ${tr('여행','TRAVEL')}</small><h2>${tr('어디로 갈까?','Where to?')}</h2>`+places.map((s,i)=>'<button class=destination style="--t:'+['#574d86','#367faa','#468357','#342b72'][i]+'" onclick="enter('+i+')">'+s+' <small>'+tr(['강변 야경','시부야의 오후','호숫가 숲길','지구 · 개인 연습'],['River lights','Shibuya afternoon','Lakeside forest','Earth · quiet practice'])[i]+'</small> ↗</button>').join('')+(live?'<button onclick="closeBox()">'+tr('닫기','Close')+'</button>':''))
}
function resumeWorld(){
 let v=me.lastSpot
 if(!Array.isArray(v)||![6,7,12].includes(v.length)||!v.every(Number.isFinite)||!Number.isInteger(v[0])||!places[v[0]]||!mapOpen(v[0]))return enter(14,[14,0,20,0,.05,Math.PI])
 return enter(v[0],v)
}
function stopTheme(){
 themeWanted=false
 const a=$('opening')
 a.muted=true
 a.pause()
 if(a.hasAttribute('src')){a.removeAttribute('src');a.load()}
}
function enter(i,spot){
 if(away84(i)&&terrain84?.i!==i)return load84(i,spot)
 if(away84(i)&&!spot){const [x,z,r]=terrain84.spawn;spot=[i,x,z,r,.1,r+Math.PI]}
 reset84()
 if(!away84(i))terrain84=null
 if(i!==place){held83=null;seated83=false;shake83(false)}
 if(i===14&&!plaza78)return prepare78(spot)
 if(i===14)me.main79=true
 if(i===14&&live&&onLand(place))me.glowOrigin=[place,px,pz,yaw,pitch,heading]
 if([8,11,13].includes(i)&&live)me.indoor78=place===14?i:0
 if(i===14&&!spot)spot=me.mainPosition79||[14,0,20,0,.05,Math.PI]
 countryNames73()
 places[11]=me.indoor78===11?'ANTI HOUSE CLUB':'SOSA CLUB'
 document.body.classList.toggle('museum73',i===13)
 if(live)leaveWall()
 if(live){unhook(false,true);pushOff=noHook=0;if(!routeLine.includes(i))clearFlow();runLine.air=null;runLine.passes.clear()}
 if(i===3&&live&&place!==3&&!spot)me.orbitOrigin={spot:[place,px,pz,yaw,pitch,heading],ride}
 document.body.classList.toggle('inClub',i===11);if(i===8||i===9||i===11||i===13)ride=false;if(i===3)ride=unlocked('board');gesture='';upV=jumpY=spinY=boardSpeed=0;
 closeVoice();endChat();
 stopTheme()
 wake();if(playing)instrument();finish();closeBox();live=true;document.body.classList.remove('intro');place=i;px=0;pz=5;yaw=0;pitch=0;heading=Math.PI;path=null;near=null;guestCount=0;petQuest=0
 if(spot){px=clampX(spot[1]);pz=clampZ(spot[2]);yaw=spot[3];pitch=clamp(spot[4],-1.33,1.29);heading=spot[5]}
 level84=area84()?terrain84.height(px,pz):undefined;orbitInit(spot);rememberSpot(true)
 loadCity();localize();startNetwork();say(i===3?tr('점프 꾹 · Space 상승 · Shift 하강 · 비행에서 방향 안내','Hold Lift · Space up · Shift down · M heading'):places[i]+' · '+tr('왼쪽 스틱으로 걷고 풍경을 밀어 둘러봐.','Move with the stick. Swipe to look around.'));setTimeout(()=>{if(!path)say('')},5200)
}
function instrument(){if(!playing&&(jet84||ski84||cast84||swim84()))return toast(tr("먼저 이동 장비를 내려 줘","Return to land first"));if(place===11||place===13)return;if(!playing&&!unlocked('piano'))return journal();clearFlow();halt();thrust=bank=0;freeCursor();wake();render();if(playing&&linked){linked=false;$('duet').classList.remove('on')}document.body.classList.remove('keysFull');releaseKeys();playing=!playing;if(playing)goal("play");resetMove();path=null;document.body.classList.toggle('playing',playing);localize();resize3();if(!playing){finish();endShow();petQuest=0;persistSong()}else{presses=[];earn=0;lastPress=-1e5;say('')}}
function settings(){popup(tr('설정','Settings'),installButton()+backupButton()+'<div class=row><button onclick="guide()">'+tr('사용법','Guide')+'</button><button onclick="en=!en;localStorage.language=en?\'en\':\'ko\';localize();settings()">한국어 / English</button><button onclick="hideHUD()">⛶ '+tr('감상','View')+'</button></div>'+'<p><small>'+tr('풍경 두 손가락 확대·축소 또는 마우스 휠 · 두 번 탭하면 1×','Pinch or scroll to zoom · double tap to reset')+'</small></p>'+'<div class=row><button onclick="layout74()">✥ '+tr('조작 버튼 위치','Controls layout')+'</button><button onclick="sound74()">☷ '+tr('통합 사운드','Sound mixer')+'</button></div>'+'<div class=row><button onclick="boardSoundPanel13()">🔊 '+tr('보드 사운드','Board sound')+'</button><button onclick="togglePetChorus()">🐾 '+tr('펫 화음','Pet chorus')+' '+((prefs.petChorus)?'ON':'OFF')+'</button></div>'+slider74('mouse79',tr('마우스 감도','Mouse sensitivity'),.1,3)+slider74('sens',tr('터치 감도','Touch sensitivity'),.25,2)+settings83()+display81()+slider74('quality',tr('해상도','Resolution'),.65,1.6))}
function hideHUD(){closeBox();document.body.classList.add('view');$('stage').addEventListener('click',()=>document.body.classList.remove('view'),{once:true})}
function guide(){
 let a=tr([
 ['전체 지역 이동','메인맵 버튼이나 지도(M)에서 메인 광장 · 뉴욕 · 베를린 · 치앙마이 · 무인도 · 서울 2088 · 도쿄 · 호주 · 몽골 · 리우 · 파타야를 자유롭게 오가. 퀘스트에서 찾아가기를 누르면 필요한 곳으로 안내해.'],
 ['샘플 보관함','LP숍에서 제작자가 허용한 곡을 저장하고 테이프 → 내 샘플에서 들어 봐. 트랙에 넣거나 건반으로 연주할 수 있어. 다시 진열하면 원작자와 곡명이 표시돼.'],
 ['건반 음이름','Z X C V B N M , 는 도 레 미 파 솔 라 시 도. 검은 건반은 S D G H J. B♯는 다음 도, E♯는 파와 같은 소리야.'],
 ['버튼과 채팅','설정 → 조작 버튼 위치에서 끌어 배치하고 저장해. 가로 · 세로 별도. 말풍선으로 이번 접속 중 받은 대화 100개를 다시 보고 ✎로 입력해. −로 접어. 통합 사운드의 전체 소리는 내 기기에서만 바뀌어.'],
 ['우주 비행','비행에서 방향을 고르고 무중력을 꾹 눌러 떠올라. 스틱으로 이동하고 가까이서 착륙을 눌러. PC는 M 방향, Space 상승, Shift 하강·착륙, F 정지, WASD 이동.'],
 ['마이크와 효과','트랙에서 마이크 트랙을 추가하고 마이크를 켜고 녹음해. 트랙별 Insert로 효과를 조절해.'],
 ['FLOW 콤보','지도에서 FLOW로 이동 → 장애물을 뛰어넘기 → 5초 안에 다음 장애물 착지. 하차하거나 시간이 끝나면 정산돼. 같은 장애물은 20초 후 재도전!'],
 ['클립 · 테이크','클립을 꾹 누르고 좌우로 옮겨. 두 번 누르면 [자르기 · 페이드 인/아웃 · 게인] 클립 편집이 열려. 글자와 상관없이 두 번 탭하면 클립을 나누고 페이드를 걸 수 있어. 트랙 화면의 [트랙 | 믹서]로 믹서·Master FX·PEAK 미터를 열어. 눈금에 위치를 찍고 분할하거나 복사 후 붙여넣어. TAKE를 켜서 반복 녹음하면 이전 연주가 아래에 남아. 원하는 부분을 분할하고 이 구간 사용을 누르면 현재 연주에서 같은 구간만 교체돼.'],
 ['스프레이','Mali 퀘스트에서 해금. P로 열기 · E 지우개 · B 브러시 전환 · F를 누른 채 픽셀을 고르고 떼면 색이 적용돼. 모바일은 손으로 그리고 오른쪽 아래 ✥를 드래그해 시점 이동. ＋로 색 저장.'],
 ['보드 · 지도','보드 또는 B로 탑승. 점프나 Space를 짧게 톡 누르면 낮고 빠른 점프, 0.25초 꾹 눌러 무릎을 굽히면 최고 높이 점프(차징). 0.25초 채워 떼면 킥플립, 충분히 높이 떴을 때(높은 램프·풀 차징 점프)만 공중에서 다시 누르면 높이에 따라 한~두 바퀴 백덤블링! 평지 낮은 점프에선 점프를 다시 눌러도 깔끔한 올리만 나가. 쿼터파이프 경사면에선 보드가 기울고 오르막은 감속·내리막은 중력 가속! 손을 떼면 경사 아래로 미끄러져 내려오고, 스틱을 내리막으로 돌리면 앞을 보고 가속해 내려가. 위를 본 채 두면 뒤로 미끄러져 내려와. 반대 방향은 제동. 지도에서 연결된 지역과 우주를 찾아봐.'],
 ['산책','왼쪽 스틱이나 WASD로 걷고 화면을 밀어 둘러봐. 지도에서 목적지를 누르면 자동 이동해. 방향을 직접 입력하면 멈춰. 가까운 연주자 한 명만 들려.'],
 ['첫 연주','악기 꺼내기 → 초록색 이름으로 소리 선택. PC는 Z X C V B N M , (Q)가 흰 건반이야. 같은 간격으로 네 번 치면 예상 BPM이 떠. JAM은 직접 켜야 해.'],
 ['샘플링','소리 편집 → CHOP에서 파형을 쓸어 원하는 구간을 그리고 양끝을 당겨. 트랙의 ✎ 클립에서도 ✂ 찹(CHOP)과 속도(0.5×~1.5×)를 바로 조절할 수 있어. KEYS와 MPC는 선택 부분만 음정별로 재생해. 16 CUTS는 그 구간을 나눠. 속도는 음정도 변해.'],
 ['녹음','♩는 메트로놈이야. REC를 누르면 네 박을 세고 첫 박에 녹음과 켜 둔 JAM이 시작돼. 트랙에서 시작 마디와 반복 길이를 정해. 최대 128마디야.'],
 ['트랙','트랙을 추가하고 카테고리에서 악기를 골라. 시작 마디와 길이는 즉시 반영돼. 마디 숫자를 누르면 그곳부터 재생해. 최대 128마디.'],
 ['피아노 롤','▣+로 음을 여러 개 선택하고 드래그해. 끝을 끌어 길이를 바꾸고 상단에서 격자 간격을 골라. PC Delete는 마지막으로 선택한 트랙이나 음을 지워.'],
 ['공연','직접 여러 번 연주하면 관객이 다가와 팁을 줘. 손을 멈추면 공연이 끝나. 내 정보에서 쪽지를 읽고 상점에서 스킨을 사 봐. 동물들과 연주하는 강물이도 찾아봐.'],
 ['저장과 친구','이 링크를 나누면 같은 도시에 있는 친구와 만날 수 있어. 내장 악기 연주가 공유돼. 테이프는 기기 저장이야. 다른 기기에선 내 정보의 복구 코드로 외형과 소장품을 불러와.']
 ],[
 ['All districts','Use Main map or Map (M) to jump freely between the plaza, New York, Berlin, Chiang Mai, Ember Island, Seoul 2088, Tokyo, Australia, Mongolia, Rio and Pattaya. Quest navigation takes you right there.'],
 ['Sample library','Save permitted LPs. In Tapes → Samples you can preview, play or add them to a track. Publishing a remix credits the original artist.'],
 ['Piano','Z X C V B N M , play C D E F G A B C. S D G H J play sharps. B♯ is the next C and E♯ is F.'],
 ['Controls','Settings → Controls layout. Drag and save separately for portrait and landscape. Bubble opens up to 100 recent messages from this session. ✎ writes, − collapses. Master affects local listening only.'],
 ['Flight','Pick a heading, hold Lift and steer. Tap Land nearby. On PC use M, Space to rise, Shift to descend or land, F to brake and WASD to move.'],
 ['Voice & effects','Add a mono track, switch the mic on and record. Use Insert for effects.'],
 ['FLOW combo','Map → FLOW. Jump over obstacles and clear the next obstacle within 5s. Dismount or wait to bank. Same obstacle resets in 20s.'],
 ['Clips & takes','Hold and drag to move a clip. Double-tap any clip to open Cut · Fade in/out · Gain. Use [Tracks | Mixer] for the mixer, Master FX and PEAK meter. Tap the ruler to split or paste. Loop with TAKE on, then split a saved take and tap Use phrase to replace just those beats.'],
 ['Spray','Unlock with Mali. P toggles spray, B changes brushes, E erases, hold F and release over any pixel. Draw by touch, drag ✥ to look around and + saves a color.'],
 ['Board','Board or B to ride. Tap Jump or Space for a low quick ollie; hold ~0.25s to bend knees for max-height jump. Release after 0.25s for a kickflip; press midair only when you are high enough (high ramp or full-charge jump) for a one-to-two-turn backflip scaled by air height. Low flat ollies never flip — they stay clean ollies. On quarter-pipe slopes the board tilts: uphill slows, downhill gains gravity, releasing rolls you back down; push downhill to accelerate facing forward, or stay facing up to slide back. Reverse to brake. See regions in Map.'],
 ['Walk','Stick or WASD to walk. Drag to look around. Pick a point on the map for auto-walk. Steer to cancel. Only the closest busker is audible.'],
 ['Play','Open Play and tap the green name to browse. Z X C V B N M , (Q) play white keys. Tap four even notes for a tempo suggestion. Enable JAM for drums.'],
 ['Sampling','Sound edit → CHOP. Drag a region or adjust its ends. In a track, ✎ Clip also has ✂ CHOP and Speed (0.5×–1.5×). KEYS and MPC pitch the slice. 16 CUTS splits it. Speed changes pitch too.'],
 ['Record','♩ toggles the metronome. REC counts four beats before recording and JAM. Set the first bar and loop length in Tracks, up to 128 bars.'],
 ['Tracks','Choose a track and a sound. Tap a bar number to play from there. Start and length apply immediately, up to 128 bars.'],
 ['Piano roll','Use ▣+ for multiple notes. Drag to move or drag the right edge to resize. Select snap above. Delete removes the selected track or notes.'],
 ['Shows','Play live to gather an audience and earn tips. Stop to end the show. Read letters in your profile. Look for Gangmul playing for animals.'],
 ['Friends and saves','Share the link to meet in the same city. Built-in performances are shared. Tapes are local. Use the private recovery code to transfer your avatar and items.']])
 popup(tr('사용법','Guide'),a.map(([k,v],i)=>'<h3>0'+(i+1)+'　'+k+'</h3><p>'+v+'</p>').join(''))}
const shopTypes=['case','shirt','pants','shoe','hat','eyes'],petNames=()=>tr(['시바','달마시안','초코 푸들','치즈냥','턱시도','샴','밀크 토끼','밤톨 토끼','크림 코기','블루 러시안','보더 콜리','삼색냥'],['Shiba','Dalmatian','Cocoa poodle','Ginger','Tuxedo','Siamese','Milk Bunny','Cocoa Bunny','Cream Corgi','Russian Blue','Border Collie','Calico'])
const lenses=['transparent','#191725','#be904b','#6f4036','#315f88','#ce788b']
function garment(k,i,f){if(i>=24&&newClothes[k])return newClothes[k][i-24];
 if(k==='eyes')return tr('없음 선글라스 금테안경 브라운틴트 블루쉐이드 로즈틴트','None Shades Round-gold Amber Blue Rose').split(' ')[i]
 if(k==='hat')return tr('없음 블랙캡 크림캡 레드캡 숏비니 골드비니 데님버킷 로즈비니 라임캡 브라운버킷 블루캡 아이보리버킷','None Black-cap Cream-cap Red-cap Beanie Gold-knit Denim-bucket Rose-knit Lime-cap Brown-bucket Blue-cap Ivory-bucket').split(' ')[i]
 if(i>=17)return ({shirt:['Pulse','Dawn','Moss','Crimson','Azure','Sandstorm','Midnight'],pants:['Utility','Court','Track','Field','Marine','Flare','Tech'],shoe:['Skate','Citrus','Trek','Dash','Marine','Cloud','Prism']})[k][i-17]
 if(i>=12)return ({shirt:tr('무지티','Tee'),pants:tr('면바지','Chinos'),shoe:tr('운동화','Sneakers')})[k]+' · '+tr('크림 차콜 그레이 네이비 샌드','Cream Coal Grey Navy Sand').split(' ')[i-12]

 const lists={
 shirt:f?tr('크롭티 숏바시티 크롭후디 집업 플리스 볼레로 팀후디 패널재킷 링거티 새틴재킷 윈드후디 트랙탑','Crop-tee Short-varsity Crop-hoodie Zip-up Fleece Bolero Team-hoodie Panel Ringer Satin Wind-hoodie Track-top'):tr('박스티 바시티 후디 집업 플리스 블루종 팀후디 패널재킷 링거티 코치재킷 윈드후디 트랙재킷','Box-tee Varsity Hoodie Zip-up Fleece Bomber Team-hoodie Panel Ringer Coach Wind-hoodie Track-jacket'),
 pants:f?tr('와이드 플레어 숏카고 조거 카펜터 벨보텀 버뮤다 테크조거 스트레이트 컷오프 나일론 트랙팬츠','Wide Flare Cargo-shorts Joggers Carpenter Bell-bottom Bermuda Tech Straight Cutoff Nylon Track'):tr('배기 카고 버뮤다 조거 카펜터 더블니 숏카고 테크조거 스트레이트 컷오프 나일론 트랙팬츠','Baggy Cargo Bermuda Joggers Carpenter Double-knee Shorts Tech Straight Cutoff Nylon Track'),
 shoe:tr('로우탑 하이탑 부츠 러너 스케이트 코트화 워커 테크런 독일군 캔버스 트레일 플랫폼','Low High Boots Runner Skate Court Hiker Tech Trainer Canvas Trail Platform')}
 return lists[k].split(' ')[i]+' · '+hueNames[i]
}
const pianoNames=['Ink','Butter','Chili','Jade','Silver','Gold','Amethyst','Rose Quartz','Emerald','Sunstone','Sapphire','Diamond','Diamond Guitar','Mint','Sunset','Lavender','Mono','Candy','Cobalt','Tiger','Forest','Solar Wing','Aurora','Eclipse','Supernova']
const gearColor=[...palette,'#81e9ff','#51d0aa','#f79456','#bd93df','#696979','#ed73a7','#365ed6','#f5b733','#398976','#ffbe51','#87ffda','#ca91fd','#fe7eab']
let fitting,trial
function basket(){
 return shopTypes.filter(k=>!owned(k,trial[k])).map(k=>({key:k+trial[k],name:k==='case'?(trial[k]===12?'🎸 ':'🎹 ')+pianoNames[trial[k]]:garment(k,trial[k],me.sex),cost:price(k,trial[k])}))
}
function atStore(){return live&&spots.some(a=>a.type==='shop'&&distance(a)<3.4)}
function legacyShop(j=1,i){
 if(!atStore())return
 if(!editing||!trial||i===-1)trial=Object.fromEntries(shopTypes.map(k=>[k,me[k]]))
 if(!editing||(fitting===0)!==(j===0))turnLook=j===0?Math.PI:0
 let offset=fitting===j?$('stock')?.scrollTop||0:0
 fitting=j;editing=true
 const k=shopTypes[j]
 if(i>=0)trial[k]=i
 showModel({...me,...trial})
 const items=basket(),total=items.reduce((s,item)=>s+item.cost,0),changed=shopTypes.some(a=>trial[a]!==me[a])
 const action=total?tr('입은 상품 구매하기','Buy selection')+' · '+total:changed?tr('장착','Equip'):tr('착용 중','Equipped')
 popup('',`<div class=lookhead><b>● ${me.coins}</b><small>${tr('↔ 밀어 회전','↔ Swipe')}</small><button onclick="closeBox()">${tr('나가기','Exit')} ×</button></div>
 <div class="row shopswitch">${tr(['악기','상의','하의','신발','모자','액세서리'],['Gear','Tops','Bottoms','Shoes','Hats','Acc.']).map((s,n)=>'<button class="'+(n===j?'on':'')+'" onclick="shop('+n+')">'+s+(trial[shopTypes[n]]!==me[shopTypes[n]]?' •':'')+'</button>').join('')}</div>
 <div class=row><button id=undoFit onclick="shop(${j},-1)">${tr('리셋','Reset')}</button><button id=checkout class="space accent" ${changed?'':'disabled'} onclick="${total?'reviewFit()':'equipFit()'}">${action}</button></div>
 <div id=stock>${(j===5?lenses:j===4?hatColors:j?clothing:gearColor).map((c,n)=>'<button class="'+(trial[k]===n?'selected':'')+'" onclick="shop('+j+','+n+')"><i class=chip style="background:'+c+'"></i>'+(j?garment(k,n,me.sex):pianoNames[n])+'<br><small>'+(me[k]===n?'✓':owned(k,n)?tr('보유','Owned'):'● '+price(k,n))+'</small></button>').join('')}</div>`,'avatar store')
 $('stock').scrollTop=offset
}
function reviewFit(){
 const items=basket(),total=items.reduce((s,item)=>s+item.cost,0),left=me.coins-total
 popup('',`<b>${tr('구매할 상품','Review purchase')}</b><p>${items.map(a=>a.name+'　● '+a.cost).join('<br>')}</p>
 <b>${tr('합계','Total')} ● ${total}　${left<0?tr('부족','Short'):tr('구매 후','Balance')} ● ${Math.abs(left)}</b>
 <p>${tr('구매하면 인벤토리에 추가돼. 장착을 누르면 바로 갈아입어.','Choose Equip after purchase to wear these items.')}</p>
 <div class=row><button onclick="shop(fitting)">${tr('취소','Cancel')}</button><button id=pay class=accent disabled onclick="payFit()">${tr('구매 확정','Confirm purchase')}</button></div>`,'avatar store')
 let pay=$('pay');if(left>=0&&total)setTimeout(()=>pay.disabled=false,400)
}
function payFit(){
 if(!atStore())return
 if(!$('pay')||$('pay').disabled)return
 $('pay').disabled=true
 const items=basket(),total=items.reduce((s,item)=>s+item.cost,0)
 if(!total||total>me.coins)return shop(fitting)
 me.coins-=total;me.owns.push(...items.map(a=>a.key));keep();shop(fitting);ding()
}
function equipFit(){
 if(!atStore())return
 if(basket().length)return
 Object.assign(me,trial);keep();shop(fitting)
}
function rememberClothes(){
 if(me.starterPicked)return
 for(let k of ['shirt','pants','shoe'])if(!me.owns.includes(k+me[k]))me.owns.push(k+me[k])
 me.starterPicked=true
}
// Stage 2 · one price ladder for every shop item:
//   입문 0~500 · 중급 1,000~2,500 · 고급 4,000~8,000 · 시그니처 10,000+
//   (starter tops/bottoms/shoes at 12~16 stay 60 so new players can outfit up after one quest)
const rates={
 case:[0,150,220,300,380,430,470,500,1000,1100,1250,1400,1600,1800,2000,2200,2400,2500,4000,4500,5000,5600,6200,6800,7400,8000,10000,11000,12000,13500,15000,17000,19000,22000,24000,26000],
 shirt:[120,180,220,300,380,480,1000,1250,1500,1750,2000,2500],
 pants:[120,180,220,300,380,480,1000,1250,1500,1750,2000,2500],
 shoe:[120,180,220,300,380,480,1000,1250,1500,1750,2000,2500],
 hat:[0,180,260,340,450,1000,1200,1400,1800,4000,5500,7500],
 eyes:[0,150,250,350,450,1200]}
const tierMid24=[1000,1150,1300,1450,1600,1800,1900,2000,2100,2200,2300,2400,2450,2500,2500,2500]
const tierHigh40=[4000,4400,4800,5200,5600,6000,7000,8000]
const tierSig48=[0,500,1000,2000,2500,3000,4000,4500,5000,6000,7000,8000]
function price(k,i){
 if(extrasWear.includes(k))return !i?0:i<=2?[420,500][i-1]:i<=5?[1100,1600,2200][i-3]:i===6?4500:6500
 if(k==='case'||k==='hat'||k==='eyes')return rates[k][i]??(i>24?10000+(i-24)*1000:0)
 if(i>=48){const n=i-48;return 10000+(n<tierSig48.length?tierSig48[n]:tierSig48.at(-1)+(n-tierSig48.length+1)*500)}
 if(i>=40)return tierHigh40[i-40]
 if(i>=24)return tierMid24[Math.min(tierMid24.length-1,i-24)]
 if(i>=17)return [1000,1150,1350,1500,1800,2100,2500][i-17]
 if(i>=12)return 60
 return rates[k]?.[i]??120
}
function owned(k,i){return me.owns.includes(k+i)||(['case','hat','eyes'].includes(k)&&i===0)}
function worn(){
 let tags=tr(['악기','상의','하의','신발','모자','액세서리'],['Gear','Top','Bottoms','Shoes','Hat','Eyewear'])
 return '<h3>'+tr('현재 착용 중','Wearing')+'</h3><div class=worn>'+shopTypes.map((k,j)=>'<div><small>'+tags[j]+'</small><b>'+(j===0?(unlocked('piano')?pianoNames[me.case]:'—'):k==='hat'&&!me.hat?tr('없음','None'):garment(k,me[k],me.sex))+'</b></div>').join('')+'</div>'
}
function accountPage(){popup(me.name+'　● '+me.coins,`${flowRecords()}<div class=row><button id=swapDevice class=accent onclick="saveAndSwitch()">☁ ${tr('저장 후 기기 전환','Save & switch device')}</button></div><p id=swapMsg>${tr('외형·코인·위치를 저장해. 음악 테이프는 이 기기에 남아.','Saves appearance, coins and location. Tapes stay here.')}</p><button class=accent onclick="wardrobe()">${tr('인벤토리 · 갈아입기','Inventory · Equip')}</button> ${backupButton()}${worn()}<button onclick="inboxPanel()">✉ ${tr('우편함','Mail')}</button><p><small>${tr('상점에서 산 옷과 악기 스킨은 인벤토리에서 언제든 바꿀 수 있어.','Wear purchased outfits and gear anywhere from Inventory.')}</small></p><div class=row><button onclick="customize()">${tr('얼굴 · 피부','Face & skin')}</button><button onclick="recovery()">${tr('세이브 코드','Save code')}</button><button onclick="recover()">${tr('복구','Restore')}</button></div><p>${me.pet?esc(me.pet.name)+' · '+petNames()[me.pet.type]:tr('아직 반려동물이 없어.','No companion yet.')}</p>${me.petPass&&!me.pet?tr('치앙마이에서 강물이와 다시 이야기해 봐.','Visit Gangmul again in Chiang Mai.'):''}<h3>${tr('응원 쪽지','Fan mail')}　${new Set(me.letters).size}</h3>${[...new Set(me.letters)].map(s=>'<p>✉ '+esc(s)+'</p>').join('')}`)}
function ding(){wake();[523,659,784,1046].forEach((f,i)=>{let o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+i*.068;o.frequency.value=f;g.gain.setValueAtTime(.055,t);g.gain.exponentialRampToValueAtTime(.0001,t+.42);o.connect(g).connect(monitor74(ac));o.start(t);o.stop(t+.43)})}
function played(p,ev){
 let t=performance.now();lastPress=t;fingers=p;emitNote(ev)
 if([3,8,9].includes(place)||!playing)return
 if(!presses.length||t-presses.at(-1)>185)presses.push(t)
 if(petQuest&&atGangmul()&&presses.length>=4&&t-petQuest>=3000){petQuest=0;me.petPass=true;keep();ding();adopt();return}
 if(presses.length>=5&&t-presses[0]>=2500){
 guestCount=Math.min(8,1+Math.floor((t-presses[0])/4700))
 if(t-lastPay>4900&&presses.filter(n=>t-n<5100).length>=4){lastPay=t;let q=4+Math.ceil(guestCount/2);earn+=q}
 }}
function endShow(){
 if(earn){let daily=me.firstGigDay!==showDay();if(daily){me.firstGigDay=showDay();earn+=500}me.coins+=earn;me.shows=(me.shows||0)+1;keep();payout(earn,daily?tr('첫 공연 +500 포함','Includes daily +500'):tr('공연 정산','Show earnings'))}
 if(earn&&Date.now()-(me.lastLetter||0)>=1800000){let text=tr(['지나가다가 한 곡 더 듣고 싶어 멈췄어. 내일도 들려줘.','네가 연주한 오늘 저녁을 기억할게.','오늘 하루 힘들었는데 네 음악 덕에 좀 쉬었어.'],['I stopped on my way home to hear one more song.','I will remember this evening because of you.','It was a long day. Your music helped me rest.'])[me.letters.length%3]+' — '+(me.sex?'Leo':'Mina')
 if(!me.letters.includes(text)){me.lastLetter=Date.now();me.letters.unshift(text);keep();toast('✉ '+tr('새 쪽지','Fan mail')+'　+'+earn+' ●')}}
 guestCount=earn=0;presses=[]
}
function atGangmul(){return place===2&&spots.some(a=>a.n==="강물이"&&distance(a)<3.4)}
function adopt(){return petGallery()}
function legacyAdopt(){if(!atGangmul()||me.pet||!me.petPass)return;popup(tr('강물이의 선물','Gangmul’s gift'),'<div class=tiles>'+petNames().map((n,i)=>'<button onclick="petForm('+i+')">'+(i<3?'🐕':'🐈')+' '+n+'</button>').join('')+'</div><button onclick="closeBox()">'+tr('나중에','Later')+'</button>')}
function petForm(i){popup(petNames()[i],'<canvas id=chosenPet style="display:block;margin:auto"></canvas><button onclick="adopt()">←</button> <input id=petname maxlength=15 placeholder="Choco"><button class=accent onclick="unlock('+i+')">'+tr('가족 되기 · 한 번만','Adopt · once')+'</button>');portrait($('chosenPet'),i,'animal')}
async function unlock(i){if(!atGangmul()||!Number.isInteger(i)||i<0||i>11||me.pet||!me.petPass||!$('petname').value.trim())return;if(!await ask97(tr('한 번 맺은 인연은 바꿀 수 없어요. 이 친구와 함께할까요?','Your companion is permanent. Adopt this friend?')))return;me.petPass=false;goal('pet');me.pet={...(me.petReplay48?.pet||{}),type:i,name:$('petname').value.trim()};keep();replaceHero();closeBox();ding();toast('✦　♥　✦\n'+me.name+tr('의 ',' × ')+me.pet.name+tr([0,1,2,8,10].includes(i)?'가 반려견이 됐어요!':![6,7].includes(i)?'가 반려묘가 됐어요!':'가 가족이 됐어요!',' · New companion!'))}

$('modal').oncancel=e=>{e.preventDefault();if($('cutBack'))return $('cutBack').click();if(live||!editing)closeBox()}
