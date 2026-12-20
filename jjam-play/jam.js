const chapters=[
 ['FIRST INSTRUMENT',0,'Sosa','gift'],
 ['FIRST RIDE',0,'Jay','board mount walk jump flip'],
 ['FIRST MELODY',0,'Nina','c e g oct pick'],
 ['FIRST JAM',0,'Nina','jam met sync'],
 ['MY FIRST BEAT',0,'Sosa','drums studio chords snap audition save'],
 ['MY FIRST VOICE',0,'Sosa','open vocal tune manual save'],
 ['LEAVE YOUR MARK',2,'Mali','spray'],
 ['A FRIEND FOR LIFE',2,'강물이','pet stroll petwear'],
 ['MY OWN ART',2,'Ploy','art'],
 ['THE CAVE',5,'Echo Cave','cave note'],
 ['MY FIRST CUSTOM',1,'Ren','custom'],
 ['FIRST DJ SET',10,'JAM DJ','decks match mix filter set']
]
const tasks={
 gift:'Sosa에게 피아노 받기',equip:'인벤토리에서 피아노 장착',play:'악기 꺼내기',key:'건반 한 번 누르기',board:'Jay에게 보드 받기',mount:'보드에 올라타기',walk:'보드로 8m 이동',jump:'점프',flip:'점프 중 한 번 더 눌러 백덤블링 착지',c:'도 · C',e:'미 · E',g:'솔 · G',oct:'옥타브 + 또는 −',pick:'악기 이름을 눌러 다른 소리 선택',jam:'Nina와 같이 연주',met:'메트로놈 켜기',sync:'SYNC에서 BPM 선택',drums:'Sosa에게 드럼 받기',studio:'트랙 열기',chords:'추천 코드 8마디 추가',snap:'음표 선택 후 딱 맞춤',audition:'재생해 보기',save:'제목을 지어 프로젝트 저장',open:'저장한 테이프 열기',vocal:'마이크 녹음 또는 여기를 눌러 보이스 연습 시작',tune:'파형 음정편집에서 자동 보정 후 적용',manual:'음정 블록 변경 후 적용',spray:'Mali와 벽화 그리기',pet:'강물이 옆에서 3초간 4회 연주 후 입양',stroll:'반려동물과 8m 산책',petwear:'PAW CLUB에서 옷 입히기',art:'Ploy 작업실에서 그림 저장',cave:'동굴 안으로 들어가기',note:'동굴 벽에 그림 그리기',custom:'Ren과 그림을 넣은 의상 만들기',decks:'두 곡 불러오기',match:'BPM 동기화',mix:'크로스페이더 움직이기',filter:'필터 조절',set:'DJ SET 녹음 후 저장'}
const englishTasks='Get piano|Equip piano in Inventory|Play|Press a key|Get board|Ride|Ride 8 m|Jump|Tap Jump twice and land|C|E|G|Change octave|Change sound|Jam with Nina|Turn on MET|Choose BPM in SYNC|Get drums|Open tracks|Add suggested chords|Snap notes|Play song|Save project|Open tape|Record or add practice vocal|Apply auto tune|Edit a note and apply|Paint a wall|Play 4 notes over 3 s and adopt|Walk 8 m|Equip pet clothes|Save artwork|Enter cave|Draw on the cave wall|Design with art|Load both decks|Sync decks|Crossfade|Filter|Record and save DJ set'.split('|')
const melodyNotes={c:0,e:4,g:7}
function questOctave(d){const next=clamp(oct+d,-4,4);if(next!==oct){oct=next;render();goal('oct')}}
function taskText(k){
 const labels={custom:tr('옷을 고르고 그림을 그린 뒤 제작 · 착용','Choose clothing, draw, then Make & wear'),chords:tr('여기를 눌러 8마디 코드 추가','Tap here to add 8 bars of chords'),spray:tr('스프레이 → 벽이나 바닥 6m 안에서 분사','Spray within 6 m of a wall or ground'),
 snap:tr('추천 코드를 박자에 맞추기','Snap chords to the beat'),save:tr('테이프에 프로젝트 저장','Save project to Tapes'),
 jump:tr('점프를 눌러 숙이고 떼서 뛰기','Hold Jump to crouch, release to jump'),flip:tr('점프를 뗀 뒤 → 공중에서 점프 한 번 더 → 착지','Jump, jump again in midair, then land'),
 board:tr('Jay에게 '+boardName()+' 받기','Get your '+boardName()+' from Jay'),mount:boardName()+tr(' 타기 · B',' · Ride (B)'),walk:boardName()+tr('로 8m 이동',' · Ride 8m'),
 note:tr('동굴 벽에 그림 그리기','Draw on the cave wall'),tune:tr('자동 보정 후 적용','Auto-correct & apply'),manual:tr('첫 음 +1 반음 후 적용','Raise first note one semitone & apply'),
 vocal:tr('여기를 눌러 보이스 연습 시작','Add practice voice'),pet:me.pet?tr('강물이 옆에서 반려동물과 인사','Greet Gangmul with your pet'):tr('3초 동안 4음 연주 후 입양','Play 4 notes over 3s, then adopt'),
 decks:tr('데모 두 곡 올리기','Load two demos'),match:tr('SYNC로 두 곡 재생','Sync & play'),mix:tr('B 쪽으로 믹스','Fade towards B'),filter:tr('고음 줄이기','Lower the filter'),set:tr('DJ 세트 녹음 시작','Record your DJ set')}
 if(labels[k])return labels[k]
 if(k in melodyNotes)return tr('흰 건반 '+tasks[k]+' 누르기','Play white key '+k.toUpperCase())
 if(k==='oct')return tr('옥타브 ＋ 또는 − 누르기','Tap octave + or −')
 if(k==='pick')return tr('악기 이름 옆 ‹ › 로 소리 바꾸기','Change sound with ‹ ›')
 return en?englishTasks[Object.keys(tasks).indexOf(k)]||k:tasks[k]}
function questActive(s=me.story){
 return !!s&&!!chapters[s.at]&&!s.pause&&s.accepted===s.at
}
function acceptQuest(n){
 if(!me.story&&n===0)me.story={at:0,accepted:-1,paid:[],gift:false,piano:false,board:false}
 const s=me.story
 if(hasPiano()&&!unlocked('piano'))return inventory()
 if(!s||s.at!==n||!chapters[n]||questActive(s))return
 const giver=spots.find(questGiver);if(!giver||distance(giver)>3.5)return guideStory()
 offeredAt=null;questWin=null;s.accepted=n;s.pause=false;saveLesson(s);keep();missionUpdate();ding()
 startLesson();toast('✓ '+tr('퀘스트 수락','Quest accepted')+' · '+taskText(currentStep()))
}
async function pauseQuest(){
 if(!questActive())return
 const giver=spots.find(questGiver);if(giver&&distance(giver)<=3.4)offeredAt={spot:giver,chapter:me.story.at}
 if(!await ask97(tr('이 퀘스트의 첫 단계로 돌아갈까?','Restart this quest from step one?')))return
 if(me.story.at===1&&ride)rideToggle(true);endLesson(me.story);Object.assign(me.story,{accepted:-1,pause:false,step:0,meters:0});petQuest=0;keep();missionUpdate();journal()
}
function currentStep(){let s=me.story;return questActive(s)?chapters[s.at]?.[3].split(' ')[s.step||0]:null}
function normalizeQuest(){
 const s=me.story
 if(s?.at===11&&s.step>4)Object.assign(s,{step:0,accepted:-1});if(s?.at===0&&s.step>0)Object.assign(s,{step:0,accepted:-1,gift:false,piano:false})
}
function hasPiano(s=me.story){return !!(s?.at>0&&s.gift&&s.paid?.includes(0))}
function unlocked(k){if(k==='piano')return hasPiano()&&me.story.piano===true
 return !me.story||!!me.story[k]}
