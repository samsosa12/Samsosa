let outfit
function legacyWardrobe(j=1,i=-1,reset=false){
 if(!editing||reset||!outfit){outfit={...me};turnLook=0}
 if(j===0&&i<0)turnLook=Math.PI
 if(j!==0&&i<0)turnLook=0
 editing=true
 const k=shopTypes[j],items=j===5?lenses:j===4?hatColors:j?clothing:gearColor
 if(i>=0&&owned(k,i))outfit[k]=i
 const changed=shopTypes.some(k=>me[k]!==outfit[k]);showModel(outfit)
 popup('',`<div class=lookhead><b>${tr('인벤토리','Inventory')}</b><small>↔ ${tr('밀어 회전','Rotate')}</small><button onclick="closeBox()">✕</button></div>
 <div class="row shopswitch">${tr(['악기','상의','하의','신발','모자','안경'],['Gear','Tops','Pants','Shoes','Hats','Glasses']).map((name,n)=>'<button class="'+(j===n?'on':'')+'" onclick="wardrobe('+n+')">'+name+'</button>').join('')}</div>
 <div class=row><button onclick="wardrobe(${j},-1,true)">↶ ${tr('리셋','Reset')}</button><button id=wearNow class="accent space" onclick="wearNow()" ${changed?'':'disabled'}>${changed?tr('이대로 착용','Wear outfit'):tr('착용 중','Equipped')}</button></div>
 <small>${tr('✓ 착용 중 · 저장하지 않고 닫으면 원래 코디 유지','✓ Equipped · Close to discard changes')}</small>
 <div id=stock>${items.map((c,n)=>owned(k,n)||me[k]===n?'<button class="'+(outfit[k]===n?'selected':'')+'" onclick="wardrobe('+j+','+n+')"><i class=chip style="background:'+c+'"></i>'+esc(j?garment(k,n,me.sex):pianoNames[n])+(me[k]===n?' ✓':'')+'</button>':'').join('')}</div>`,'avatar store')
}
function wearNow(){
 if(!editing||!outfit||!$('wearNow')||shopTypes.some(k=>outfit[k]!==me[k]&&!owned(k,outfit[k])))return
 for(let k of shopTypes)me[k]=outfit[k]
 keep();closeBox();if(playing)render();toast(tr('코디 저장 완료','Outfit saved'))
}
function toLP(){if(place===14)return doorRoute(spots.find(s=>s.type==='lp'));navigate(-6,10.83,'SOSA · LP');Object.assign(path,{shop:true,via:Math.abs(px+6)>5,startYaw:yaw,startPitch:pitch})}
const vinylColors=['#ff9064','#a8e0b9','#bca4fa','#fdd268']
let needle=null,lpRequest=0
function lpOpen(){return $('modal').open&&$('modal').classList.contains('records')}
function stopLP(){lpRequest++;if(needle){needle.onended=null;needle.stop();needle=null}}
function lpPanel(html){
 stopLP();quietBand()
 popup('SOSA',`<div class=deckLP><div class=discLP></div><div class=armLP></div><div><small>33 ⅓　/　JJ:AM</small><h3 id=lpSong>LP SHOP</h3><div id=lpBy>NEW YORK　·　TOKYO　·　CHIANG MAI</div><button id=lpStop hidden onclick="endLP()">■ ${tr('정지','Stop')}</button></div></div>
 <div id=lpPage>${html}</div>`,'records')
 return $('lpPage')
}
function endLP(){stopLP();if(lpOpen()){$('lpStop').hidden=true;$('modal').classList.remove('spinning');$('lpSong').textContent='LP SHOP';$('lpBy').textContent='33 ⅓ RPM'}}
function spinLP(buffer,title,artist,color){
 stopLP();wake()
 const node=needle=ac.createBufferSource(),volume=ac.createGain()
 volume.gain.value=.78;node.buffer=buffer;node.connect(volume).connect(monitor74(ac))
 $('modal').style.setProperty('--vinyl',vinylColors[color]);$('modal').classList.add('spinning');$('lpSong').textContent=title;$('lpBy').textContent=artist;$('lpStop').hidden=false
 node.onended=endLP;node.start()
}
async function lpShop(mine=false,before=0){
 if(playing)instrument()
 wake()
 if(typeof goal==='function')goal('lp')
 let page=lpPanel(`<div class=row><button class="${mine?'':'on'}" onclick="lpShop()">${tr('전체 LP','All LPs')}</button><button class="${mine?'on':''}" onclick="lpShop(true)">${tr('내 LP','My LPs')}</button><button onclick="samples79()">♫ ${tr("샘플","Samples")}</button><button class=accent onclick="lpPick()">＋ ${tr('내 곡 진열','Publish')}</button></div>
 <p><b>DJ MISO</b>　${tr('내가 투어 다닐 때 제일 좋아했던 건 낯선 도시에서 새 음악을 찾는 거였어. 한 장 골라 볼래?','My favorite part of touring was digging for records. Pick one?')}</p><div id=lpBin>···</div>`)
 try{
 const rows=await api('lpList',{mine,record:before})
 if(page!==$('lpPage'))return
 let bin=$('lpBin');bin.textContent=rows.length?'':tr('아직 LP가 없어. 첫 곡을 올려 봐!','No records yet. Share your first track!')
 for(let r of rows){
 let tile=document.createElement('article');tile.style.setProperty('--ink',vinylColors[r.color])
 tile.innerHTML='<button class=sleeve><i></i><strong>'+esc(r.title)+'</strong><span>'+esc(r.artist)+'</span></button><div class=row><button>▶ '+Math.ceil(r.seconds)+'s</button><small>'+r.bpm+' BPM</small>'+(r.mine?'<button class=remove79>'+tr('내리기','Remove')+'</button>':'')+(r.reusable?'<button class=collect79>＋ '+tr('샘플 저장','Save sample')+'</button>':'')+'</div>'+credit79(r)
 const collect=tile.querySelector('.collect79')
 if(collect)collect.onclick=async()=>{
 try{collect.disabled=true;const result=await api('lpCollect',{record:r.id});if(!result.ok)throw Error();collect.textContent='✓ '+tr('샘플함','Samples');collect.onclick=()=>samples79()}
 catch{toast(tr('저장 실패','Not saved'))}finally{collect.disabled=false}
 }
 tile.firstChild.onclick=tile.querySelector('.row button').onclick=async()=>{
 wake();endLP();const token=lpRequest;$('lpSong').textContent='···'
 try{const {audio}=await api('lpPlay',{record:r.id})
 if(token!==lpRequest||!lpOpen())return
 const data=new Int16Array(Uint8Array.from(atob(audio),s=>s.charCodeAt(0)).buffer),buf=ac.createBuffer(1,data.length,22050)
 buf.copyToChannel(Float32Array.from(data,x=>x/32768),0)
 spinLP(buf,r.title,r.artist,r.color)
 }catch{if(token===lpRequest)$('lpSong').textContent=tr('다시 시도해 줘','Try again')}
 }
 if(r.mine)tile.querySelector('.remove79').onclick=async()=>{
 if(!await ask97(tr('진열을 취소할까? 이미 저장한 샘플은 보관함에 남아.','Unlist? Saved samples will remain available.')))return
 try{await api('lpDelete',{record:r.id});if($('lpPage')===page)lpShop(mine)}catch{toast('Offline')}
 }
 bin.append(tile)
 }
 if(rows.length===24){let more=document.createElement('button');more.textContent=tr('다음 진열대 →','Next →');more.onclick=()=>lpShop(mine,rows.at(-1).id);page.append(more)}
 }catch{if($('lpPage')===page)$('lpBin').textContent=tr('연결을 확인하고 전체 LP를 다시 눌러 줘.','Check connection and retry.')}
}
function lpPick(drop=false){
 const page=lpPanel(`<button onclick="${drop?'musicMenu81()':'lpShop()'}">← ${drop?tr('거리 음악','Street records'):'LP'}</button><p>${tr('내장 악기와 사용 허용 LP · 반복 구간의 첫 30초까지 · 1인 3장','Built-ins and shared LP samples · First 30s of the loop · 3 per artist')}</p><button class=accent id=currentLP>${tr('지금 작업 중인 곡','Current project')}</button><h3>${tr('저장한 테이프','Saved tapes')}</h3><div id=lpTapes></div>`)
 $('currentLP').onclick=()=>lpDraft(copy(state()),drop)
 db(s=>{let q=s.openCursor(null,'prev');q.onsuccess=()=>{if(page!==$('lpPage')||!q.result)return;let v=q.result.value,b=document.createElement('button');b.textContent='♫ '+v.title;b.onclick=()=>lpDraft(readTape(v),drop);$('lpTapes').append(b);q.result.continue()}})
}
async function lpDraft(v,drop=false){
 const page=lpPanel('<button onclick="lpPick('+drop+')">← '+tr('곡 선택','Pick')+'</button><p id=lpMsg>'+tr('음반 제작 중…','Pressing…')+'</p>')
 const msg=$('lpMsg')
 const used=[...new Set((v.layers||[]).flatMap(l=>l.a.map(e=>e[0])).filter(i=>i>=builtins&&!(typeof isFish15==='function'&&isFish15(i))))]
 const sources=used.map(i=>credits79.get(i))
 if(sources.length>24){msg.textContent=tr('한 LP에는 샘플 24개까지 사용할 수 있어.','Use up to 24 samples per LP.');return}
 if(!v.layers||v.layers.some(l=>l.vocal)||sources.some(r=>!r)){msg.textContent=tr('마이크나 외부 파일이 포함된 곡은 아직 진열할 수 없어.','No external audio or mic tracks yet.');return}
 try{
 const saved={layers,tempo,barStart,barEnd,fx,rhythm,jamming}
 let ctx
 try{
 ;({layers,tempo,barStart,barEnd,fx,rhythm,jamming}=v)
 const beats=Math.min(N(),30/B())
 ctx=new OfflineAudioContext(1,Math.floor(beats*B()*22050),22050)
 let m=mixer(ctx);for(let s=0;s<beats*4;s++)stepAudio(ctx,m.bus,s,s*B()/4)
 }finally{({layers,tempo,barStart,barEnd,fx,rhythm,jamming}=saved)}
 let mix=await ctx.startRendering()
 if(page!==$('lpPage'))return
 const ch=mix.getChannelData(0)
 if(!ch.some(v=>Math.abs(v)>.0001)){msg.textContent=tr('소리가 없어. 트랙에 녹음하고 반복 구간을 확인해 줘.','Record a track and check your loop.');return}
 for(let i=0;i<800;i++)ch[ch.length-1-i]*=i/800
 msg.textContent=tr('곡 이름과 라벨을 정해 줘.','Name your track and choose a label.')
 page.insertAdjacentHTML('beforeend',`<input id=lpTitle maxlength=36 value="${esc(v.title||'')}" placeholder="${tr('곡 제목','Title')}"><div class=row id=swatches></div><button id=lpPreview>▶ ${tr('미리 듣기','Preview')} · ${Math.ceil(mix.duration)}s</button>
 <label class=place84><input id=lpAlsoShop type=checkbox ${drop?'':'checked'}> ${tr('SOSA LP SHOP에 진열','List in SOSA LP SHOP')}</label>
 <label class=place84><input id=lpAlsoStreet type=checkbox ${drop?'checked':''}> ${tr('지금 서 있는 거리에 음악 숨기기','Hide on the street here')}</label>
 <label><input id=lpRights type=checkbox>${tr('공유 권한이 있는 내 작업이며 모든 플레이어에게 공개할게.','I have the rights and want to share with all players.')}</label>${credit79({credits:JSON.stringify(sources)})}<label class=reuse79><input id=reuse79 type=checkbox>${tr('다른 플레이어의 게임 내 샘플 저장·재사용 허용. 진열을 취소해도 저장된 샘플은 유지돼.','Allow in-game sampling and reuse. Saved samples remain available after unlisting.')}</label><button id=lpPost class=accent></button><p id=lpResult role=status></p>`)
 let color=0
 vinylColors.forEach((c,i)=>{let b=document.createElement('button');b.style.background=c;b.textContent=i?'':'✓';b.onclick=()=>{color=i;for(let n of $('swatches').children)n.textContent=n===b?'✓':'';$('modal').style.setProperty('--vinyl',c)};$('swatches').append(b)})
 $('lpPreview').onclick=()=>spinLP(mix,$('lpTitle').value||'Demo',me.name,color)
 const placeLabel=()=>{const s=$('lpAlsoShop').checked,t=$('lpAlsoStreet').checked;$('lpPost').textContent=s&&t?tr('LP 공개 + 거리에 숨기기','Publish LP & hide on street'):s?tr('SOSA LP SHOP에 공개','Publish to LP SHOP'):t?tr('거리에만 음악 숨기기','Hide on the street only'):tr('공개 방식 선택','Choose where to share')}
 $('lpAlsoShop').onchange=$('lpAlsoStreet').onchange=placeLabel;placeLabel()
 $('lpPost').onclick=async()=>{
 let title=$('lpTitle').value.trim(),result=$('lpResult'),btn=$('lpPost')
 const toShop=$('lpAlsoShop').checked,toStreet=$('lpAlsoStreet').checked
 if(!title||!$('lpRights').checked){result.textContent=tr('제목을 적고 공개에 동의해 줘.','Enter a title and confirm sharing.');return}
 if(!toShop&&!toStreet){result.textContent=tr('진열할 곳을 하나 이상 선택해 줘.','Choose at least one place.');return}
 if(toStreet&&!toShop&&!canPin81()){result.textContent=tr('거리 음악은 야외에서만 숨길 수 있어.','Street drops work outdoors only.');return}
 btn.disabled=true
 try{
 let bytes=new Uint8Array(Int16Array.from(ch,n=>clamp(n,-1,1)*32767).buffer),raw=''
 for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192))
 const audio=btoa(raw)
 if(!toShop){
  const res=await api('dropPost',{reuse:$('reuse79').checked,sources:sources.map(r=>r.id),title,color,rights:true,bpm:v.tempo,audio,...here81()})
  if(page!==$('lpPage'))return
  if(res.ok){closeBox();clear81();scanPins81();toast(tr('♫ 거리에 음악을 숨겼어 · LP 샵에는 올라가지 않아','♫ Hidden on the street · not listed in the LP shop'));return musicMenu81()}
  result.textContent=res.limit?tr('거리 음악은 최대 8개까지 숨길 수 있어.','Up to 8 street drops.'):tr('숨기지 못했어 · 잠시 뒤 다시 시도해 줘','Could not hide it. Try again shortly.')
  return
 }
 let res=await api('lpPost',{reuse:$('reuse79').checked,sources:sources.map(r=>r.id),title,color,rights:true,bpm:v.tempo,audio})
 if(page!==$('lpPage'))return
 if(res.ok&&toStreet){
  try{await pin81(res.record)}catch{toast(tr('LP는 저장됐어. 거리 음악 메뉴에서 다시 놓아 줘.','LP saved. Place it again from Street records.'));return musicMenu81()}
  return
 }
 if(res.ok){if(typeof goal==='function')goal('debut');if(typeof lpRitual18==='function')return lpRitual18({title,artist:me.name,color},()=>lpShop(true));return lpShop(true)}
 result.textContent=tr('최대 3장이야. 연속 공개는 10초 뒤에 가능해.','3 LP limit. Wait 10s between posts.')
 }catch{result.textContent=tr('공개 실패 · 연결을 확인해 줘.','Could not publish. Check connection.')}
 finally{btn.disabled=false}
 }
 }catch{msg.textContent=tr('이 곡을 읽지 못했어.','Unable to load this song.')}
}

