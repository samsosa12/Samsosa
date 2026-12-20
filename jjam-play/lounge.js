const extrasWear=['phones','chain','bracelet','ring'],wearKeys=[...shopTypes,...extrasWear]
const shades=['#25243b','#ffe5a5','#e6dac2','#43d9d6','#f797cc','#a57cff','#7fe0f5','#fff8dd']
const newClothes={shirt:['SOSA 01','SOSA CLUB','Vinyl Tour','Dawn Corset','Orchid Knit','Luna Crop'],pants:['Night Cargo','Studio Denim','Vinyl Wide','Ribbon Flare','Rose Pleats','Moon Skirt'],shoe:['Smoke Low','Club High','Record 01','Rose Runner','Iris Boot','Pearl Platform']}
clothing.push('#182135','#913838','#28877d','#f48ebe','#8d65d7','#ebe6db')
pianoNames.push('Street Wheels','Ivory Bones','Opal Reef','Northern Lights')
gearColor.push('#ed8840','#eee3ca','#69eaca','#886aff')
// piano prices for indices 25~28 live in game.js rates.case (tier ladder)
function itemName(k,i){
 if(k==='case')return pianoNames[i]
 if(extrasWear.includes(k))return !i?tr('없음','None'):['','Onyx','Cuban Gold','Tangerine','Sea Glass','Pink Ice','Amethyst','Frost'][i]+' '+k
 return garment(k,i,me.sex)
}
function parts(){return tr(['악기','상의','하의','신발','모자','안경','헤드폰','체인','팔찌','반지'],['Gear','Tops','Pants','Shoes','Hats','Glasses','Phones','Chain','Wrist','Ring'])}
function jewelLook(p,face,top,arms){
 if(p.phones){
 const color=shades[p.phones]
 for(let d of [-1,1]){
 for(let n=0;n<2;n++)cyl(face,d*(.32+.047*n),-.077,0,.152-n*.027,.092,.152-n*.027,n?color:dark).rotation.z=Math.PI/2
 link(face,[d*.31,-.06,0],[d*.31,.21,-.02],.03,color)
 link(face,[d*.31,.21,-.02],[d*.18,.356,-.03],.03,color)}
 box(face,0,.36,-.03,.37,.055,.06,color)}
 if(p.chain)for(let j=-10;j<=10;j++){
 let u=j/10
 mesh(top,specFrame,u*.211,.39+.205*u*u,.252-.12*u*u,.029,.024,.024,j%6?'!'+shades[p.chain]:'!#ffffff').rotation.y=j%2*.7
 }
 for(let [k,j] of [['bracelet',0],['ring',1]])if(p[k]){
 let e=arms[j].elbow
 cyl(e,0,j?-.34:-.25,0,j?.096:.107,j?.021:.061,j?.096:.107,shades[p[k]])
 mesh(e,gemGeo,0,j?-.34:-.25,.1,.026,.025,.024,'!#fffde7')}
 if(p.shirt>=24&&p.shirt<=26){
 let m=mesh(top,printPlate,0,.39,.252,.41,.105,1,ivory);m.material=shirtInk
 }
 if(p.pants>=28&&p.pants<30)cyl(top,0,-.09,0,.28,.34,.32,clothing[p.pants]).scale.z=.258
}
const printPlate=new T.PlaneGeometry(),shirtInk=(()=>{
 const c=document.createElement('canvas');c.width=256;c.height=64;let g=c.getContext('2d');g.fillStyle='#171625';g.fillRect(0,0,256,64);g.fillStyle='#ffe5a2';g.font='900 39px Arial';g.fillText('Anti sosa',12,46,232)
 return new T.MeshBasicMaterial({map:new T.CanvasTexture(c)})
})()
let thumbRenderer,thumbScene,thumbCam,thumbCache=new Map()
// Fitting-room camera presets per wearKeys index: [focus y, distance z]
const previewViews=[[1.04,3.9],[1.2,1.68],[.56,1.83],[.2,1.2],[1.82,1.62],[1.73,1.55],[1.74,1.72],[1.26,1.63],[.81,1.8],[.81,1.8]]
let previewBody=null,previewBodyKey='',previewLook={y:1.04,z:3.9},previewRAF=0,previewToken=0
function portrait(canvas,p,slotKey){
 if(!canvas||!ren)return
 if(!thumbRenderer){
 thumbRenderer=ren.software?canvasScene(true):new T.WebGLRenderer({alpha:true,antialias:true});thumbRenderer.setSize(176,208)
 thumbScene=new T.Scene();thumbScene.add(lamp.clone(),new T.HemisphereLight(0xfffaff,0xe6bdad,1.58))
 thumbCam=new T.PerspectiveCamera(36,176/208,.05,30)
 }
 if(slotKey==="ren83")return renPortrait83(canvas,p)
 const cut=slotKey==='cutView'||slotKey==='cutCard',paw=slotKey==='pawMain'||slotKey==='pawCard',animal=slotKey==='animal',large=slotKey==='canView'||slotKey==='preview'||slotKey==='pawMain'||slotKey==='cutView',id=slotKey+JSON.stringify(p)
 const salon=slotKey==='cutView'||slotKey==='canView',aspect=salon?clamp(canvas.clientWidth/Math.max(1,canvas.clientHeight),.66,2.6):176/208
 canvas.height=salon?448:208;canvas.width=Math.round(canvas.height*aspect)
 if(thumbRenderer.domElement.width!==canvas.width||thumbRenderer.domElement.height!==canvas.height)thumbRenderer.setSize(canvas.width,canvas.height,false)
 thumbCam.aspect=aspect;thumbCam.updateProjectionMatrix()
 let img=thumbCache.get(id)
 if(!img||large){
 let o
 if(slotKey==='preview'){
 const bodyKey=JSON.stringify(p)
 if(!previewBody||previewBodyKey!==bodyKey){
 if(previewBody)thumbScene.remove(previewBody)
 previewBody=body(p,true,unlocked('piano')).o;previewBodyKey=bodyKey
 if(p.pet){let f=dressAnimal(animalModel(p.pet.type),p.pet.wear);previewBody.add(f);f.position.set(.622,.025,.08);f.rotation.y=-.45}
 }
 o=previewBody
 }else o=slotKey==='canView'?canModel(p):paw?dressAnimal(animalModel(p.type),p.wear):animal?animalModel(p):body(p,!cut,slotKey==='case'||unlocked('piano')).o
 thumbScene.add(o)
 let [y,z]=slotKey==='preview'?[previewLook.y,previewLook.z]:({canView:[1.42,2.72],cutView:[1.75,Math.max(1.89,1.22/aspect)],cutCard:[1.75,1.89],pawMain:[.454,1.97],pawCard:[.44,1.84],animal:[.425,1.79],shirt:[1.2,1.68],pants:[.56,1.83],shoe:[.2,1.2],hat:[1.82,1.62],eyes:[1.73,1.55],phones:[1.74,1.72],chain:[1.26,1.63],bracelet:[.81,1.8],ring:[.81,1.8],case:[1.1,3.3]})[slotKey]||[1.04,3.9]
 o.rotation.y=cut||paw||slotKey==='canView'?p.angle:large?turnLook:slotKey==='case'?Math.PI:animal?-.48:-.22
 thumbCam.position.set(0,y+.08,z);thumbCam.lookAt(0,y,0)
 if(slotKey==='cutView')thumbScene.add(salonRoom());thumbRenderer.render(thumbScene,thumbCam);thumbScene.remove(o);if(slotKey==='cutView')thumbScene.remove(vanity)
 img=thumbRenderer.domElement
 if(!large){let cp=document.createElement('canvas');cp.width=176;cp.height=208;cp.getContext('2d').drawImage(img,0,0);if(thumbCache.size>110)thumbCache.clear();thumbCache.set(id,cp)}
 }
 canvas.getContext('2d').drawImage(img,0,0)
}
function profileUI(j=1,store=false,merch=false){
 const opening=!$('modal').open||!$('modal').classList.contains('ward')
 if(!outfit||!$('fittingView')||!$('modal').open){outfit={...me};turnLook=0}
 let k=wearKeys[j],options=merch?[1,6,7,8,9]:wearKeys.map((_,n)=>n)
 const pv=previewViews[j]||previewViews[0]
 if(opening){previewLook={y:pv[0],z:pv[1]}}
 if(j===0)turnLook=Math.PI
 else if(turnLook===Math.PI)turnLook=0
 let count=j===0?pianoNames.length:j===4?12:j===5?6:j>5?8:clothing.length
 const refresh=()=>portrait($('fittingView'),{...lookData(outfit),design:me.design&&outfit[renKind83(me.design.fit)]===me[renKind83(me.design.fit)]?me.design:null,pet:store?null:me.pet},'preview')
 function lookData(p){return Object.fromEntries(['expression88','build83','low83','band83','bandTint85','skin','dye','tint','face','sex','hair','fit',...wearKeys].map(k=>[k,p[k]||0]))}
 popup('',`<div class=closet><section><div class=row><b class=space>${store?merch?'SOSA':(cuts[place]?.[2]||'JJ:AM'):esc(me.name)} · ● ${me.coins}</b><button id=exitFit>✕</button></div><canvas id=fittingView></canvas>
 <small>↔ ${tr('밀어 회전 · 현재 착용','Rotate · Wearing')}</small>${store?'':'<button id=profileSave onclick="accountPage()">☁ '+tr('내 정보 · 세이브','Account · Save')+'</button>'+equipment83()+fishLink85()+flowRecords()+'<div id=pawInfo>'+petInfo()+'</div>'}<div id=onBody></div>
 </section>
 <section><b>${store?tr('입어보기','Fitting room'):tr('인벤토리','Inventory')}</b><div id=fitTabs>${store?'':'<button class=pawTab onclick="pawPanel()">🐾 '+tr('반려동물','Pet')+'</button>'}</div><div id=fitDetails></div><div class=row><button id=fitReset>↶ ${tr('리셋','Reset')}</button><button class="accent space" id=applyFit></button></div><div id=fitStock></div></section></div>`,'ward')
 if(!store&&j===2)waist83(refresh)
 if(!store)expressionMenu88(refresh)
 $('exitFit').onclick=()=>{outfit=null;closeBox()}
 // Smoothly glide the fitting-room camera to the selected part
 const token=++previewToken;cancelAnimationFrame(previewRAF)
 let lastFrame=performance.now()
 const easeCam=now=>{
 if(token!==previewToken||!$('modal').open||!$('modal').classList.contains('ward')||!$('fittingView'))return
 const dt=Math.min(.05,(now-lastFrame)/1000);lastFrame=now
 const f=1-Math.exp(-dt*10)
 previewLook.y+=(pv[0]-previewLook.y)*f;previewLook.z+=(pv[1]-previewLook.z)*f
 const done=Math.abs(pv[0]-previewLook.y)<.0015&&Math.abs(pv[1]-previewLook.z)<.0015
 if(done){previewLook.y=pv[0];previewLook.z=pv[1]}
 refresh()
 if(!done)previewRAF=requestAnimationFrame(easeCam)
 }
 if(Math.abs(pv[0]-previewLook.y)>.001||Math.abs(pv[1]-previewLook.z)>.001)previewRAF=requestAnimationFrame(easeCam)
 const view=$('fittingView')
 let down
 view.onpointerdown=e=>{down=[e.clientX,turnLook];view.setPointerCapture(e.pointerId)}
 view.onpointermove=e=>{if(view.hasPointerCapture(e.pointerId)){turnLook=down[1]+(e.clientX-down[0])*.025;refresh()}}
 const isOwned=(k,i)=>!i&&['hat','eyes','case',...extrasWear].includes(k)||me[k]===i||me.owns.includes(k+i)
 function info(n){
 $('fitDetails').textContent=itemName(k,n)+' · '+(isOwned(k,n)?tr('보유','Owned'):'● '+price(k,n))
 }
 function update(){
 let cost=wearKeys.reduce((s,a)=>s+(isOwned(a,outfit[a]||0)?0:price(a,outfit[a]||0)),0)
 let apply=$('applyFit')
 apply.textContent=cost?tr('구매 후 착용','Buy & wear')+' ● '+cost:tr('이대로 착용','Equip')
 apply.disabled=cost>me.coins||!wearKeys.some(a=>(outfit[a]||0)!==(me[a]||0))
 apply.onclick=async()=>{
 if(cost&&(!store||!await ask97(tr('구매하고 바로 착용할까?','Buy and wear?')+' ● '+cost)))return
 if(cost>me.coins)return
 me.coins-=cost;if(me.design&&outfit[renKind83(me.design.fit)]!==me[renKind83(me.design.fit)])me.design=null
 for(let a of wearKeys){let n=outfit[a]||0;if(!isOwned(a,n))me.owns.push(a+n);me[a]=n}
 keep();replaceHero();if(playing)render();ding();profileUI(j,store,merch)
 }
 refresh()
 }
 function button(root,text,fn){let b=document.createElement('button');b.textContent=text;b.onclick=fn;$(root).append(b);return b}
 wearKeys.forEach((a,n)=>{
 let b=button('onBody',parts()[n]+' · '+(a==='case'&&!unlocked('piano')?'—':itemName(a,me[a]||0)),()=>{
 if(n===0||n>=4){outfit[a]=0;update();$('fitDetails').textContent=parts()[n]+' · '+tr('해제 후 착용을 눌러 줘','Confirm unequip below')}
 else if(options.includes(n))profileUI(n,store,merch)
 })
 if(options.includes(n))button('fitTabs',parts()[n],()=>profileUI(n,store,merch)).className=n===j?'on':''
 })
 $('fitReset').onclick=()=>{outfit={...me};profileUI(j,store,merch)}
 let prev=-1,stamp=0
 const local=store&&!merch&&j>=1&&j<=3?localRack(place):[]
 const listings=[...local,...Array.from({length:count},(_,n)=>n).filter(n=>!store||j<1||j>3||n<30||n>=40)]
 if(store&&j===0)listings.splice(listings.indexOf(29),1)
 if(store)listings.sort((a,b)=>price(k,b)-price(k,a))
 for(let n of listings){
 if(!store&&(!isOwned(k,n)||n===(me[k]||0)))continue
 if(store&&j===1&&(merch?(n<24||n>26):n>=24&&n<=26))continue
 if(store&&j===6&&!merch)continue
 if(j===3&&n>=48)continue
 const b=button('fitStock',(local.includes(n)?'★ ':'')+itemName(k,n),()=>{
 const now=performance.now(),twice=prev===n&&now-stamp<500;stamp=now;prev=n
 outfit[k]=n;info(n);update()
 for(let el of $('fitStock').children)el.classList.toggle('selected',el===b)
 if(twice&&!store&&!$('applyFit').disabled)$('applyFit').click()
 })
 b.title=itemName(k,n);b.onpointerenter=()=>info(n)
 let c=document.createElement('canvas');b.prepend(c)
 let demo=lookData(me);demo[k]=n
 if(j>=1&&j<=3){demo.chain=demo.bracelet=demo.ring=0}
 portrait(c,demo,k)
 // 38 · price badge right on the thumbnail card (no need to tap each item)
 const pr=local.includes(n)?0:price(k,n),ownedNow=local.includes(n)||isOwned(k,n)
 const badge=document.createElement('span')
 badge.className='priceTag4'+(pr<=0?' free':ownedNow?' owned':'')
 badge.textContent=pr<=0?tr('무료','Free'):ownedNow?tr('보유','Owned'):'● '+pr.toLocaleString()
 b.append(badge)
 }
 if(!$('fitStock').children.length)$('fitStock').textContent=store?tr('SOSA에서 판매','At SOSA'):tr('여분 없음 · 착용한 아이템은 왼쪽에 표시돼.','No spare items. Equipped items are on the left.')
 info(outfit[k]||0);update()
}
function myInfo(){outfit=null;profileUI()}
function shop(j=1){if(atStore()){outfit=null;profileUI(j,true)}}
function wardrobe(){myInfo()}
function payout(amount,label){
 const r=$('money').getBoundingClientRect(),el=document.createElement('div')
 el.className='prize';el.textContent='✦  +'+amount.toLocaleString()+'  ●  '+label
 el.style.left=Math.max(3,Math.min(innerWidth-245,r.left))+'px';el.style.top=r.bottom+10+'px'
 ;($('modal').open?$('modal'):document.body).append(el);ding();setTimeout(()=>el.remove(),3100)
}
let bonusBusy=false
async function redeem(type){
 if(bonusBusy)return
 bonusBusy=true
 try{
 clearTimeout(saveTimer);await api('save',{data:me})
 let res=await api(type)
 if(!res.claimed)throw Error()
 me[type]=res.claimed;me.coins=res.balance;keep()
 if($('modal').open)eventsPanel()
 payout(res.added?5000:0,res.added?tr('퀘스트 완료','Complete'):tr('수령 완료','Claimed'))
 }catch{toast(tr('이벤트에서 다시 시도해 줘','Retry in Events'))}finally{bonusBusy=false}
}
function eventsPanel(){
 popup(tr('이벤트 · 내 기록','Events & milestones'),`<h3>● ${me.coins.toLocaleString()}　♫ ${me.shows||0} ${tr('회 공연','shows')}</h3>${me.stats29?`<p class=stats29>🔥 ${tr('연속 출석','Streak')} ${me.stats29.streak||1}${tr('일','d')} · ${tr('총','Total')} ${me.stats29.visits||1}${tr('회 방문','visits')}</p>`:''}
 <p>${tr('내 페이스로 연주해 봐. 첫 공연 → 5회 → 20회','At your own pace · 1 → 5 → 20 shows')}</p>
 <p>♫ ${tr('오늘 첫 공연','First gig today')} · +500 ● ${me.firstGigDay===showDay()?'✓':''}</p>
 <button onclick="flowGuide()">⚡ FLOW · ${tr('최고','Best')} ×${me.flowBest||0} · ● ${me.flowCoins||0}</button>
 <progress max=20 value="${me.shows||0}"></progress>
 <h3>01 · ${tr('다시 만났네','Welcome back')}</h3>
 <button onclick="redeem('returnBonus')" ${me.returnBonus||!returnReady?'disabled':''}>● 5,000 · ${me.returnBonus?'✓':returnReady?tr('받기','Claim'):tr('다음 접속부터','Next login')}</button>
 <h3>02 · Gangmul</h3><p>${tr('치앙마이 강물이 옆에서 3초 이상 네 번 연주하면 친구를 입양할 수 있어.','Play four notes over at least 3 seconds beside Gangmul in Chiang Mai to adopt a pet.')}</p>
 <h3>03 · cos</h3><p>${tr('치앙마이 북쪽 물가에서 cos의 낚시를 도와줘.','Help cos fish on the northern bank in Chiang Mai.')}</p>
 <button onclick="redeem('fishBonus')" ${me.fishBonus||!me.secrets.includes('fish')?'disabled':''}>● 5,000 ${me.fishBonus?'✓':''}</button>
 <p><button onclick="inboxPanel()">✉ ${tr('우편','Mail')}</button> <button onclick="lesson(0)">? ${tr('시작 안내','Intro')}</button> <button onclick="guide()">${tr('사용법','Guide')}</button></p>`)
}
let returnReady=false
function lesson(i){
 const pages=tr([['첫 산책','스틱이나 WASD로 걸어 봐. 피아노 보드로 더 멀리 가거나 지도에서 길을 찾을 수 있어.'],['첫 공연','악기를 꺼내고 몇 번 눌러 봐. 관객이 모이고 쉬거나 악기를 접으면 공연 수익이 들어와.'],['나만의 작업','트랙에서 건반과 마이크를 녹음해. 내장 악기로 만든 곡은 SOSA에 진열할 수 있어.'],['천천히 즐겨 봐','이름은 옷장, 코인은 이벤트와 퀘스트야. 치앙마이에서 강물이와 cos도 만나 봐!']],[['Explore','Stick or WASD to walk. Ride your piano or use the map.'],['Play','Play several notes to gather a crowd. Tips arrive after your show.'],['Produce','Record piano and mic in Tracks. Share built-in sounds at SOSA.'],['Relax','Name opens inventory, coins show events. Meet Gangmul and cos in Chiang Mai.']])
 popup(pages[i][0],'<small>JJ:AM　'+(i+1)+' / 4</small><p>'+pages[i][1]+'</p><button onclick="inboxPanel()">Skip</button> <button class=accent onclick="'+(i===3?'inboxPanel()':'lesson('+(i+1)+')')+'">'+(i===3?'✉':tr('다음','Next'))+' →</button>')
}
function petGallery(){
 if(!atGangmul()||me.pet||!me.petPass)return
 popup(tr('강물이의 선물','Gangmul’s gift'),'<div class=petPick>'+petNames().map((n,i)=>'<button onclick="petForm('+i+')"><canvas></canvas>'+n+'</button>').join('')+'</div><button onclick="closeBox()">'+tr('나중에','Later')+'</button>')
 document.querySelectorAll('.petPick canvas').forEach((c,i)=>portrait(c,i,'animal'))
}
function oldLoop(n){
 const a={...near};streetSet(a,6+(a.part-6+streetCount-n)%streetCount)
 offeredLoop={city:place,j:a.j,kind:a.kind,part:a.part,bpm:a.bpm,timbre:a.timbre,transpose:a.transpose}
 popup(a.n+' · '+n+' × 3 min',chartView(a)+(place===10?mcTools()+'<p>'+Array.from({length:8},(_,i)=>verse(a,i)).join('<br>')+'</p>':'')+'<button onclick="hearPrevious(this)">▶</button><button id=collect onclick="collectLoop()">★ '+tr('즐겨찾기','Favorite')+'</button> <button onclick="talk()">←</button>')
}
