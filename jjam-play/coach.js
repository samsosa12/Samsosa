let streetOn=localStorage.streetAudio!=='off'
function toggleBuskers(){
 if(questActive()&&place!==11)return toast($('streetSwitch').title)
 if(place===11){wake();clubMuted=!clubMuted;streetStatus();clubAudio();return}
 streetOn=!streetOn;localStorage.streetAudio=streetOn?'on':'off';streetStatus()
}
function streetStatus(){
 const b=$('streetSwitch'),muted=!streetOn||questActive()
 b.classList.toggle('silent76',place===11?clubMuted:muted)
 b.setAttribute('aria-pressed',String(place===11?!clubMuted:!muted))
 if(place===11){b.disabled=false;b.textContent=clubMuted?'♫ DJ OFF':'♫ DJ ON';return}
 b.textContent=questActive()?tr('퀘스트 종료 후 NPC 재개','NPC resumes after quest'):'♫ NPC '+(streetOn?'ON':'OFF')
 b.disabled=false;b.title=tr('진행 중인 퀘스트를 완료하거나 포기하면 NPC 공연과 대화가 돌아와요.','Complete or abandon the active quest to resume music and interactions.')
 if(muted&&activeBus)quietBand()
}
function boardName(){return me.case===12?tr('기타 보드','Guitar board'):tr('피아노 보드','Piano board')}
function saveLesson(s){
 s.before={oct,metro,linked,mode,jamming,loopOn,takeMode}
 if([1,2,7].includes(s.at)){mode=0;oct=-1;metro=false}
 if(s.at===4){finish();loopOn=true;takeMode=false}
 streetStatus()
}
function endLesson(s){
 const old=s.before
 if(old){
 if([1,2,7].includes(s.at)){oct=old.oct;mode=old.mode;metro=old.metro;linked=old.linked;idleAt=0;for(let n of metroClicks)try{n.stop()}catch{};metroClicks.clear()}
 if(s.at===4){loopOn=old.loopOn;takeMode=old.takeMode}
 delete s.before;render();sync()
 }
}
function startLesson(){
 const k=currentStep(),a=spots.find(questGiver)
 if(!k)return
 closeBox()
 if(!a||distance(a)>3.5)return guideStory()
 near=a
 if(k==='spray')return lessonSpray()
 if(k==='gift'||k==='board'||k==='drums')return storyTalk(a)
 if(k==='open')return tapes()
 if(k==='c'||k==='jam'||k==='pet'){
 if(k==='pet'&&me.pet)return greetPet()
 if(k==='jam'||k==='pet')return duet(k==='pet'&&!me.pet)
 if(!playing)instrument();return
 }
 if(a.action)a.action()
}
function teacherAction(k){
 if(k==='chords')return smartBeat(false)
 if(k==='vocal')return practiceVoice()
 if(['decks','mix','match','set','filter'].includes(k)&&!$('djDecks'))return guideStory();if(k==='decks')return loadDemos()
 if(k==='mix'){$('xfader').value=73;$('xfader').oninput();return}
 if(k==='filter'){const f=$('djDecks').querySelector('[data-filter]');if(f){f.value=65;f.oninput()}return}
 if(k==='save'&&!$('title')){finish();tapes();return}
 if(k==='snap'){if(!layers[sel]?.a.length)return smartBeat(false);scope=2;grid=.25;modify('snap',1);scope=0;return}
 if(k==='tune'||k==='manual'){
 if(!$('pitchMap')){if(layers[sel]?.i>=builtins)vocalEditor();else practiceVoice();return}
 const b=$(k==='tune'?'correctPitch':'raisePitch')
 b?.click();$('tuneApply')?.click();return
 }
 const buttons={gift:'[onclick="claimPiano()"]',audition:'#aud',chords:'[data-q=chords]',open:'[data-q=open]',vocal:'[data-q=vocal]',save:'[onclick="saveSong()"]',set:'#recDJ',match:'#matchDj',sync:'[onclick="joinBeat(tempo)"]',custom:'#makeDesign',spray:'#keepArt',art:'#keepArt'}
 const b=$('modal').querySelector(buttons[k]||'[data-next-task]')
 if(b&&!b.closest('[hidden]'))return b.click()
 if(k==='open')return tapes()
 if(['studio','vocal','audition','chords'].includes(k))return tracks()
 if(k==="sync")return joinBeat(tempo)
 if(k==='note'&&place===9)return paintMural()
 if(k==='petwear')return pawPanel(true)
 guideStory()
}
function coachTick(){
 const m=$('modal'),k=currentStep()
 let coach=$('lessonStep')
 if(!m.open||!k||m.querySelector('.acceptQuest,.nowTask')||editing){coach?.remove();return}
 if(!coach){coach=document.createElement('div');coach.id='lessonStep';m.prepend(coach)}
 const n=me.story.at,step=me.story.step||0
 const text=taskText(k)
 let label=text,action=()=>teacherAction(k)
 if(k==='save'&&!$('title'))label=tr('저장 화면 열기','Open save screen')
 if(k==='save'&&$('title'))label=tr('제목 확인 후 여기를 눌러 저장','Confirm title and tap to save')
 if(['tune','manual'].includes(k)&&!$('pitchMap'))label=tr('파형 음정편집 열기','Open waveform & pitch')
 if(k==='open'&&$('list')&&!m.querySelector('[data-q=open]')){label=tr('저장곡이 없으면 연습 비트 열기','Open practice beat');action=()=>{if(!layers.some(l=>l.a.length))smartBeat(false);goal('open');tracks()}}
 if(['spray','art'].includes(k)&&$('artpad'))label=tr('그림을 그린 뒤 여기를 눌러 저장','Draw first, then tap here to save')
 if(k==='note'&&$('stone')){label=tr('벽에 터치해서 그리기','Draw on the wall');action=()=>{}}
 if(k==='set'&&djRoom?.rec?.state==='recording')label=tr('녹음 정지 · 저장','Stop & save')
 if(['walk','stroll','jump','mount','flip','c','e','g','oct','pick','met','pet'].includes(k)){
 action=()=>{closeBox();if(['c','e','g','oct','pick','met'].includes(k)&&!playing)instrument()}
 if(k==='pet'&&m.querySelector('.petPick,#petname')){coach.remove();return}
 }
 if(k==='petwear'&&m.querySelector('.paws')){label=tr('연습용 리본 착용 · 무료','Equip a free practice bow');action=()=>{if(me.pet&&place===2&&Math.hypot(px-30,pz-11.3)<=3.4){let w=pawSet(me.pet.wear);w[0]=1;me.pet.wear=w;me.pet.items??=[];if(!me.pet.items.includes('0-1'))me.pet.items.push('0-1');refreshPet();goal('petwear');closeBox()}}}
 const caption=chapters[n][2]+' · '+(step+1)+'/'+chapters[n][3].split(' ').length
 if(coach.dataset.text!==caption+label){
 coach.dataset.text=caption+label;coach.innerHTML='<small>'+caption+'</small><button>➜ '+esc(label)+'</button>'
 }
 coach.querySelector('button').onclick=action
}
setInterval(()=>{if(typeof questActive==="function"&&live){coachTick();streetStatus()}},250)
async function loadDemos(){
 for(let select of document.querySelectorAll('#djDecks select')){select.value='demo';await select.onchange()}
}
function greetPet(){
 popup('강물이','<button class="acceptQuest accent" onclick="if(atGangmul()){goal(\'pet\');gesture=\'wave\';closeBox()}">'+tr('반려동물과 인사','Greet with pet')+'</button>')
}
function lessonBeat(){
 wake();finish()
 const seed=Array.from(me.name).reduce((h,c)=>(Math.imul(h,31)+c.codePointAt(0))>>>0,13)
 function launch(){
 snapshot();layers=[];sel=0;barStart=0;barEnd=8;rhythm=seed%3;tempo=78+seed%19;songKey=seed%12;minorKey=true;idx=0
 goal('drums');addTrack(true)
 }
 if(!layers.some(l=>l.a.length))return launch()
 const v=copy(state());v.title='Auto · '+new Date().toLocaleString();v.files={}
 for(let id of new Set([idx,...layers.flatMap(l=>[l.i,l.original,...allClips(l).map(e=>e[0])])]))if(id>=builtins&&buf[id]){const b=buf[id];v.files[id]=[names[id],b.sampleRate,Array.from({length:b.numberOfChannels},(_,i)=>b.getChannelData(i))]}
 db(store=>{const req=store.put(v,Date.now());req.transaction.oncomplete=()=>{if(currentStep()==='drums')launch()};req.onerror=()=>toast('Backup failed')})
}