const credits79=new Map()
function label79(r){return r.artist+' / '+r.title}
function credit79(r){
 const credits=JSON.parse(r.credits||'[]')
 return credits.length?'<small class=credit79>♫ '+tr('샘플 출처','Sample credits')+' · '+credits.map(x=>esc(label79(x))).join(' · ')+'</small>':''
}
async function samples79(){
 wake()
 if(lpOpen())endLP()
 popup(tr('내 샘플','Samples'),'<div class=row><button class=on>LP</button><button onclick="loopShelf()">★ NPC · '+(me.loops?.length||0)+'</button><button onclick="tapes()">'+tr('테이프','Tapes')+'</button></div><div id=sampleRows79>…</div>')
 const panel=$('sampleRows79')
 try{
 const list=await api('lpLibrary')
 if(!panel||panel!==$('sampleRows79'))return
 panel.textContent=list.length?'':tr('LP숍에서 ＋ 샘플 저장을 눌러 담아 줘.','Choose Save sample in the LP shop.')
 for(const r of list){
 const row=document.createElement('article')
 row.innerHTML='<strong>'+esc(label79(r))+'</strong><small>　'+r.bpm+' BPM · '+Math.ceil(r.seconds)+'s</small>'+credit79(r)+'<div class=row><button>▶</button><button>＋ '+tr('트랙','Track')+'</button><button>♬ '+tr('건반','Keys')+'</button></div>'
 panel.append(row)
 const buttons=row.querySelectorAll('button')
 for(const [j,b] of Array.from(buttons).entries())b.onclick=async()=>{
 if(recording||recorder)return toast(tr('녹음을 먼저 종료해 줘','Finish recording first'))
 if(j&&!unlocked('piano'))return journal()
 if(j&&[11,13].includes(place))return
 wake()
 if(!j&&b.dataset.on==='1'){stopListen();b.dataset.on='';b.textContent='▶';return}
 b.disabled=true
 try{
 let id=[...credits79.keys()].find(i=>credits79.get(i).id===r.id&&buf[i])
 if(id==null){
 const {audio}=await api('lpSource',{record:r.id})
 if(panel!==$('sampleRows79'))return
 const a=new Int16Array(Uint8Array.from(atob(audio),c=>c.charCodeAt(0)).buffer)
 const buffer=ac.createBuffer(1,a.length,22050)
 buffer.copyToChannel(Float32Array.from(a,n=>n/32768),0)
 id=names.push(label79(r))-1;buf[id]=buffer;credits79.set(id,{id:r.id,artist:r.artist,title:r.title})
 }
 if(!j){
 stopListen();quietBand();for(const v of panel.querySelectorAll('[data-on]')){v.dataset.on='';v.textContent='▶'}
 const src=ac.createBufferSource();src.buffer=buf[id];src.connect(monitor74(ac))
 b.dataset.on='1';b.textContent='■'
 const token=listening={bus:src,button:b,sources:[src]}
 src.onended=()=>{if(listening===token)stopListen();b.dataset.on='';b.textContent='▶'};src.start();return
 }
 finish();quietBand();closeBox();if(!playing)instrument()
 snapshot();const l=blank(id)
 if(j===1)l.a.push([id,0,0,1,barStart*4,Math.min(512-barStart*4,buf[id].duration/B()),1])
 layers.push(l);sel=layers.length-1;ni=0;armed=-1;mode=0;pick(id,false)
 if(j===1)tracks()
 }catch{toast(tr('샘플을 불러오지 못했어','Sample unavailable'))}finally{b.disabled=false}
 }
 }
 }catch{panel.textContent=tr('연결을 확인해 줘','Check your connection')}
}
