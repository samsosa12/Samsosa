places[10]='Germany'
skies[10]=['#101328','#8e475d','#3f3c47']
Object.assign(bandNames,{0:['Malik','Miles','Leo','Sosa','Nina','Jay','Andre'],1:['Yuki','Haru','Sora','Aoi','Kaito','Riku','Mei'],2:['Dao','Niran','Nok','Fah','Arun','강물이','Chai'],4:['서윤','지호','민재','하늘','유진','도현','나래'],10:['Jonas','Greta','MC ECHO','MC DOT','Klara','Lukas','Anja']})
gearColor[29]='#ffb340';pianoNames[29]='First Press'
function berlinBuildings(){decks3(base,-3)
 for(let j=0;j<14;j++){
 const x=-25+j*.79,z=9.5+1.6*Math.cos(j*3)
 if(j%3)box(base,x,.025,z,.13,.027,.22,ivory).rotation.y=j
 else{cyl(base,x,.075,z,.066,.31,.066,'#34645a').rotation.z=1.57;cyl(base,x+.21,.075,z,.033,.115,.033,gold).rotation.z=1.57}
 }
 for(let x=-36;x<=36;x+=12){
 let h=6+rnd()*10
 box(base,x,h/2,-23,11,h,6,'#693d3e')
 for(let y=2;y<h;y+=2)for(let j=-2;j<=2;j++)box(base,x+j*1.94,y,-19.97,1.26,1.34,.1,rnd()>.5?'!#ffbc74':'#252332')
 cyl(base,x+4,9,-25,.63,18,.63,'#95544a')
 box(base,x,2.55,14,11.7,5.1,4,'#383543')
 if(Math.abs(x)>8)box(base,x,1.5,11.9,6,3,.12,'#272332')
 }
 for(let x=-42;x<43;x+=7)box(base,x,2.5,-18,.45,5,.55,'#545262')
 box(base,0,5,-18,86,.75,2,'#3a3949')
 for(let j=-8;j<9;j++)box(base,j,0,-1,.96,.055,6,j%2?'#e6dcc8':'#3a4066')
 for(const z of [-4.06,2.06])box(base,0,.075,z,17.2,.02,.07,'!#4be3e0')
 for(const x of [-8.55,8.55])box(base,x,.075,-1,.07,.02,6.2,'!#a57cff')
 for(let j=-8;j<9;j+=2)box(base,j,0,-1.06,.34,.06,.05,'!#5de6e0')
 box(base,-16,1.38,11.74,2.48,2.76,.14,'#100b1b')
 for(const d of [-1,1])box(base,-16+d*1.21,1.39,11.64,.075,2.78,.08,'!#ff5075')
 box(base,-16,.022,10.9,2.4,.04,1.7,'#702031')
 sign(-16,3.26,11.7,'SOSA CLUB',6,1,false)
 sign(0,5.5,-6,'WERK  03    •    JAM',7,1)
 for(let x of [-7,7]){box(base,x,2.75,-6,.32,5.5,.37,dark);box(base,x,2.75,-5.8,.085,5.3,.06,'!#fc6389')}
 box(base,0,5.72,-6,14,.26,.48,dark)
 box(base,0,4.98,-5.78,12.6,.048,.06,'!#5de6e0')
 box(base,0,.57,-4.42,7.2,.05,.2,'!#a57cff')
 box(base,0,.6,-3,4,1.2,1.3,'#232134')
 for(let d of [-1,1]){cyl(base,d*.87,1.26,-3,.52,.1,.52,'!#92fcff');box(base,d*3,1.2,-3,1,2.4,1,dark)}
 box(base,0,1.215,-3,3.4,.05,.08,'!#5de6e0')
 const beerNight=new T.PointLight(0x7fe9ff,16,18);beerNight.position.set(0,4.2,5.4);scene.add(beerNight)
 const beerPurple=new T.PointLight(0xb18bff,12,16);beerPurple.position.set(-11.5,3.4,8.6);scene.add(beerPurple)
}
let booth=null
function clubFrame(t){nightFrame(t)}
let djRoom=null
function leaveDJ(){
 const r=djRoom;if(!r)return;stopRadio()
 if(r.rec?.state==='recording')r.rec.stop()
 for(let d of r.decks){d.audio.pause();if(d.url)URL.revokeObjectURL(d.url);d.source.disconnect()}
 clearInterval(r.tick);clearInterval(r.automix);r.sum.disconnect();djRoom=null
}
function djMode84(m){
 const r=djRoom;if(!r)return;r.mode=m==='pro'?'pro':'easy'
 const box=$('modal');if(box)box.dataset.mode=r.mode
 document.querySelectorAll('[data-djmode]').forEach(b=>b.classList.toggle('on',b.dataset.djmode===r.mode))
 const hint=$('djHint');if(hint)hint.textContent=r.mode==='easy'?tr('자동 BPM 싱크 · 원버튼 전환 · 핵심 필터','Auto BPM sync · one-button fade · core filter'):tr('EQ · 루프 · 세부 컨트롤','EQ · loop · full controls')
 if(r.mode==='easy'){const [a,b]=r.decks;if(a?.url&&b?.url){b.speed.value=a.speed.value;b.speed.oninput()}}
}
function startDeck73(){if(place===11)return;
 wake();finish();quietBand();leaveDJ()
 popup('JAM DJ',`<div id=djTop><div class=djModes role=group aria-label="DJ mode"><button type=button data-djmode=easy class=on onclick="djMode84('easy')">EASY</button><button type=button data-djmode=pro onclick="djMode84('pro')">PRO</button></div><button type=button id=matchDj class=accent>SYNC</button><button type=button id=mixAuto>AUTO MIX</button><span class=djHint id=djHint></span></div>
 <div id=djDecks></div>
 <div id=djBar><label class=djCross><b>A</b><input id=xfader type=range min=0 max=100 value=50 aria-label="Crossfader"><b>B</b></label><output id=xfaderOut>A 50 · B 50</output><button type=button id=recDJ>● REC</button><button type=button id=padDJ>♫ MPC</button><button type=button id=danceDJ>♫ Dance</button></div>`,'dj')
 $('modal').dataset.mode='easy'
 const sum=ac.createDynamicsCompressor();sum.connect(monitor74(ac))
 const room=djRoom={sum,decks:[],mode:'easy'}
 for(let i=0;i<2;i++){
  let panel=document.createElement('section');panel.className='djDeck';$('djDecks').append(panel)
  panel.innerHTML='<header><b>DECK '+(i?'B':'A')+'</b><select aria-label="Track"><option value="">＋ Tape</option><option value="demo">Berlin 0'+(i+1)+'</option></select></header><canvas width=320 height=64></canvas><div class="row djTransport"><button type=button class=djPlay>▶</button><button type=button class="proOnly djCue">CUE</button><button type=button class="proOnly djHot">HOT</button><button type=button class="proOnly djLoop">LOOP</button><button type=button class="proOnly djKey">KEY 🔒</button><button type=button class="proOnly djSeek">−¼</button><button type=button class="proOnly djSeek">+¼</button></div><div class=djKnobs></div>'
  const select=panel.querySelector('select'),cv=panel.querySelector('canvas'),row=panel.querySelector('.djTransport'),knobs=panel.querySelector('.djKnobs')
  const audio=new Audio(),source=ac.createMediaElementSource(audio),gain=ac.createGain(),out=ac.createGain(),filter=ac.createBiquadFilter()
  const d={audio,source,out,bpm:120,hot:0,panel,select,cv,name:'Berlin 0'+(i+1)};room.decks.push(d)
  let chain=source
  const fmtPct=v=>Math.round(v)+'%',fmtDb=v=>(v>0?'+':'')+Math.round(v*10)/10+' dB'
  function control(label,min,max,value,step,def,fn,opts={}){
   const l=document.createElement('label');l.className='djSl'+(opts.pro?' proOnly':'')+(opts.big?' djBig':'')
   const span=document.createElement('span');span.textContent=label
   const outel=document.createElement('output'),s=document.createElement('input')
   s.type='range';s.min=min;s.max=max;s.step=step;s.value=value;s.setAttribute('aria-label','DECK '+(i?'B':'A')+' '+label)
   const fmt=opts.fmt||(v=>String(v)),show=v=>{outel.textContent=fmt(+v)}
   s.oninput=()=>{fn(+s.value);show(s.value)}
   const reset=()=>{const dv=typeof def==='function'?def():def;s.value=dv;fn(dv);show(dv)}
   s.ondblclick=e=>{e.preventDefault();reset()}
   let tap=null
   s.onpointerup=e=>{const now=performance.now();if(tap&&now-tap.t<340&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<16){tap=null;reset()}else tap={t:now,x:e.clientX,y:e.clientY}}
   show(value);l.append(span,s,outel);knobs.append(l);return s
  }
  const eqs=[]
  for(let [label,hz,type] of [['HI',5200,'highshelf'],['MID',1100,'peaking'],['LO',180,'lowshelf']]){
   let node=ac.createBiquadFilter();node.type=type;node.frequency.value=hz;chain.connect(node);chain=node;eqs.push([label,node])
  }
  chain.connect(filter).connect(gain).connect(out).connect(sum);gain.gain.value=.85
  // Core filter (both modes) + full PRO controls
  const cut=control('CUT',0,100,100,1,100,v=>{filter.frequency.value=100*190**(v/100);goal('filter')},{fmt:fmtPct,big:true})
  const speed=control('BPM',50,210,120,1,()=>d.bpm,v=>{audio.playbackRate=v/d.bpm},{pro:true,fmt:v=>'♩'+Math.round(v)})
  d.speed=speed
  control('GAIN',0,150,85,1,85,v=>gain.gain.value=v/100,{pro:true,fmt:fmtPct})
  for(const [label,node] of eqs)control(label,-15,12,0,.5,0,v=>node.gain.value=v,{pro:true,fmt:fmtDb})
  filter.frequency.value=19000
  let delay=ac.createDelay(),echo=ac.createGain();echo.gain.value=0;delay.delayTime.value=.375;gain.connect(delay).connect(echo).connect(out)
  control('ECHO',0,80,0,1,0,v=>echo.gain.value=v/100,{pro:true,fmt:fmtPct})
  let reverb=ac.createConvolver(),wet=ac.createGain(),ir=ac.createBuffer(1,ac.sampleRate,ac.sampleRate)
  let noise=ir.getChannelData(0);for(let n=0;n<noise.length;n++)noise[n]=(Math.random()-.5)*(1-n/noise.length)**3
  reverb.buffer=ir;wet.gain.value=0;gain.connect(reverb).connect(wet).connect(out)
  control('ROOM',0,80,0,1,0,v=>wet.gain.value=v/100,{pro:true,fmt:fmtPct})
  const play=row.querySelector('.djPlay'),cue=row.querySelector('.djCue'),hot=row.querySelector('.djHot'),loop=row.querySelector('.djLoop'),key=row.querySelector('.djKey'),seeks=row.querySelectorAll('.djSeek')
  play.onclick=()=>{if(!d.url)return toast(tr('곡을 먼저 불러와 줘','Load a track first'));if(audio.paused)audio.play().catch(()=>{});else audio.pause()}
  audio.onplay=audio.onpause=()=>{play.textContent=audio.paused?'▶':'Ⅱ';play.classList.toggle('on',!audio.paused)}
  cue.onclick=()=>{audio.pause();audio.currentTime=d.hot};hot.onclick=()=>d.hot=audio.currentTime
  loop.onclick=e=>{audio.loop=!audio.loop;e.target.classList.toggle('on',audio.loop)}
  audio.preservesPitch=true;key.onclick=e=>{audio.preservesPitch=!audio.preservesPitch;e.target.textContent=audio.preservesPitch?'KEY 🔒':'KEY'}
  seeks.forEach((b,j)=>b.onclick=()=>{if(d.url)audio.currentTime=Math.max(0,audio.currentTime+(j?1:-1)*15/d.bpm)})
  cv.onclick=e=>{if(audio.duration)audio.currentTime=audio.duration*e.offsetX/cv.clientWidth}
  d.draw=()=>{let g=cv.getContext('2d');g.fillStyle='#0b111c';g.fillRect(0,0,320,64);g.fillStyle=i?'#ffb574':'#78e2cb';d.wave?.forEach((h,k)=>g.fillRect(k,32-h,1,2*h));if(d.url){g.fillStyle='white';g.fillRect(320*audio.currentTime/(audio.duration||1),0,2,64)}}
  db(s=>{let q=s.openCursor(null,'prev');q.onsuccess=()=>{if(q.result){select.add(new Option(q.result.value.title,q.result.key));q.result.continue()}}})
  const loadDeck=async(value)=>{
   if(!value||select.dataset.busy)return
   select.dataset.busy='1';select.value=value
   let v
   try{
    if(value==='demo'){
     let l=blank(0)
     for(let j=0;j<128;j++){
      if(j%4===0)l.a.push([13,0,0,1,j/4,.48,1])
      if(j%4===2)l.a.push([15,0,0,1,j/4,.25,1,.6])
      if(j%8===4)l.a.push([14,0,0,1,j/4,.5,1,.65])
      if(j%8===i*2)for(let p of [0,3,7,10])l.a.push([i?2:0,p+[0,-3,-5,2][j>>5],0,1,j/4,1.6,1,.45])
     }
     v={layers:[l],barStart:0,barEnd:8,tempo:120+6*i,fx:{...flat(),vol:.7},jamming:false}
    }else v=await new Promise(ok=>db(s=>{let q=s.get(+value);q.onsuccess=()=>ok(q.result)}))
    const file=await wav(v,null,true)
    if(!file||djRoom!==room)return
    if(d.url)URL.revokeObjectURL(d.url)
    audio.src=d.url=URL.createObjectURL(file);d.bpm=v.tempo;d.speed.value=d.bpm;d.speed.oninput();d.hot=0
    d.name=select.options[select.selectedIndex].text
    const samples=new Int16Array(await file.arrayBuffer(),44)
    d.wave=Array.from({length:320},(_,k)=>{let h=0;for(let j=0;j<60;j++)h=Math.max(h,Math.abs(samples[Math.floor((k+j/60)*samples.length/320)]));return h/1024})
    d.draw()
    if(room.decks.every(a=>a.url)){goal('decks');if(room.mode==='easy'){const [a,b]=room.decks;b.speed.value=a.speed.value;b.speed.oninput()}}
   }catch(e){console.warn('DJ load failed',e)}
   finally{delete select.dataset.busy}
  }
  select.onchange=()=>loadDeck(select.value)
  d.loadDeck=loadDeck
 }
 const [a,b]=room.decks
 room.tick=setInterval(()=>{if(!$('djDecks')||!$('modal').open)return leaveDJ();a.draw();b.draw()},100)
 const cross=()=>{const v=+$('xfader').value,x=v*Math.PI/200;a.out.gain.value=Math.cos(x);b.out.gain.value=Math.sin(x);const o=$('xfaderOut');if(o)o.textContent='A '+(100-v)+' · B '+v}
 const resetCross=()=>{$('xfader').value=50;cross();goal('mix')}
 let xtap=null
 $('xfader').ondblclick=e=>{e.preventDefault();resetCross()}
 $('xfader').onpointerup=e=>{const now=performance.now();if(xtap&&now-xtap.t<340&&Math.hypot(e.clientX-xtap.x,e.clientY-xtap.y)<16){xtap=null;resetCross()}else xtap={t:now,x:e.clientX,y:e.clientY}}
 cross();$('xfader').oninput=()=>{cross();goal('mix')}
 const syncNow=(fromButton)=>{
  if(!a.url||!b.url)return toast(tr('두 곡을 먼저 불러와 줘','Load both tracks first'))
  b.speed.value=a.speed.value;b.speed.oninput()
  if(fromButton){for(const d of room.decks){d.audio.currentTime=0;d.audio.loop=true;d.audio.play().catch(()=>{})}goal('match')}
 }
 $('matchDj').onclick=()=>syncNow(true)
 const sweep=target=>{
  clearInterval(room.automix)
  if(!a.url||!b.url)return toast(tr('두 곡을 먼저 불러와 줘','Load both tracks first'))
  if(room.mode==='easy')syncNow(false)
  for(const d of room.decks)if(d.audio.paused){d.audio.loop=true;d.audio.play().catch(()=>{})}
  const x0=+$('xfader').value,frames=Math.max(30,Math.round((8*60/Math.max(60,+a.speed.value||120))*1000/60))
  let n=0
  room.automix=setInterval(()=>{if(djRoom!==room||!$('xfader')){clearInterval(room.automix);return}n++;const k=Math.min(1,n/frames),v=Math.round(x0+(target-x0)*k);$('xfader').value=v;cross();goal('mix');if(k>=1)clearInterval(room.automix)},60)
 }
 $('mixAuto').onclick=()=>{const cur=+$('xfader').value;sweep(cur<50?100:0)}
 $('padDJ').onclick=()=>sound([idx,0,lo,hi],ac.currentTime,ac,sum,.8,1,true)
 $('danceDJ').onclick=()=>{gesture='dance';closeBox()}
 $('recDJ').onclick=()=>{
  if(room.rec?.state==='recording'){room.rec.stop();return}
  if(!window.MediaRecorder||!room.decks.some(d=>!d.audio.paused))return toast(tr('먼저 데크를 재생해 줘','Play a deck first'))
  const dest=ac.createMediaStreamDestination(),chunks=[];sum.connect(dest)
  const rec=room.rec=new MediaRecorder(dest.stream)
  rec.ondataavailable=e=>chunks.push(e.data)
  rec.onstop=async()=>{
   if(djRoom===room){sum.disconnect(dest);$('recDJ').textContent='● REC'}
   const blob=new Blob(chunks,{type:rec.mimeType})
   if(!blob.size)return
   const track=await ac.decodeAudioData(await blob.arrayBuffer()),id=names.push('DJ SET')-1;buf[id]=track
   const l=blank(id);l.a.push([id,0,0,1,0,track.duration*2,1])
   let v={...state(),title:'DJ SET '+new Date().toLocaleString(),layers:[l],files:{[id]:['DJ SET',track.sampleRate,Array.from({length:track.numberOfChannels},(_,i)=>track.getChannelData(i))]},idx:id,barStart:0,barEnd:Math.min(40,Math.ceil(track.duration/2)),tempo:120,sel:0,ni:0,jamming:false,fx:{...flat(),vol:.85}}
   db(s=>{let q=s.put(v,Date.now());q.transaction.oncomplete=()=>{goal('set');toast('✓ DJ SET')}})
  }
  rec.start();$('recDJ').textContent='■ STOP';setTimeout(()=>{if(rec.state==='recording')rec.stop()},79000)
 }
 // Booth opens with Berlin 01 · 02 already loaded so you can play and mix right away
 ;(async()=>{await a.loadDeck('demo');if(djRoom!==room)return;await b.loadDeck('demo')})().catch(()=>{})
}