function goal(k){
 const s=me.story
 if(!s||!k||currentStep()!==k)return
 const [title,,,actions]=chapters[s.at]
 s.step=(s.step||0)+1;s.meters=0
 if(s.step>=actions.split(' ').length){
 let amount=s.paid.includes(s.at)?0:1000
 if(amount){s.paid.push(s.at);me.coins+=amount}
 if(s.at===4)s.gold=true
 if(s.at===11){s.dj=true;setTimeout(()=>{if(live&&me.story===s&&place!==14)enter(14)},1650)}
 endLesson(s);questWin=null;s.at++;s.step=0;s.accepted=-1;if(s.at===8&&me.petReplay48?.resume){Object.assign(s,me.petReplay48.resume);me.petReplay48.resume=null}ding();toast('✓ '+tr('퀘스트 완료','Quest complete')+' · '+title+'　+'+amount+' ●')
 }else toast('✓ '+taskText(k)+' → '+taskText(currentStep()))
 keep();missionUpdate()
 if(typeof questCleanup36==='function')questCleanup36(k)
}
function goalKey(n){goal('key');if(!mode&&n%12===({c:0,e:4,g:7})[currentStep()])goal(currentStep())}
function targetStory(includeOffer=false){
 const s=me.story,ch=chapters[s?.at]
 if(!ch||!includeOffer&&!questActive(s))return
 const city=currentStep()==='note'?9:place===14&&ch[1]===0?14:ch[1],who=({petwear:'PAW',felix:'Felix',dance:'Felix',decks:'JAM DJ'})[currentStep()]||ch[2]
 const a=(city===9?spots:continent?.parts.get(city)?.spots)?.find(v=>v.n.includes(who))
 return a&&{city,a,d:Math.hypot(a.x+(onLand(place)&&onLand(city)?offsetX(city):0)-px,a.z-pz)}
}
let questWin=null
function questList(at,step){
 const items=chapters[at][3].split(' ')
 return items.map((k,i)=>{
 const done=i<step,active=i===step
 const distance=active&&['walk','stroll'].includes(k)?' · '+Math.min(8,Math.floor(me.story.meters||0))+'/8m':''
 return '<span class="'+(done?'qDone':active?'qNow':'qNext')+'">'+(done?'✓ ':active?'▶ ':'○ ')+taskText(k)+distance+'</span>'
 }).join('')
}
function positionQuest(){
 const rect=$('hud').getBoundingClientRect()
 document.body.style.setProperty('--questTop',Math.ceil(rect.bottom+7)+'px')
}
new ResizeObserver(positionQuest).observe($('hud'))
window.addEventListener('resize',positionQuest)
function missionUpdate(){
 document.body.classList.toggle('questMini',playing&&innerHeight<=480)
 const k=currentStep(),b=$('mission'),s=me.story,t=targetStory(),note=melodyNotes[k],win=questWin&&performance.now()<questWin.until&&!k
 const step=s?.step||0,at=win?questWin.at:s?.at,chapter=chapters[at]
 const hint=note!=null&&!playing?tr('악기 꺼내기','Open instrument'):note!=null&&mode?tr('KEYS로 전환','Switch to KEYS'):k?taskText(k):''
 let markup=hasPiano()&&!unlocked('piano')?'◇ '+taskText('equip'):chapter?'◇ '+chapter[2]+' · '+(s.pause?tr('다시 수락','Resume'):tr('퀘스트 수락','Accept quest')):'◇ QUEST'
 if(win||k){
 const count=chapter[3].split(' ').length,n=win?count:step
 markup='<b>'+(win?'✓ '+tr('퀘스트 완료','Quest complete'):chapter[0])+' · '+n+'/'+count+'</b><small>'+tr('의뢰인 ','From ')+chapter[2]+(t&&!s.hide?(t.a.n.startsWith(chapter[2])?'':' → '+t.a.n)+' · '+Math.ceil(t.d)+' m':'')+'</small><span class=qRows>'+questList(at,n)+'</span>'
 if(k&&hint!==taskText(k))markup+='<em>↳ '+hint+'</em>'
 }
 const title=tr('메인 퀘스트','MAIN QUEST')
 const compact=win?'✓ '+tr('퀘스트 완료','Quest complete'):k?chapter[2]+' · '+(step+1)+'/'+chapter[3].split(' ').length+' · '+hint:markup
 markup='<span class="questLabel">'+title+'</span><span class="questDetails">'+markup+'</span><span class="questBrief">'+compact+'</span>'
 if(b.dataset.content!==markup){b.dataset.content=markup;b.innerHTML=markup;const row=b.querySelector('.qNow'),list=b.querySelector('.qRows');if(list)list.scrollTop=row?Math.max(0,row.offsetTop-20):list.scrollHeight}

 for(let el of document.querySelectorAll('#keys [data-p],#deskKeys [data-p]'))el.classList.toggle('nextGoal',!mode&&+el.dataset.p%12===note)
 $('can48').textContent=tr('✎ 스프레이','✎ Spray')+(matchMedia('(pointer:fine)').matches?' [P]':'');$('can48').hidden=!sprayUnlocked()||!(area84()||place===14||onLand(place));const lit={can48:k==='spray',perform:note!=null&&!playing,pad:note!=null&&!!mode,rideBtn:k==='mount',leapBtn:['jump','flip'].includes(k),directTracks:k==='studio'&&!playing,duet:k==='sync',track:k==='studio'&&playing,save:k==='save',patch:k==='pick',prevSound:k==='pick',nextSound:k==='pick',octPlus:k==='oct'&&oct<4}
 for(const [id,on] of Object.entries(lit))$(id)?.classList.toggle('nextGoal',on)
 $('oct').previousElementSibling?.classList.toggle('nextGoal',k==='oct'&&oct>-4)
 for(const el of document.querySelectorAll('[data-met]'))el.classList.toggle('nextGoal',k==='met')
}
let questPointer,nextMission=0
let offeredAt=null
function questGiver(a){return giverInCity(a,place)}
function giverInCity(a,city){
 const c=chapters[me.story?.at]
 return !!c&&(city===c[1]||city===14&&c[1]===0)&&!!a&&(a.n===c[2]||a.n.startsWith(c[2]+' · '))
}
function showQuestOffer(a){
 const s=me.story,c=chapters[s?.at]
 if(!c||!questGiver(a)||questActive())return
 near=a
 if(isDoor(a))lastDoor=a
 path=null;boardSpeed=0;say('')
 const needsPiano=hasPiano()&&!unlocked('piano')
 const label=needsPiano?tr('먼저 피아노 장착하기','Equip piano first'):s.pause?tr('다시 수락','Resume quest'):tr('퀘스트 수락','Accept quest')
 popup(c[2],'<small>'+tr('메인 퀘스트','MAIN QUEST')+' · '+c[0]+'</small><h3>'+taskText(c[3].split(' ')[s.step||0])+'</h3><button class="accent acceptQuest" onclick="'+(needsPiano?'inventory()':'acceptQuest('+s.at+')')+'">'+label+'</button><p>'+questList(s.at,s.step||0)+'</p><button onclick="closeBox()">'+tr('나중에','Later')+'</button>')
 if(!needsPiano)offeredAt={spot:a,chapter:s.at}
}
function approachQuest(){if(spray48)return
 if(path?.quest&&path.quest.city===place&&distance(path.quest.a)<=3.15&&!playing&&!slide&&!jumpY&&!$('modal').open){
  const target=path.quest
  if(target.chapter===me.story?.at){arriveQuest(target.a);return}
 }
 const a=spots.find(questGiver)
 if(!a||distance(a)>3.4){offeredAt=null;return}
 if(offeredAt?.spot===a&&offeredAt.chapter===me.story.at)return
 if(questActive()||playing||slide||jumpY||$('modal').open||hasPiano()&&!unlocked('piano'))return
 showQuestOffer(a)
}
function storyFrame(speed,t){
 approachQuest()
 if(t>nextMission){missionUpdate();nextMission=t+.25}
 const target=targetStory()
 if(typeof questBeacon32==='function')questBeacon32(target,t)
 else{
 if(questPointer&&questPointer.parent!==scene)questPointer=null
 if(target&&currentStep()&&!me.story.hide&&!playing&&(place===14&&target.city===14||onLand(place)&&onLand(target.city))){
 let dx=target.a.x+offsetX(target.city)-px,dz=target.a.z-pz,angle=Math.atan2(dx,dz)
 if(!questPointer)questPointer=mesh(scene,cone,0,0,0,.18,.51,.18,'!#ffc273')
 if(target.d<5&&questGiver(target.a)){questPointer.visible=false}
 else if(target.d<5){questPointer.position.set(px+dx,2.92+.08*Math.sin(t*3),pz+dz);questPointer.rotation.set(Math.PI,0,0)}
 else{questPointer.position.set(px+Math.sin(angle)*1.85,ramp(px,pz)+.15,pz+Math.cos(angle)*1.85);questPointer.rotation.set(Math.PI/2,angle,0,'YXZ')}
 if(target.d>=5||!questGiver(target.a))questPointer.visible=true
 }else if(questPointer)questPointer.visible=false
 }
 const k=currentStep(),s=me.story
 if((k==='walk'&&ride||k==='stroll'&&me.pet)&&speed&&!path){s.meters=(s.meters||0)+speed*delta;if(s.meters>=8)goal(k)}
 if(place===9&&currentStep()==='cave'){goal('cave');paintMural()}



 clubFrame(t)
}
function journal(){
 if(hasPiano()&&!unlocked('piano'))return inventory()
 let s=me.story,c=chapters[s?.at],t=targetStory(true)
 const travel=place===14&&t?'<button class="accent acceptQuest" onclick="guideStory()">'+esc(t.a.n)+' · '+tr('찾아가기','Go to NPC')+'</button>':(place===14||place===9||place===8||place===11)&&c?'<button class="accent acceptQuest" onclick="guideStory()">'+(currentStep()==='note'?tr('벽화 그리기','Paint mural'):tr('밖으로 나가서 찾아가기','Exit & go to ')+c[2])+'</button>':t&&onLand(place)&&onLand(t.city)?'<button class="accent acceptQuest" onclick="guideStory()">'+esc(t.a.n)+' · '+(t.city===place&&t.d<=3.4?tr('말 걸기','Talk'):tr('찾아가기','Go to NPC')+' '+Math.ceil(t.d)+'m ↗')+'</button>':''
 popup('QUEST',`<div class=row><button onclick="inventory()">INVENTORY</button><button onclick="eventsPanel()">EVENT</button><button onclick="openDJ()">JAM DJ</button></div>
 ${!s?'<h2>01 / FIRST INSTRUMENT</h2><p>New York · '+taskText('gift')+'</p><button class="accent acceptQuest" onclick="acceptQuest(0)">'+tr('퀘스트 수락 · 기존 아이템 유지','Accept quest · Keep items')+'</button><hr><p>'+tr('기존 세이브 유지 중. 새 이야기를 시작하면 장비·코인·반려동물과 위치가 초기화돼. 계정과 음악은 유지돼.','Starting again resets gear, coins, companion and location. Your account and music stay.')+'</p><button onclick="beginStory(this)">'+tr('백업 후 새 이야기 시작','Back up & start story')+'</button>':!c?'✦ ALL SESSIONS COMPLETE':
 '<h2>'+String(s.at+1).padStart(2,'0')+' / '+c[0]+'</h2><small>'+places[t?.city??c[1]]+' · '+c[2]+'　● '+(s.paid.includes(s.at)?0:'1,000')+'</small>'+(questActive(s)?'<p class=nowTask>▶ '+taskText(currentStep())+'</p>':'')+travel+'<p>'+questList(s.at,s.step||0)+'</p><div class=row>'+(questActive(s)?'<button onclick="pauseQuest()">'+tr('퀘스트 포기','Abandon quest')+'</button>':'')+'<button onclick="me.story.hide=!me.story.hide;keep();journal()">GPS '+(s.hide?'OFF':'ON')+'</button>'+'</div>'}
`)
}
function arriveQuest(a){
 path=null;near=a;boardSpeed=0;say('');resetMove()
 if(isDoor(a))lastDoor=a
 if(!questActive())return showQuestOffer(a)
 const k=currentStep()
 if(k==='gift'||k==='drums'||k==='board')return storyTalk(a)
 if(k==='open')return tapes()
 if(k==='note'&&place===9)return paintMural()
 if(k==='studio')return tracks()
 if(k==='pet'&&me.pet)return greetPet()
 if(a.action)return a.action()
 if(['jam','c','pet'].includes(k))return startLesson();if(['tune','manual','vocal','audition','snap','chords'].includes(k))return tracks();if(k==='save')return tapes();missionUpdate()
}
function continueAtQuest(){
 const t=targetStory()
 if(!t||t.city!==place||t.d>3.4)return journal()
 near=t.a;closeBox();talk()
}
function guideStory(){if(area84()){trip84(0);return guideStory()}if(place===14){
 const local=targetStory(true)
 if(!local){toggle78();if(place!==14)guideStory();return}
 const a=local.a
 if(local.d<=3.4){closeBox();arriveQuest(a);return}
 navigate(a.x+1.55*Math.sin(a.a?.o.rotation.y||0),a.z+1.55*Math.cos(a.a?.o.rotation.y||0),a.n);path.quest={chapter:me.story.at,city:place,a};return
 }
 const t=targetStory(true)
 if(place===9&&currentStep()==='note'){closeBox();paintMural();return}
 if(place===9||place===8||place===11){const exit=spots.find(a=>a.n==='EXIT');if(exit){closeBox();exit.action();guideStory()}return}
 if(!t||!onLand(place)||!onLand(t.city))return
 offeredAt=null
 if(t.city===place&&t.d<=3.4){closeBox();arriveQuest(t.a);return}
 acrossTo(t.city,t.a.x,t.a.z+(t.a.z>6?-1:1)*(t.a.type==='npc'?1.55:.8))
 if(path)path.quest={chapter:me.story.at,city:t.city,a:t.a}
}
function backupLocal(){
 return new Promise((ok,fail)=>{
 let req=indexedDB.open('sideb'+slot,1)
 req.onupgradeneeded=()=>req.result.createObjectStore('t');req.onerror=fail
 req.onsuccess=()=>{let src=req.result,tx=src.transaction('t'),read=tx.objectStore('t').getAll()
 read.onerror=fail;read.onsuccess=()=>{
 let q=indexedDB.open('jam-archive-'+slot,1);q.onupgradeneeded=()=>q.result.createObjectStore('original');q.onerror=fail
 q.onsuccess=()=>{let w=q.result.transaction('original','readwrite'),store=w.objectStore('original')
 w.oncomplete=ok;w.onabort=fail
 store.get(1).onsuccess=e=>{if(!e.target.result)store.put({me,tapes:read.result,draft:get(slot+'jamProject'),mural:localStorage['cave'+me.name]},1)}
 }}
 }
 })
}
async function beginStory(btn){
 if(me.story||!await ask97(tr('백업 후 뉴욕에서 새로 시작할까? 기존 진행도는 초기화돼.','Back up and reset progress?')))return
 btn.disabled=true
 try{await backupLocal();clearTimeout(saveTimer);const r=await api('beginStory');if(!r.profile?.story)throw Error()
 me={...copy(defaults),...r.profile};delete me._login;delete me._seq;ride=false;rememberClothes();keep();await startMain79(true)
 }catch{btn.disabled=false;toast(tr('저장 공간과 연결을 확인해 줘','Check storage and connection'))}
}
function inventory(){myInfo()}
function equipment83(){
 const base=hasPiano()&&!unlocked('piano')?'<button class=accent onclick="equipPiano()">'+tr('기본 피아노 장착','Equip starter piano')+'</button>':''
 return base+'<button onclick="gallery()">ART</button> '+(me.designs||[]).map((v,i)=>'<button onclick="wearDesign('+i+')">'+esc(v.text||'Custom '+(i+1))+'</button>').join('')+(me.design?'<button onclick="wearDesign(-1)">↶ BASIC</button>':'')
}
function equipPiano(){
 if(!hasPiano()||unlocked('piano'))return
 me.story.piano=true;keep();replaceHero();missionUpdate();closeBox()
 toast(tr('피아노 장착 완료! 악기를 꺼내 건반을 눌러 봐.','Equipped! Open your instrument and play a key.'))
}
function claimPiano(){
 const t=targetStory()
 if(currentStep()!=='gift'||![0,14].includes(place)||!t||t.d>3.5)return journal()
 me.story.gift=true;me.story.piano=false;goal('gift');replaceHero()
 popup('FIRST INSTRUMENT · ✓','<p>'+tr('기본 피아노를 받았어. 인벤토리에서 직접 장착해 봐.','Your starter piano is in your inventory. Equip it to play.')+'</p><button class=accent onclick="inventory()">'+tr('인벤토리 열기','Open inventory')+'</button>')
}
function storyTalk(a){
 const k=currentStep()
 if(!k&&questGiver(a)){journal();return true}
 if(a.n==='Sosa'&&k==='gift'){popup('Sosa','<p>'+tr('JJ:AM에 온 걸 환영해! 네 첫 피아노야. 어떤 소리를 들려줄지 기대할게.','Welcome to JJ:AM! Here’s your first piano. Let’s hear your sound.')+'</p><button class=accent onclick="claimPiano()">'+tr('퀘스트 완료 · 피아노 받기','Complete quest · Get piano')+'</button>');return true}
 if(a.n==='Jay'&&k==='board'){me.story.board=true;goal(k);ding();return true}
 if(a.n==='Sosa'&&k==='drums'){lessonBeat();return true}
 return false
}
function storySpots(){
 const counter=(x,z,name,action)=>{
 let s=roomSpot(x,z,name,action),dj=name.startsWith('Felix')
 s.a=body({...profileAt(Math.abs(x)%7),shirt:dj?0:46,phones:dj?4:0},false)
 s.a.o.position.set(dj?0:x-1.15,0,dj?-4:z+.12);s.a.o.rotation.y=dj?0:Math.PI;s.bpm=dj?126:68
 }
 if(place===2){counter(14,11.4,'Mali · SPRAY',()=>currentStep()==='spray'?lessonSpray():canShop());counter(20,11.4,'Ploy · ART',()=>currentStep()==='art'?artBoard(false):ploy73())}
 if(place===1)counter(30,11.4,'Ren · CUSTOM LAB',customLab)
 if(place===10){roomSpot(0,-2,'JAM DJ',openDJ).labelY=1.72;roomSpot(-16,11,'SOSA CLUB',enterClub).labelY=2.05}
}
function walkSchedule(a,j,t,r,c){
 const block=Math.floor((Date.now()/1000+j*11)/50)%4
 if(r.block!==block){r.block=block;r.rest=t+1.5+j%3;r.pace=(place===2?.8:place===0?1.5:1.1)+j%3*.14;r.dest=[-30,6,27,-12][block]+(j%3-1)*2;r.dir=c.x<r.dest?1:-1;r.resident=({0:['Ruby','June','Cole','Ash','Ivy','Dee','Ty','Lola','Kai','Jules'],1:['Mio','Rin','Akira','Yuta','Miki','Sho','Hana','Ken','Ryo','Hina'],2:['Kwan','Som','Nam','Wan','Lek','Mint','Bee','Pat','Pim','Nok'],4:['강민','서아','지수','도윤','은서','하윤','준서','연우','민서','하람'],10:['Nina','Max','Finn','Paul','Mia','Theo','Noah','Anna','Jan','Lea']})[place]?.[j]}
 for(const b of walkers)if(b!==a&&b.route&&Math.abs(b.o.position.z-c.z)<.5&&(b.o.position.x-c.x)*r.dir>0&&Math.abs(b.o.position.x-c.x)<1.15){r.lane=2.1+((j+block+1)%4)*.8;if(t>(r.greet||0)){r.hello=t+1.1;r.greet=t+18}break}
}
const artKey=()=>slot+'wallArt'
function artBoard(spray){
 popup(spray?'MALI · STREET ART':'PLOY · ART STUDIO',`<canvas id=artpad width=400 height=300 style="width:100%;touch-action:none;border-radius:12px"></canvas>
 <div class=row><input type=color id=inkColor value="#ff994b"><input type=range min=2 max=36 id=brushWidth value=10><button id=rubArt>⌫</button><button id=undoArt>↶</button><button id=redoArt>↷</button><button class=accent id=keepArt>${tr('저장','Save')}</button><button onclick="gallery()">Gallery</button></div>`)
 const c=$('artpad'),g=c.getContext('2d'),history=[];g.fillStyle=spray?'#393646':'#e7ddc4';g.fillRect(0,0,400,300)
 if(spray){g.fillStyle='#ffffff16';for(let i=0;i<15;i++){g.fillRect(0,i*20,400,1);for(let j=0;j<11;j++)g.fillRect(j*40+i%2*20,i*20,1,20)}}
 let last=null
 const backdrop=g.getImageData(0,0,400,300),future=[]
 let rubbing=false
 $('rubArt').onclick=e=>{rubbing=!rubbing;e.target.classList.toggle('on',rubbing)}
 $('redoArt').onclick=()=>{if(future.length){history.push(g.getImageData(0,0,400,300));g.putImageData(future.pop(),0,0)}}
 function paintDot(e){
 let r=c.getBoundingClientRect(),x=(e.clientX-r.left)*400/r.width,y=(e.clientY-r.top)*300/r.height,d=+$('brushWidth').value
 g.strokeStyle=g.fillStyle=$('inkColor').value
 if(rubbing){g.save();g.beginPath();g.arc(x,y,d,0,Math.PI*2);g.clip();g.putImageData(backdrop,0,0,Math.floor(x-d),Math.floor(y-d),2*d,2*d);g.restore()}else if(spray){for(let i=0;i<80;i++){let f=Math.random()*Math.PI*2,u=Math.random()*d;g.fillRect(x+u*Math.cos(f),y+u*Math.sin(f),1.3,1.3)}}
 else{g.beginPath();g.lineCap='round';g.lineWidth=d;g.moveTo(...(last||[x+.01,y]));g.lineTo(x,y);g.stroke()}
 last=[x,y]
 }
 c.onpointerdown=e=>{last=null;future.length=0;c.setPointerCapture(e.pointerId);history.push(g.getImageData(0,0,400,300));if(history.length>12)history.shift();paintDot(e)}
 c.onpointermove=e=>{if(c.hasPointerCapture(e.pointerId))paintDot(e)}
 $('undoArt').onclick=()=>{if(history.length){future.push(g.getImageData(0,0,400,300));g.putImageData(history.pop(),0,0)}}
 $('keepArt').onclick=async()=>{
 if(!history.length)return
 const picture=c.toDataURL()
 try{
 localStorage[artKey()+(spray?'spray':'')]=picture
 if(spray)streetMural()
 goal(spray?'spray':'art')
 if(await ask97(tr('다른 플레이어에게도 공개할까?','Publish in the public gallery?')))await api('exhibit',{picture})
 closeBox();ding()
 }catch{toast(tr('저장 공간 또는 공개 크기 제한을 확인해 줘','Check storage or image size'))}
 }
}
function streetMural(){
 const root=continent?.parts.get(2)?.root,picture=localStorage[artKey()+'spray']
 if(!root||!picture)return
 let m=root.getObjectByName('sprayWall')
 if(!m){m=new T.Mesh(new T.PlaneGeometry(3.2,2.4),new T.MeshBasicMaterial());m.name='sprayWall';root.add(m);m.position.set(14,1.42,11.73);m.rotation.y=Math.PI}
 const map=new T.TextureLoader().load(picture);map.colorSpace=T.SRGBColorSpace;m.material.map?.dispose();m.material.map=map;m.material.needsUpdate=true
}
async function gallery(offset=0){
 popup('ART · GALLERY','<div id=artGrid></div>')
 const grid=$('artGrid')
 function add(v){let p=document.createElement('article'),img=document.createElement('img');img.src=v.picture;img.style.width='100%';p.textContent=v.artist;p.append(img);grid.append(p)
 if(v.id){const heart=document.createElement('button');p.append(heart);like73(v,heart);img.onclick=()=>artView73(v)}
 if(v.mine){let b=document.createElement('button');b.textContent='×';b.onclick=async()=>{if(await ask97(tr('공개 작품 삭제?','Remove public art?'))){await api('removeArt',{id:v.id});gallery()}};p.append(b)}}
 for(let key of [artKey(),artKey()+'spray'])if(localStorage[key])add({picture:localStorage[key],artist:me.name+' · Local'})
 try{const rows=await api('catalog',{offset});if(grid!==$('artGrid'))return;for(let v of rows)add(v)
 for(const n of [-8,8])if(n<0?offset:rows.length===8){const b=document.createElement('button');b.textContent=n<0?'←':'→';b.onclick=()=>gallery(offset+n);grid.append(b)}}catch{toast('Gallery offline')}
}
function wearDesign(i){
 const d=safeStyle(me.designs?.[i])
 if(d?.base83!=null){
 const k=renKind83(d.fit)
 if(!owned(k,d.base83)&&me[k]!==d.base83)return toast(tr('원본 의상을 확인해 줘','Check the original item'))
 me[k]=d.base83
 }
 me.design=d;keep();replaceHero();closeBox();ding()
}
const labelMaterials=new Map()
function labBadge(root,d){
 const key=JSON.stringify(d)
 if(!labelMaterials.has(key)){
 let c=document.createElement('canvas');c.width=192;c.height=160;let g=c.getContext('2d')
 if(d.patch?.length===1626)decode73(g,d.patch);else if(d.patch)for(let j=0;j<192;j++){const pixel=d.patch.slice(j*6,j*6+6);if(d.mask&&pixel==='e7ddc4')continue;g.fillStyle='#'+pixel;g.fillRect(j%16*12,Math.floor(j/16)*10,12,10)}
 g.fillStyle=ivory;g.font='bold 23px sans-serif';g.textAlign='center';g.fillText(d.text,96,148,188)
 let map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 labelMaterials.set(key,new T.MeshBasicMaterial({map,transparent:true}))
 if(labelMaterials.size>48)labelMaterials.delete(labelMaterials.keys().next().value)
 }
 // Project ink onto the garment triangles, leaving the silhouette unchanged.
 const dims=({0:[-.18,.18,.24],40:[.22,.23,.095],41:[-.38,.14,.09]})[d.fit]
 const ax=(d.x-50)*.0018,ay=(dims?.[0]??.31)+(50-d.y)*.0018,r=(50-d.angle)*.03
 const ray=new T.Raycaster(),front=new v3(0,0,-1),plane=new T.PlaneGeometry(dims?.[1]??.11+d.size*.002,dims?.[2]??.085+d.size*.0016,20,16)
 root.updateWorldMatrix(true,true)
 const points=plane.attributes.position,normal=front.clone().transformDirection(root.matrixWorld)
 for(let j=0;j<points.count;j++){
  const u=points.getX(j),v=points.getY(j),x=ax+u*Math.cos(r)-v*Math.sin(r),y=ay+u*Math.sin(r)+v*Math.cos(r)
  ray.set(root.localToWorld(new v3(x,y,.6)),normal)
  const hit=ray.intersectObjects(root.children,true)[0]
  points.setXYZ(j,x,y,hit?root.worldToLocal(hit.point).z+.003:.16)
 }
 const m=new T.Mesh(plane,labelMaterials.get(key));m.userData.renPrint83=true;root.add(m)
}
function safeStyle(d){
 if(!d||![12,1,3,0,40,41].includes(d.fit)||![d.color,d.sleeve,d.pocket].every(validDye))return null
 const limit83=d.fit===40?hatColors.length:clothing.length
 const base83=Number.isInteger(d.base83)&&d.base83>=(d.fit===40?1:0)&&d.base83<limit83?d.base83:undefined
 return {base83,mask:!!d.mask,fit:d.fit,text:String(d.text).slice(0,14),color:d.color,sleeve:d.sleeve,pocket:d.pocket,patch:typeof d.patch==='string'&&/^(?:[a-f0-9]{1152}|[a-f0-9]{90}[A-Za-z0-9+/]{1536})$/.test(d.patch)?d.patch:null,...Object.fromEntries(['x','y','size','angle'].map(k=>[k,clamp(k==='size'?d.size|0:d[k]|0,0,100)]))}
}

