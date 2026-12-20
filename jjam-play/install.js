let installPrompt,backupLinked=false
const installed=()=>navigator.standalone||matchMedia('(display-mode: standalone)').matches
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;if($('installNow'))$('installNow').hidden=false})
addEventListener('appinstalled',()=>{installPrompt=null;if($('installNow'))$('installNow').textContent=tr('설치 완료','Installed')})
function installButton(){return installed()?(live?'<button onclick="installHelp()">JJ:AM · '+tr('앱 아이콘','App icon')+'</button>':''):'<button class=installLink onclick="installHelp()">＋ '+tr('앱 설치','Install app')+'</button>'}
addEventListener('popstate',()=>{if(!live&&document.querySelector('.installCard'))webPlay()})
function installHelp(){
 if(!live&&!history.state?.setup)history.pushState({setup:true},'',location.href)
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1
 let a=tr('<b>iPhone · Safari</b><p>공유 → 홈 화면에 추가 → 웹 앱으로 열기 → 추가</p>','<b>iPhone · Safari</b><p>Share → Add to Home Screen → Open as Web App → Add</p>')
 let b=tr('<b>Android · Chrome</b><p>⋮ → 홈 화면에 추가 → 설치</p>','<b>Android · Chrome</b><p>⋮ → Add to Home screen → Install</p>')
 popup('JJ:AM WORLD',`<div class=installCard><img width=72 height=72 src="./icon192.png?v=82" style="border-radius:18px;display:block;margin-bottom:10px" alt="JJ:AM WORLD">${installed()?'<p>'+tr('아이폰 홈 화면에 예전 아이콘이 남아 있으면 먼저 아이디 저장을 설정하고 필요한 테이프를 WAV로 내보내 줘. Safari에서 이 주소를 홈 화면에 다시 추가해. 기존 앱의 로컬 작업은 자동 이전되지 않아.','Old iPhone icon? Link your ID and export your tapes as WAV first. Add this site again from Safari. Local projects do not automatically transfer.')+'</p>':''}<button onclick="en=!en;localStorage.language=en?'en':'ko';installHelp()">한국어 / English</button> ${ios?'<h3>'+tr('Safari에서 공유 버튼을 눌러 줘','Use the Safari share button')+'</h3>'+a+'<p>'+tr('공유가 안 보이면 주소창 옆 … → 공유. 홈 화면에 추가가 없으면 목록 아래 동작 편집을 확인해 줘.','Tap … → Share. If needed, check Edit Actions.')+'</p>':''}<img src="./icon180.png?v=82" width=72 height=72><p>${tr('설치 파일 없이 홈 화면 아이콘으로 실행해. 인터넷 연결이 필요해.','Launch from your home screen. Internet required.')}</p>
 <button id=installNow class=accent ${installPrompt?'':'hidden'} onclick="installApp()">${tr('지금 설치','Install now')}</button>
 <p>${tr('카톡이나 SNS에서 열었어? 링크를 복사해 Safari나 Chrome에 붙여 넣어 줘. 이미 설치했다면 홈 화면의 JJ:AM을 눌러 줘.','In a chat or social app? Copy this link to Safari or Chrome. Already installed? Tap JJ:AM on your home screen.')}</p>
 <button onclick="copyText(location.origin+location.pathname)">${tr('게임 링크 복사','Copy game link')}</button>
 <button onclick="copyText(location.origin+location.pathname+'?install=1')">${tr('설치 링크 복사','Copy install link')}</button>
 ${ios?'':b+a}
 <p>${tr('기존 캐릭터가 있다면 설치 전 내 정보에서 아이디 저장을 설정해 줘. 녹음한 테이프는 현재 브라우저에만 남아. 중요한 곡은 저장에서 WAV로 내보내 줘.','Before switching, link your ID in Profile. Tapes stay in this browser. Export important songs as WAV first.')}</p>
 ${live?(backupLinked?'<p>✓ '+esc(me.name)+' · '+tr('아이디 저장됨','ID linked')+'</p>':backupButton()):listSlots().length?'<button onclick="language(en)">'+tr('기존 캐릭터 열기','Open character')+'</button>':''}<button onclick="live?settings():webPlay()">← ${live?tr('돌아가기','Back'):tr('설치 없이 플레이','Play in browser')}</button></div>`)
}
async function installApp(){
 const p=installPrompt;if(!p)return
 installPrompt=null;$('installNow').hidden=true
 try{await p.prompt();await p.userChoice}catch{}
}
function backupButton(){return '<button class=accent onclick="backupForm(true)">'+(backupLinked?tr('아이디 저장 ✓ · 비밀번호 변경','ID linked · Change password'):tr('아이디 저장 설정','Link my ID'))+'</button>'}
function backupForm(save){
 popup(save?tr('아이디 저장 설정','Link ID'):tr('아이디로 불러오기','Restore by ID'),`
 <form id=backupFormUI><p>${tr('아이디는 캐릭터 이름이야. 외형, 보유 아이템, 코인, 반려동물과 마지막 위치를 이어서 사용할 수 있어. 음악 테이프는 포함되지 않아.','Your character name is your ID. Restore appearance, items, coins, companion and position. Tapes stay local.')}</p>
 <input id=playerID required autocomplete=username maxlength=16 placeholder="${tr('캐릭터 이름','Character name')}" ${save?'readonly value="'+esc(me.name)+'"':''}>
 <input id=backupSecret required type=password maxlength=128 autocomplete="${save?'new':'current'}-password" placeholder="${tr('복구 비밀번호 · 10자 이상','Recovery password · 10+ characters')}" minlength=10>
 ${save?'<input id=repeatSecret type=password required autocomplete=new-password placeholder="'+tr('비밀번호 확인','Confirm password')+'">':''}
 <small>${save?tr('새 비밀번호를 정해 줘. 잊어버릴 경우를 대비해 개인 세이브 코드도 보관해 줘.','Choose a unique password and keep your private save code as a backup.'):tr('기존 기기에서 내 정보 → 아이디 저장 설정을 먼저 해 줘.','First use Profile → Link my ID on the original device.')}</small>
 <p id=backupNote role=status></p><button class=accent>${save?tr('설정 저장','Save'):tr('불러오기','Restore')}</button>
 <button type=button onclick="live?myInfo():nameEntry()">← ${tr('돌아가기','Back')}</button></form>`)
 $('backupFormUI').onsubmit=e=>{e.preventDefault();backupAction(save,e.currentTarget)}
}
async function backupAction(save,form){
 const msg=$('backupNote'),btn=form.querySelector('button'),pw=$('backupSecret').value
 if(save&&pw!==$('repeatSecret').value){msg.textContent=tr('비밀번호가 서로 달라.','Passwords do not match.');return}
 let id=$('playerID').value.normalize('NFKC').trim().replace(/\s+/gu,' ').toUpperCase().toLowerCase()
 const enc=new TextEncoder(),hex=a=>Array.from(new Uint8Array(a),v=>v.toString(16).padStart(2,'0')).join(''),bytes=s=>Uint8Array.from(s.match(/../g),v=>parseInt(v,16)),c=crypto.subtle
 btn.disabled=true;msg.textContent=tr('확인 중…','Checking…')
 try{
 const material=await c.importKey('raw',enc.encode(pw),'PBKDF2',false,['deriveBits'])
 const bits=await c.deriveBits({name:'PBKDF2',salt:enc.encode('SIDE B recovery v1:'+id),iterations:600000,hash:'SHA-256'},material,512)
 const lookup=hex(bits.slice(0,32)),lock=await c.importKey('raw',bits.slice(32),'AES-GCM',false,['encrypt','decrypt'])
 if(!form.isConnected||!$('modal').open)return
 if(save){
 const iv=crypto.getRandomValues(new Uint8Array(12)),sealed=hex(iv)+hex(await c.encrypt({name:'AES-GCM',iv},lock,enc.encode(key)))
 await api('save',{data:me});await api('backup',{lookup,sealed});backupLinked=true
 if(form.isConnected){form.reset();if(!installed()&&!form.querySelector('.installLink'))form.insertAdjacentHTML('beforeend',installButton());msg.textContent=tr('저장 완료! 다른 기기에서는 아이디로 불러오기를 눌러 줘.','Linked! Choose Restore by ID on another device.')}
 }else{
 const result=await api('unseal',{},lookup)
 if(!result.sealed){msg.textContent=tr('이름과 비밀번호 또는 저장 설정을 확인해 줘.','Check your name, password and ID setup.');return}
 const raw=bytes(result.sealed),k=new TextDecoder().decode(await c.decrypt({name:'AES-GCM',iv:raw.slice(0,12)},lock,raw.slice(12)))
 const data=JSON.parse((await api('load',{},k)).data)
 if(!form.isConnected||!$('modal').open)return
 const s=listSlots().find(s=>localStorage[s+'jamKey']===k)??slotPrefix+newId()+'_'
 nameEntry();await enterProfile(s,k,data,data.name)
 }
 }catch{msg.textContent=tr('연결을 확인하고 다시 시도해 줘.','Check your connection and retry.')}
 finally{btn.disabled=false}
}

function webPlay(){if(!live)document.body.classList.add('intro');
 if(new URLSearchParams(location.search).get('install')==='1')history.replaceState(null,'',location.pathname)
 titlePanel()
}