// Personal paint, stored as small disks in district space.
let spray48=null,paint48=[]
const sprayKey=()=>slot+'sharedWall28'
const dotShape=new T.CircleGeometry(1,20),dotAxis=new v3(0,0,1)
const paintGroups=new Map()
// Local coordinates keep the mask on one box face even after crossing districts.
// The speckles are identical at every stamp, so rasterise them once.
// A shared alpha mask needs two triangles per instance, even on long strokes.
const mask82=(()=>{
 const side=256,rgba=new Uint8Array(side*side*4)
 function disk(x,y,r){
 const cx=(1+x)*side/2,cy=(1+y)*side/2,R=r*side/2
 for(let j=Math.max(0,Math.floor(cy-R));j<Math.min(side,cy+R);j++)
 for(let i=Math.max(0,Math.floor(cx-R));i<Math.min(side,cx+R);i++){
 if((i+.5-cx)**2+(j+.5-cy)**2<=R*R)rgba.fill(255,4*(j*side+i),4*(j*side+i+1))
 }
 }
 disk(0,0,.51)
 for(let i=0;i<42;i++){
 const a=i*2.39996,l=.51+.45*(i/42)**1.6
 disk(l*Math.cos(a),l*Math.sin(a),.075-.047*i/42)
 }
 const tex=new T.DataTexture(rgba,side,side)
 tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true
 return tex
})()
const mistStamp=new T.PlaneGeometry(2,2)
const stamp82={n:new v3(),turn:new T.Quaternion(),rotation:new T.Quaternion(),pos:new v3(),scale:new v3(),matrix:new T.Matrix4()}
// Reserve a conservative local bound as we append, avoiding a full instance walk.
function bound82(m,x,y,z,r){
 const b=m.boundingSphere??=new T.Sphere(new v3(x,y,z),0)
 b.radius=Math.max(b.radius,Math.hypot(b.center.x-x,b.center.y-y,b.center.z-z)+r*1.42)
}
function removeStamp82(d){
 const slot=inkSlots73.get(d)
 if(!slot)return
 const [mesh,k]=slot;detach83(mesh)
 inkSlots73.delete(d)
 if(d[10]||++mesh.userData.erased82===mesh.count){
 if(d[10])paintGroups.delete(k)
 else for(const [key,value] of paintGroups)if(value===mesh){paintGroups.delete(key);break}
 mesh.removeFromParent();mesh.dispose();mesh.material.dispose()
 }else{
 mesh.setMatrixAt(k,empty82);mesh.instanceMatrix.needsUpdate=true
 }
}
const empty82=new T.Matrix4().makeScale(0,0,0)
const brushRatio=[.72,.45,.29,.25,.25,.4]
// Fraction of the segment covered by the unit box supporting its first endpoint.
function paintReach(from,to,inverse){
 const start=from.clone().applyMatrix4(inverse),end=to.clone().applyMatrix4(inverse)
 let t=1
 for(const axis of ['x','y','z']){
 const delta=end[axis]-start[axis]
 if(Math.abs(delta)>1e-8)t=Math.min(t,(Math.sign(delta)*.50001-start[axis])/delta)
 }
 return clamp(t,0,1)
}
function strokeJoin(a,b){
 if(!a||a.city!==b.city||a.n.dot(b.n)<.9999)return -1
 if(Math.abs((b.p.x-a.p.x)*a.n.x+(b.p.y-a.p.y)*a.n.y+(b.p.z-a.p.z)*a.n.z)>.003)return -1
 if(a.face===b.face&&(a.face!=null||a.obj===b.obj&&a.instance===b.instance))return 1
 if(!a.inverse||!b.inverse)return -1
 const exit=paintReach(a.p,b.p,a.inverse),entry=1-paintReach(b.p,a.p,b.inverse)
 return (entry-exit)*a.p.distanceTo(b.p)<=.002?(entry+exit)/2:-1
}
function paintFace(hit,matrix,root){
 if(hit.object.geometry!==cube)return null
 const m=new T.Matrix4().copy(root.matrixWorld).invert().multiply(matrix)
 return m.elements.map(x=>Math.round(x*10000)).join(',')+':'+hit.face.normal.toArray().join(',')
}
// Rasterize only stamps clipped by the edge of the eraser. Runs reuse the saved wall format.
function cut79(d,a,b,r){
 const axis=new v3(...d.slice(6,9)).normalize(),q=new T.Quaternion().setFromUnitVectors(dotAxis,axis).invert()
 const center=new v3(...d.slice(3,6)),A=a.clone().sub(center).applyQuaternion(q),B=b.clone().sub(center).applyQuaternion(q)
 if(Math.abs(B.z)>.012)return d
 const dx=B.x-A.x,dy=B.y-A.y,len=dx*dx+dy*dy||1
 function dist(x,y){
 const t=clamp(((x-A.x)*dx+(y-A.y)*dy)/len,0,1)
 return (x-A.x-dx*t)**2+(y-A.y-dy*t)**2
 }
 const R=d[2],s=d[10]?.[0]||clamp(R/32,.0005,.004),runs=[]
 if(R&&dist(0,0)>=(r+R)**2)return d
 if(R&&R<=r&&dist(0,0)<=(r-R)**2)return null
 let changed=false
 function clip(left,right,y){
 if(y*s<Math.min(A.y,B.y)-r||y*s>Math.max(A.y,B.y)+r){runs.push(left,right,y);return}
 let from=left
 for(let x=left;x<right;x++){
 if(dist(x*s,y*s)>r*r)continue
 if(x>from)runs.push(from,x,y)
 changed=true;from=x+1
 }
 if(from<right)runs.push(from,right,y)
 }
 if(d[10]){
 const data=d[10][1]
 for(let k=0;k<data.length;k+=3)clip(data[k],data[k+1],data[k+2])
 }else{
 const span=Math.floor(R/s),style=d[11],angle=style===1?(d[3]*57+d[4]*93+d[5]*137)*.04/R:.58
 const cs=Math.cos(angle),sn=Math.sin(angle)
 const dust=[]
 if(style===1)for(let i=0;i<42;i++){const t=angle+i*2.39996,l=.51+.45*(i/42)**1.6;dust.push([l*Math.cos(t),l*Math.sin(t),(.075-.047*i/42)**2])}
 function has(x,y){
 if(style===1){
 if(x*x+y*y<=.51**2)return true
 for(let i=0;i<dust.length;i++){const p=dust[i];if((x-p[0])**2+(y-p[1])**2<p[2])return true}
 return false
 }
 if(style===2)return (x*cs+y*sn)**2+((y*cs-x*sn)/.31)**2<=1
 return x*x+y*y<=1
 }
 for(let y=-span;y<=span;y++){
 let start
 for(let x=-span;x<=span+1;x++){
 if(x<=span&&has(x*s/R,y*s/R)){start??=x;continue}
 if(start!=null){clip(start,x,y);start=null}
 }
 }
 }
 if(!changed)return d
 if(!runs.length)return null
 const next=[...d.slice(0,10),[s,runs]];next[2]=0
 if(sharedMarks.has(d))sharedMarks.add(next)
 inkTimes.set(next,inkTimes.get(d)||0)
 return next
}
function inBucket(d,p){
 const v=p.clone().sub(new v3(...d.slice(3,6))).applyQuaternion(new T.Quaternion().setFromUnitVectors(dotAxis,new v3(...d.slice(6,9))).invert())
 const [s,runs]=d[10],x=Math.round(v.x/s),y=Math.round(v.y/s)
 for(let i=0;i<runs.length;i+=3)if(runs[i+2]===y&&x>=runs[i]&&x<runs[i+1])return true
 return false
}
const fillPlane=new T.PlaneGeometry(1,1)
let fillSerial=0
function showBucket(root,d,groups){
 const [s,runs]=d[10],p=new v3(...d.slice(3,6)),n=new v3(...d.slice(6,9)),q=new T.Quaternion().setFromUnitVectors(dotAxis,n)
 const mesh=new T.InstancedMesh(fillPlane,new T.MeshBasicMaterial({color:d[1]}),runs.length/3)
 const pos=new v3(),mat=new T.Matrix4(),scale=new v3()
 for(let i=0;i<runs.length;i+=3){
 const a=runs[i],b=runs[i+1]
 pos.set((a+b-1)*s/2,runs[i+2]*s,.004).applyQuaternion(q).add(p)
 mesh.setMatrixAt(i/3,mat.compose(pos,q,scale.set((b-a)*s,s,1)))
 }
 orderInk(mesh,d);mesh.userData.ink=true;mesh.frustumCulled=false;root.add(mesh);const key='fill'+fillSerial++;groups.set(key,mesh);if(groups===paintGroups)inkSlots73.set(d,[mesh,key])
}
function restorePaint(){loadMarks()}
function rebuildDots(){
 invalidate83()
 for(let o of paintGroups.values()){o.removeFromParent();o.dispose();o.material.dispose()}
 paintGroups.clear()
 for(let d of paint48)showDot(d)
}
function dotKey(d){return d[0]+d[1]+':'+(d[11]||0)+':'+(inkTimes.get(d)??(d[9]===null?0:d[9]))}
const inkSlots73=new WeakMap()
function showDot(d,groups=paintGroups,capacity=96){
 inkChanged83()
 const [city,color,r,x,y,z,i,j,k]=d
 const root=continent?.parts.get(city)?.root
 if(!root)return
 if(d[10])return showBucket(root,d,groups)
 const style=d[11]||0
 let key=dotKey(d),o=groups.get(key)
 if(!o||o.count>=o.instanceMatrix.count){
 if(o)groups.set(key+'/'+o.id,o)
 o=new T.InstancedMesh(style===1?mistStamp:dotShape,new T.MeshBasicMaterial({color,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),capacity)
 if(style===1){o.material.map=mask82;o.material.alphaTest=.4}
 o.userData.erased82=0;orderInk(o,d);o.count=0;o.frustumCulled=true;o.userData.ink=true;root.add(o);groups.set(key,o)
 }
 detach83(o)
 const {n,turn,rotation,pos,scale,matrix}=stamp82
 n.set(i,j,k).normalize()
 turn.setFromUnitVectors(dotAxis,n)
 if(style)turn.multiply(rotation.setFromAxisAngle(dotAxis,style===2?.58:(x*57+y*93+z*137)*.04/r))
 if(groups===paintGroups)inkSlots73.set(d,[o,o.count])
 o.setMatrixAt(o.count++,matrix.compose(pos.set(x,y,z).addScaledVector(n,.008),turn,scale.set(r,style===2?r*.31:r,r)))
 bound82(o,pos.x,pos.y,pos.z,r)
 o.instanceMatrix.needsUpdate=true
}
// Sample the actual rendered stamps in district space, including newly appended instances.
function pickInk76(p,groups,root){
 let ink=null,order=-Infinity
 for(const group of groups)for(const m of group.values()){
 if(!m.isInstancedMesh||m.parent!==root||(!m.visible&&!batchFor83.has(m))||m.renderOrder<order)continue
 const a=m.instanceMatrix.array
 let tolerance=Infinity
 for(let k=m.count-1;k>=0;k--){
 const i=k*16,x=p.x-a[i+12],y=p.y-a[i+13],z=p.z-a[i+14]
 const r2=a[i]**2+a[i+1]**2+a[i+2]**2
 if(!r2||x*x+y*y+z*z>(Math.sqrt(r2)+.012)**2+.0004)continue
 const u=(x*a[i]+y*a[i+1]+z*a[i+2])/Math.sqrt(r2)
 const h=Math.hypot(a[i+4],a[i+5],a[i+6])
 if(!h)continue
 const v=(x*a[i+4]+y*a[i+5]+z*a[i+6])/h
 const depth=Math.abs(x*a[i+8]+y*a[i+9]+z*a[i+10])/Math.sqrt(r2)
 if(depth>.018)continue
 const margin=(u/(Math.sqrt(r2)+.008))**2+(v/(h+.008))**2
 if(margin>1||margin>=tolerance)continue
 tolerance=margin;ink='#'+m.material.color.getHexString();order=m.renderOrder
 break
 }
 }
 return ink
}
function aimSpray(trigger){
 if(place===13)return
 if(paintLoading)return toast(tr('그림 불러오는 중','Loading artwork'))
 if(spray48)return spray48.quit()
 if(!sprayUnlocked())return journal()
 if(jet84||cast84||ski84||swim84())return toast(tr('이동 장비를 먼저 내려 줘','Return to land first'))
 if(!(area84()||place===14||onLand(place))||playing)return toast(tr('야외에서 사용해 줘','Use outdoors'))
 if(ride)rideToggle(true);if(ride)return
 resetMove();path=null
 const bar=document.createElement('section')
 bar.id='sprayBar'
 bar.innerHTML='<div><input type=color value="#ff576d"><label>'+tr('두께','Size')+' <input type=range min=0.2 step=0.2 max=32 value=6><output></output></label><button id=rub48 title="지우개 E">🧽</button><button id=undo48 title="실행 취소">↶</button><button id=redo48 title="다시 실행">↷</button><button id=exit48 title="닫기">✕</button></div><small></small><canvas></canvas><button id=fire48>'+tr('분사','Spray')+'</button>'
 bar.insertAdjacentHTML('beforeend','<button id=wallShare></button>')
 document.body.append(bar);document.body.classList.add('spraying');$('fire48').style.setProperty('--ink',canSkins[me.canSkin||0][1])
 const share=$('wallShare')
 share.onclick=()=>{if(oldWall()){freeCursor();publishOld()}}
 const pen=bar.querySelector('[type=color]'),size=bar.querySelector('[type=range]'),screen=bar.querySelector('canvas'),g=screen.getContext('2d'),tip=bar.querySelector('small')
 let manCount88=arena88?.men.size
 let targets82=continent.parts.get(place).root.children.filter(o=>o.isInstancedMesh&&!o.userData.moving78&&!o.userData.ink)
 const output82=bar.querySelector('output')
 const sample=new v3(),ray=new T.Raycaster(),undo=[],redo=[],savedPitch=pitch
 let pan74=false,finger=null,aim={x:0,y:0},pickPoint=null
 let bucket15=false,bucketHit15=null,delColor26=false
 window.sprayBucketToggle15=()=>{if(!spray48||active!==null)return bucket15;bucket15=!bucket15;if(bucket15){eraser=false;$('rub48')?.classList.remove('on')}const b=$('bucket48');if(b)b.classList.toggle('on',bucket15);toast(bucket15?tr('페인트 통 · 조준한 곳을 한 번에 채우기','Paint bucket · tap a surface to fill'):tr('페인트 통 OFF','Paint bucket off'));return bucket15}
 const colorKey=slot+'sprayPalette'
 let lens77=null
 function saveColor(){
 try{localStorage[colorKey+'last']=pen.value}catch{toast(tr('색상 저장 공간 부족','Color storage full'))}
 }
 function apply77(color){
 pen.value=color;saveColor()
 if(eraser)selectTool(false)
 pen.style.outline='2px solid '+pen.value
 }
 function stash77(){
 const next=[pen.value,...palette73.filter(c=>c!==pen.value)]
 try{localStorage[colorKey]=JSON.stringify(next)}
 catch{return toast(tr('팔레트 저장 실패','Palette storage full'))}
 palette73=next;repaint();tray.scrollTop=0
 toast(tr('저장한 색 · ','Saved · ')+pen.value.toUpperCase())
 }
 function open77(hold=false){
 hold=hold===true
 if(active!==null||lens77)return
 if(!hold)freeCursor()
 resetMove()
 const ui=document.createElement('section')
 ui.id='picker77'
 ui.innerHTML=`<canvas class=shot77></canvas><div class=zoom77><canvas width=195 height=195></canvas><strong></strong></div><i></i><footer><button title="Cancel">×</button><button>${tr('색 적용','Use color')}</button><button class=accent>＋ ${tr('적용 · 저장','Use & save')}</button></footer>`
 document.body.append(ui)
 const shot=ui.querySelector('canvas'),zoom=ui.querySelector('.zoom77'),label=ui.querySelector('strong'),mark=ui.querySelector('i')
 const ctx=shot.getContext('2d',{willReadFrequently:true}),mag=zoom.querySelector('canvas').getContext('2d')
 let x,y,ink,ready=false,pending=false
 if(hold){
 ui.classList.add('hold79')
 const drag=e=>{
 if(!ready)return
 if(document.pointerLockElement===stage){
 pick(x+e.movementX*shot.width/innerWidth,y+e.movementY*shot.height/innerHeight)
 }else point(e)
 }
 const up=e=>{if(e.code==='KeyF'){if(ready)accept(false);else pending=true}}
 const off=()=>close()
 window.addEventListener('mousemove',drag)
 window.addEventListener('keyup',up)
 window.addEventListener('blur',off)
 ui.cleanup=()=>{window.removeEventListener('mousemove',drag);window.removeEventListener('keyup',up);window.removeEventListener('blur',off)}
 }
 function close(){if(hold)ui.cleanup();ui.remove();lens77=null;shot.width=1}
 function pick(a,b){
 x=clamp(Math.floor(a),0,shot.width-1);y=clamp(Math.floor(b),0,shot.height-1)
 const rgba=ctx.getImageData(x,y,1,1).data
 ink='#'+Array.from(rgba.slice(0,3),n=>n.toString(16).padStart(2,'0')).join('')
 label.textContent=ink.toUpperCase();label.style.borderLeft='22px solid '+ink
 mark.style.left=(x+.5)*100/shot.width+'%';mark.style.top=(y+.5)*100/shot.height+'%'
 mag.imageSmoothingEnabled=false;mag.fillStyle='#22232a';mag.fillRect(0,0,195,195)
 mag.drawImage(shot,x-7,y-7,15,15,0,0,195,195)
 mag.lineWidth=1;mag.strokeStyle='#1116';mag.beginPath()
 for(let i=0;i<195;i+=13){mag.moveTo(i+.5,0);mag.lineTo(i+.5,195);mag.moveTo(0,i+.5);mag.lineTo(195,i+.5)}
 mag.stroke();mag.lineWidth=2;mag.strokeStyle='#111';mag.strokeRect(89,89,17,17);mag.strokeStyle='white';mag.strokeRect(91,91,13,13)
 }
 function point(e){
 if(!ready)return
 const r=shot.getBoundingClientRect()
 zoom.classList.toggle('right77',e.clientX<innerWidth/2)
 pick((e.clientX-r.left)*shot.width/r.width,(e.clientY-r.top)*shot.height/r.height)
 }
 shot.onpointerdown=e=>{shot.setPointerCapture(e.pointerId);point(e)}
 shot.onpointermove=e=>{if(shot.hasPointerCapture(e.pointerId))point(e)}
 zoom.querySelector('canvas').onpointerdown=e=>{
 if(!ready)return
 const r=e.target.getBoundingClientRect()
 pick(x+Math.floor((e.clientX-r.left)*15/r.width)-7,y+Math.floor((e.clientY-r.top)*15/r.height)-7)
 }
 function accept(save){if(!ready)return;close();apply77(ink);if(save)stash77();if(!hold&&typeof resume79==="function")resume79()}
 const buttons=ui.querySelectorAll('button')
 buttons[0].onclick=close;buttons[1].onclick=()=>accept(false);buttons[2].onclick=()=>accept(true)
 lens77={close,key(code){
 if(code==='Escape'||code==='KeyP')close()
 else if(code==='Enter')accept(false)
 else if(ready&&code.startsWith('Arrow'))pick(x+(code==='ArrowRight')-(code==='ArrowLeft'),y+(code==='ArrowDown')-(code==='ArrowUp'))
 },capture(src){
 if(ready)return
 try{shot.width=src.width;shot.height=src.height;ctx.drawImage(src,0,0);pick(shot.width/2,shot.height/2);ready=true;if(pending)accept(false)}
 catch{close();toast(tr('화면을 다시 찍어 줘','Try sampling again'))}
 }}
 }
 if(validDye(localStorage[colorKey+'last']))pen.value=localStorage[colorKey+'last']
 let colorResume=false
 function resume79(){
 colorResume=true
 if(eraser&&active===null)selectTool(false)
 if(matchMedia('(pointer:fine)').matches&&!locked){released=false;lock()}
 }
 pen.oninput=saveColor
 pen.onchange=()=>{saveColor();pen.blur();resume79()}
 let palette73=[]
 try{palette73=JSON.parse(localStorage[colorKey]||'[]').filter(validDye)}catch{}
 const tray=document.createElement('aside');tray.className='colors73';bar.append(tray)
 function repaint(){
 tray.replaceChildren()
 const btn=(text,click)=>{const b=document.createElement('button');b.textContent=text;b.onclick=click;tray.append(b);return b}
 const eye=btn('',open77);eye.title=tr('스포이드 · 픽셀 확대','Pixel eyedropper')
 eye.innerHTML='<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 16l10-10 4 4-10 10H4zM3 21l2-2M11 5l8 8M15 7l4-4a2 2 0 0 1 3 3l-4 4"/></svg><span>'+tr('스포이드','Pick')+'</span>'
 btn('＋ '+tr('저장','Save'),stash77)
 const del=btn('🗑',()=>{delColor26=!delColor26;del.classList.toggle('on',delColor26);repaint()});del.id='delColor26';del.title=tr('저장 색 삭제','Delete saved color');del.classList.toggle('on',delColor26)
 const look=btn('✥',()=>{if(active===null){pan74=!pan74;look.classList.toggle('on',pan74)}});look.id='oldPan79';look.title=tr('시점 이동','Move camera');look.classList.toggle('on',pan74)
 for(const c of palette73){const sb=btn('',()=>{if(delColor26){palette73=palette73.filter(x=>x!==c);try{localStorage[colorKey]=JSON.stringify(palette73)}catch{}delColor26=false;repaint();toast(tr('저장한 색 삭제 · ','Saved color removed · ')+c.toUpperCase());return}apply77(c);resume79()});sb.style.background=c;sb.classList.toggle('delPick',delColor26);sb.title=delColor26?tr('눌러서 삭제','Tap to delete'):c}
 if(!palette73.length){const emp=document.createElement('small');emp.className='palEmpty15';emp.textContent=tr('저장 색 없음','No saved colors');tray.append(emp)}
 }
 function sampleColor(){
 if(active===null)open77(true)
 }
 repaint()
 let changed82=0
 let grid79=null,working79
 function index79(){
 const bins=new Map()
 for(let i=0;i<paint48.length;i++){
 const d=paint48[i];if(d[0]!==place)continue
 const k=Math.floor(d[3]*2)+':'+Math.floor(d[5]*2)
 if(!bins.has(k))bins.set(k,[])
 bins.get(k).push(i)
 }
 return bins
 }
 function erase79(a,b,r,face,n){
 if(!grid79){working79=paint48.slice();grid79=index79()}
 for(let X=Math.floor((Math.min(a.x,b.x)-r-.18)*2);X<=Math.floor((Math.max(a.x,b.x)+r+.18)*2);X++)
 for(let Z=Math.floor((Math.min(a.z,b.z)-r-.18)*2);Z<=Math.floor((Math.max(a.z,b.z)+r+.18)*2);Z++)
 for(const i of grid79.get(X+':'+Z)||[]){
 const d=working79[i]
 if(!d||d[9]&&d[9]!==face||n.x*d[6]+n.y*d[7]+n.z*d[8]<.995)continue
 const next=cut79(d,a,b,r)
 if(next===d)continue
 removeStamp82(d)
 changed82=Math.min(changed82,i)
 working79[i]=next;dirty=true
 if(next)showDot(next)
 }
 }
 let active=null,eraser=false,last=null,before,dx,dy,dirty=false
 pitch=currentStep()==='spray'?.75:.12
 function persist(start){
 try{queueWall(place,start)}catch{toast(tr('공유 대기 중','Sharing pending'))}
 try{storeLater83(start)}catch{toast(tr('기기 저장 실패 · 공유 상태 확인','Device save failed · check sharing'))}
 }
 function guestBounds15(c,rad){
  const out=[]
  for(const layer of guestArt.values()){
   if(!layer.meshes)continue
   for(const mesh of layer.meshes.values()){
    if(!mesh.isInstancedMesh||!mesh.count)continue
    const a=mesh.instanceMatrix.array
    for(let k=0;k<mesh.count;k++){
     const i=k*16,x=a[i+12],y=a[i+13],z=a[i+14]
     if(Math.abs(x-c.x)>rad+3||Math.abs(z-c.z)>rad+3)continue
     const r=Math.hypot(a[i],a[i+1],a[i+2]);if(r<1e-4)continue
     if(Math.hypot(x-c.x,y-c.y,z-c.z)<rad+r+1.5)out.push([x,y,z,r])
    }
   }
  }
  return out
 }
 function fillBucket15(){
  if(!bucket15)return
  const info=bucketHit15
  if(!info||!info.p)return toast(tr('6m 안의 표면을 조준해','Aim at a surface within 6m'))
  const R=clamp(.45+(+size.value)/200*16,.5,2.4),step=Math.max(R/9,.08),dotR=step*.66
  const {p,n,root}=info,color=pen.value
  const up=Math.abs(n.y)>.9?new v3(1,0,0):new v3(0,1,0)
  const t1=new v3().crossVectors(n,up).normalize(),t2=new v3().crossVectors(n,t1).normalize()
  const guests=guestBounds15(p,R)
  const before=paint48.length,add=[],lim=Math.ceil(R/step),rd=v=>Math.round(v*10000)/10000
  for(let gi=-lim;gi<=lim;gi++)for(let gj=-lim;gj<=lim;gj++){
   const u=gi*step,v=gj*step;if(u*u+v*v>R*R)continue
   const x=p.x+t1.x*u+t2.x*v,y=p.y+t1.y*u+t2.y*v,z=p.z+t1.z*u+t2.z*v
   let blocked=false
   for(const [gx,gy,gz,gr] of guests)if(Math.hypot(x-gx,y-gy,z-gz)<gr+dotR*.6){blocked=true;break}
   if(blocked)continue
   add.push([place,color,dotR,rd(x),rd(y),rd(z),rd(n.x),rd(n.y),rd(n.z),null])
  }
  if(!add.length)return toast(tr('채울 빈 공간이 없어 · 타인 그림 경계','No empty space to fill · guest art boundary'))
  for(const st of add){paint48.push(st);showDot(st)}
  undo.push({start:before,add:paint48.slice(before)});if(undo.length>20)undo.shift();redo.length=0
  persist(before)
  if(typeof currentStep==='function'&&currentStep()==='spray')goal('spray')
  tip.textContent='🪣 '+add.length+' '+tr('채움','filled')+(guests.length?' · '+tr('타인 그림 경계 보호','guest art protected'):'')
  dirty=false
  if(ac&&ac.state==='running'){try{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.type='triangle';o.frequency.setValueAtTime(220,t);o.frequency.exponentialRampToValueAtTime(520,t+.16);g.gain.value=0;g.gain.linearRampToValueAtTime(.07*(prefs.env??.68),t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.28);o.connect(g).connect(monitor74(ac));o.start(t);o.stop(t+.3)}catch{}}
 }
 function step(from,to){
 if(!from.length||active!==null)return
 const op=from.pop()
 if(op.add){
 if(from===undo){
 for(const d of op.add)removeStamp82(d)
 paint48.length=op.start
 }else{
 for(const d of op.add){paint48.push(d);showDot(d)}
 }
 }else{
 const old=paint48;paint48=op.swap;op.swap=old
 const prior=new Set(old.slice(op.start)),next=new Set(paint48.slice(op.start))
 for(const d of prior)if(!next.has(d))removeStamp82(d)
 for(const d of next)if(!prior.has(d))showDot(d)
 }
 to.push(op);persist(op.start)
 }
 function stop(){
 if(active===null)return
 active=null;last=null
 if(grid79){grid79=null;paint48=working79.filter(Boolean);working79=null}
 if(dirty){
 const start=eraser?changed82:before
 undo.push(eraser?{start,swap:before}:{start,add:paint48.slice(start)})
 if(undo.length>20)undo.shift()
 redo.length=0;persist(start)
 if(!eraser&&currentStep()==='spray'){goal('spray');tip.textContent='✓ SPRAY UNLOCKED';setTimeout(()=>{if(spray48?.quit===quit)quit()},650)}
 }
 }
 function quit(){shake83(false);lens77?.close();stop();flushWalls();controls.abort();freeCursor();bar.remove();document.body.classList.remove('spraying');pitch=savedPitch;spray48=null;bucket15=false;bucketHit15=null}
 $('exit48').onclick=quit
 $('undo48').onclick=()=>step(undo,redo);$('redo48').onclick=()=>step(redo,undo)
 let style=0
 function selectTool(erase,resume=false){
 // A stroke owns its tool until the original pointer is released.
 if(active!==null)return
 if(!erase)style=eraser||!resume?0:(style+1)%brushRatio.length
 if(resume&&released){released=false;lock()}
 eraser=erase
 $('rub48').classList.toggle('on',erase)
 $('rub48').setAttribute('aria-pressed',String(erase))
 $('rub48').title=tr('지우개 E · 브러시 B','E Eraser · B Brush')
 $('fire48').textContent=erase?tr('지우기','Erase'):brushLabel()
 }
 function brushLabel(){return [tr('브러시','Brush'),tr('스프레이','Spray'),tr('마커','Marker'),tr('더블 라인','Twin'),tr('미세 분사','Fine mist'),tr('진한 분사','Bold spray')][style]}
 selectTool(false)
 tip.style.pointerEvents='auto'
 tip.onclick=()=>{if(!locked)selectTool(false,true)}
 const rubber=$('rub48')
 let armed=false
 rubber.onpointerdown=e=>{armed=active===null&&e.button===0&&e.isPrimary!==false}
 rubber.onpointercancel=()=>{armed=false}
 rubber.onclick=e=>{
 const deliberate=armed||e.detail===0&&document.activeElement===rubber
 armed=false;rubber.blur()
 if(deliberate&&active===null)selectTool(!eraser)
 }
 const fire=$('fire48')
 fire.onpointerdown=e=>{
 if(active!==null)return
 if(bucket15){fire.setPointerCapture(e.pointerId);update();fillBucket15();return}
 armed=false;fire.setPointerCapture(e.pointerId);active=e.pointerId;strokeTime=Math.max(Date.now(),strokeTime+1);changed82=paint48.length;before=eraser?paint48:changed82;dirty=false;dx=e.clientX;dy=e.clientY
 update()
 }
 fire.onpointermove=e=>{
 if(active!==e.pointerId)return
 yaw-=(e.clientX-dx)*.0045;pitch=clamp(pitch+(e.clientY-dy)*.0045,-1.25,1.38);dx=e.clientX;dy=e.clientY
 }
 fire.onpointerup=fire.onlostpointercapture=fire.onpointercancel=e=>{if(active===e.pointerId)stop()}

 function update(){
 if(!(area84()||place===14||onLand(place))||playing||$('modal').open||!continent)return quit()
 const sharing=wallStatus()
 if(share.textContent!==sharing)share.textContent=sharing
 share.disabled=!oldWall()
 const w=innerWidth,h=innerHeight,r=+size.value/200
 if(screen.width!==w||screen.height!==h){screen.width=w;screen.height=h}
 g.clearRect(0,0,w,h);if(output82.value!==size.value+' cm')output82.value=size.value+' cm'
 ray.setFromCamera(aim,cam);ray.far=6
 const root=continent.parts.get(place).root
 if(manCount88!==arena88?.men.size){
  manCount88=arena88?.men.size
  targets82=root.children.filter(o=>o.isInstancedMesh&&!o.userData.moving78&&!o.userData.ink)
 }
 const hit=ray.intersectObjects(targets82,false)[0]
 bucketHit15=null
 pickPoint=hit?.point;const hint82=(hit?hit.distance.toFixed(1)+' m':tr('6m 안으로 접근','Move within 6m'))+' · '+(locked?(eraser?tr('E 지우개 · B 브러시로 전환','E Eraser · B for brush'):brushLabel()+' · B ↻ · E '+tr('지우개','Eraser'))+' · Esc':released?tr('화면 클릭으로 조준 재개','Click to resume aim'):(eraser?tr('지우개','Eraser'):brushLabel()))
 if(tip.textContent!==hint82)tip.textContent=hint82
 g.beginPath()
 if(!hit){
 // A missed frame is not a pointer release. Validate the next hit before joining.
 if(eraser)last=null
 g.arc((aim.x+1)*w/2,(1-aim.y)*h/2,Math.max(2,r*h*cam.projectionMatrix.elements[5]/12),0,Math.PI*2)
 }else{
 const matrix=new T.Matrix4();hit.object.getMatrixAt(hit.instanceId,matrix);matrix.premultiply(hit.object.matrixWorld)
 const n=hit.face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(matrix))
 bucketHit15={p:root.worldToLocal(hit.point.clone()),n:n.clone(),root}
 const q=new T.Quaternion().setFromUnitVectors(dotAxis,n)
 for(let j=0;j<=32;j++){
 const flatTip=style===2&&!eraser,rad85=style===4&&!eraser?Math.max(.001,r*.42):r
 const p=new v3(rad85*Math.cos(j*Math.PI/16),rad85*Math.sin(j*Math.PI/16)*(flatTip?.31:1),0)
 if(flatTip)p.applyAxisAngle(dotAxis,.58)
 p.applyQuaternion(q).add(hit.point).project(cam)
 g.lineTo((1+p.x)*w/2,(1-p.y)*h/2)
 }
 if(active!==null){
 const p=root.worldToLocal(hit.point.clone()),dist=last?p.distanceTo(last.p):0
 const face=paintFace(hit,matrix,root)
 if(!last||dist>r*.18||eraser&&last.face!==face){
 if(eraser){
 const start=last?.face===face&&last.n.dot(n)>.995&&Math.abs(sample.subVectors(p,last.p).dot(n))<.01?last.p:p
 erase79(start,p,r,face,n)
 }else{
 const next={city:place,p,n,face,obj:hit.object,instance:hit.instanceId,r,
 inverse:face?matrix.clone().invert().multiply(root.matrixWorld):null}
 const split=strokeJoin(last,next)
 const spacing=(split<0?r:Math.min(last.r,r))*brushRatio[style]
 const steps=split<0?1:Math.max(1,Math.ceil(dist/spacing))
 const color=pen.value,round=v=>Math.round(v*10000)/10000,nx=round(n.x),ny=round(n.y),nz=round(n.z)
 for(let j=1;j<=steps;j++){
 const t=j/steps,pt=j===steps?p:sample.lerpVectors(last.p,p,t)
 const radius=j===steps?r:last.r+(r-last.r)*t
 const d=[place,color,radius,round(pt.x),round(pt.y),round(pt.z),nx,ny,nz,j<steps&&t<=split?last.face:face]
 for(const stamp of tips85(d,style,q)){
 tagMark(stamp);paint48.push(stamp);showDot(stamp);dirty=true
 }
 }
 last=next
 }
 if(eraser)last={p,face,n}
 }
 }
 }
 g.strokeStyle='#111a';g.lineWidth=3;g.stroke();g.strokeStyle=hit?(eraser?'#ff9870':'#5fffd2'):'#aaa';g.lineWidth=1.5;g.stroke()
 }
 const orbit=document.createElement('button')
 orbit.id='pan79';orbit.innerHTML='✥<span>'+tr('시점','Look')+'</span>';bar.append(orbit)
 let hand=null
 orbit.onpointerdown=e=>{
 if(hand||lens77)return
 if(active!==null){stop();finger=null}
 e.preventDefault();orbit.setPointerCapture(e.pointerId)
 hand=[e.pointerId,e.clientX,e.clientY];orbit.classList.add('on')
 }
 orbit.onpointermove=e=>{
 if(hand?.[0]!==e.pointerId)return
 yaw-=(e.clientX-hand[1])*.007*prefs.sens
 pitch=clamp(pitch+(e.clientY-hand[2])*.005*prefs.sens,-1.25,1.38)
 heading=yaw+Math.PI;hand=[e.pointerId,e.clientX,e.clientY]
 }
 orbit.onpointerup=orbit.onpointercancel=orbit.onlostpointercapture=e=>{if(hand?.[0]===e.pointerId){hand=null;orbit.classList.remove('on')}}
 const controls=new AbortController(),options={signal:controls.signal}
 window.addEventListener("blur",stop,options)
 let wheelDelta=0
 function thickness(e){if(lens77)return;
 if(!e.deltaY||e.ctrlKey||e.metaKey||$('modal').open)return
 e.preventDefault()
 e.stopPropagation()
 const delta=e.deltaMode?Math.sign(e.deltaY)*40:clamp(e.deltaY,-40,40)
 if(delta*wheelDelta<0)wheelDelta=0
 wheelDelta+=delta
 if(Math.abs(wheelDelta)<40)return
 size.value=clamp(Math.round((+size.value-Math.sign(wheelDelta)*(+size.value<1||+size.value===1&&wheelDelta>0?.2:1))*5)/5,.2,32)
 wheelDelta=0
 }
 window.addEventListener('wheel',thickness,{capture:true,passive:false,signal:controls.signal})
 let released=false,locked=document.pointerLockElement===stage
 function mouseLook(e){
 if(lens77)return
 if(!live||editing||$('modal').open||!$('quickform').hidden)return
 yaw-=e.movementX*.0026*(prefs.mouse79??1)
 pitch=clamp(pitch+e.movementY*.002*(prefs.mouse79??1),-1.25,1.38)
 heading=yaw+Math.PI
 }
 function sprayMouse(){
 if(lens77)return
 if(active!==null||editing||$('modal').open||!$('quickform').hidden)return
 if(bucket15){update();fillBucket15();return}
 armed=false;active='mouse';strokeTime=Math.max(Date.now(),strokeTime+1);changed82=paint48.length;before=eraser?paint48:changed82;dirty=false;update()
 }
 function lock(){
 if(!stage.requestPointerLock||document.pointerLockElement===stage)return
 try{stage.requestPointerLock()?.catch(()=>{released=false})}catch{released=false}
 }
 function endMouse(){if(active==='mouse')stop()}
 document.addEventListener('pointerlockchange',()=>{
 if(document.pointerLockElement===stage){locked=true;released=false}
 else if(locked){locked=false;released=true;endMouse()}
 },options)
 window.addEventListener('mouseup',e=>{if(e.button===0)endMouse()},options)
 stage.addEventListener('pointerdown',e=>{
 if(e.pointerType==='touch'||e.pointerType==='pen'){
 if(hand){e.preventDefault();e.stopImmediatePropagation();return}
 if(pan74||active!==null||e.target.closest?.('#sprayBar'))return
 e.stopImmediatePropagation();e.preventDefault()
 aim={x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight}
 if(document.body.classList.contains('sketch26'))return
 if(bucket15){update();fillBucket15();return}
 finger=e.pointerId;stage.setPointerCapture(finger)
 active=finger;strokeTime=Math.max(Date.now(),strokeTime+1);changed82=paint48.length;before=eraser?paint48:changed82;dirty=false;update();return
 }
 if(lens77||inspection||e.pointerType!=='mouse'||e.button!==0)return
 if(released){released=false;lock();if(!colorResume)return; colorResume=false}
 if(e.pointerId!=null&&!locked)try{stage.setPointerCapture(e.pointerId)}catch{}
 sprayMouse()
 },{...options,capture:true})
 stage.addEventListener('pointermove',e=>{
 if(finger!==e.pointerId||finger==null)return
 e.stopImmediatePropagation();aim={x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight}
 },{...options,capture:true})
 for(const type of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(type,e=>{
 if(finger==null||finger!==e.pointerId)return
 if(type==='pointerup'){aim={x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight};update()}
 stop();finger=null;aim={x:0,y:0}
 },{...options,capture:true})
 // Pointer lock acquisition may release capture while the left button is still down.
 window.addEventListener('mousemove',e=>{if(active==='mouse'&&e.buttons===0&&document.pointerLockElement!==stage)endMouse()},options)
 // Canvas movement bubbles to the stage while pointer lock is pending or unavailable.
 stage.addEventListener('mousemove',e=>{
 if(inspection||lens77||document.pointerLockElement===stage||released)return
 mouseLook(e)
 },options)
 spray48={get lens(){return lens77},sampleColor,finishStroke:stop,get drawing(){return active!==null},get firing(){return active!==null&&!eraser},get ink(){return pen.value},update,quit,mouseLook,endMouse,selectTool,get cm(){return +size.value},history(forward){
 stop()
 if(forward)step(redo,undo);else step(undo,redo)
 }}
 if(trigger?.code==='KeyP'||trigger?.pointerType==='mouse'||(trigger&&!trigger.pointerType&&matchMedia('(pointer:fine)').matches))lock()
}

function sprayUnlocked(){return me.story?.at>6||me.story?.paid?.includes(6)||currentStep()==='spray'}
function lessonSpray(){
 closeBox();path=null
 yaw=Math.PI;pitch=0
 toast(tr('오른쪽 스프레이를 열고 가까운 벽에 분사해 봐','Open Spray and paint a nearby wall'))
}
const canSkins=[
 ['Primer','#d7d6c6','#332e38',0],['Lime Rush','#cbff24','#291852',320],['Bubblegum','#ff74af','#633ccd',550],
 ['Chrome 02','#d5e6fa','#4286af',850],['Tiger Ink','#ff861c','#19181e',1200],['Afterglow','#6535d9','#20fdee',1700],
 ['SOSA Red','#f63546','#fffbd3',2400],['Black Opal','#18152d','#a3ffec',3600],['24K Drip','#ffbc37','#3c1710',5500],['Ice Halo','#93eaff','#fafcff',8200],
 ['Matcha','#98de93','#254340',480],['Tangerine','#ff6729','#ffe886',690],['Violet VHS','#251947','#b988ff',950],
 ['Pool Tile','#0b879c','#aeffff',1600],['Cherry Cola','#660d2d','#ff7b77',2250],['Acid Test','#201e2e','#ccff44',3300],
 ['Pink Noise','#ee569f','#ffcddd',5850],['Liquid Mercury','#63718f','#e1fdff',9900],['Supernova','#271753','#ffb731',15200]
]
function paintCan(parent,i){
 const [,c,d]=canSkins[i],o=group(parent)
 cyl(o,0,0,0,.098,.37,.098,c)
 for(const t of [-1,1])cyl(o,0,t*.182,0,.103,.014,.103,'#a7a5b1')
 ball(o,0,.193,0,.094,.045,.094,d);cyl(o,0,.24,0,.039,.064,.039,'#e6e2d9')
 box(o,0,.245,.039,.02,.016,.008,dark)
 if(i>=10){
 for(let j=0;j<10;j++){
 const a=j*Math.PI/5,neon=i>=15?'!'+d:d
 if(i%3===1)box(o,.098*Math.sin(a),0,.098*Math.cos(a),.031,.18+.1*Math.cos(a*3),.013,neon).rotation.y=a
 else if(i%3===2)for(let y of [-.09,0,.09])mesh(o,gemGeo,.1*Math.sin(a),y+.019*(j%2),.1*Math.cos(a),.029,.038,.029,neon)
 else box(o,.1*Math.sin(a),.066*Math.sin(a*2),.1*Math.cos(a),.068,.075,.011,neon).rotation.y=a
 }
 for(let s of [-1,1])cyl(o,0,.156*s,0,.103,.018,.103,d)
 return o
 }
 for(let k=0;k<3+i%4;k++){
 const y=.128-k*.039
 cyl(o,0,y,0,.1,.013,.1,i>=7?'!'+d:d).rotation.z=i%2?.19:-.12
 }
 if(i>=7)for(let k=0;k<8;k++)mesh(o,gemGeo,.101*Math.sin(k*.785),-.111,.101*Math.cos(k*.785),.019,.031,.019,'!'+d)
 return o
}
function canModel(p){
 const a=body(p,false,false),{arm,elbow}=a.arms[1]
 arm.rotation.set(-.42,0,.41);elbow.rotation.x=-1.54
 const can=paintCan(elbow,p.canSkin||0)
 can.position.set(0,-.415,.005);can.quaternion.copy(arm.quaternion).multiply(elbow.quaternion).invert()
 return a.o
}
function canShop(i=me.canSkin||0){
 const owned=n=>!n||me.canShelf?.includes(n),[name,c,d,cost]=canSkins[i],worn=(me.canSkin||0)===i
 popup('MALI / SPRAY SUPPLY',`<div id=inkStore><div class=inkRoom><b>CNX　/　06</b><i>FRESH<br>COATS.</i><div id=inkRack></div><canvas id=canView></canvas><strong>● ${me.coins}</strong></div>
 <div><div class=row><b class=space>${name}</b><button onclick="gallery()">Gallery</button></div>
 <div class=inkList>${canSkins.map(([n,c,d,v],j)=>'<button style="--c:'+c+';--d:'+d+'" class="'+(i===j?'pick48':'')+'" onclick="canShop('+j+')"><i></i>'+n+'<small>'+(owned(j)?'✓':'● '+v)+'</small></button>').join('')}</div>
 <button id=buy48 class=accent ${worn||(!owned(i)&&me.coins<cost)?'disabled':''}>${worn?tr('장착 중','Equipped'):owned(i)?tr('장착','Equip'):tr('구매 후 장착','Buy & equip')+' · ● '+cost}</button></div></div>`,'inkShop')
 $('inkRack').innerHTML=Array.from({length:45},(_,j)=>'<i style="--c:'+canSkins[(j*7)%canSkins.length][1]+';--d:'+canSkins[(j*7)%canSkins.length][2]+'"></i>').join('')
 const cv=$('canView');let angle=-.24
 const draw=()=>portrait(cv,{...me,canSkin:i,angle},'canView')
 draw();cv.onpointerdown=e=>cv.setPointerCapture(e.pointerId)
 cv.onpointermove=e=>{if(cv.hasPointerCapture(e.pointerId)){angle+=e.movementX*.018;draw()}}
 $('buy48').onclick=async()=>{
 if(!owned(i)){
 if(me.coins<cost||!await ask97(name+' · ● '+cost+tr('에 구매할까?',' · Buy?')))return
 me.coins-=cost;(me.canShelf??=[]).push(i)
 }
 me.canSkin=i;keep();ding();canShop(i)
 }
}
