const pluginList={
 eq:['Curve EQ','음색과 주파수 조절','Shape the tone and frequencies'],
 comp:['Compressor','큰 소리와 작은 소리의 차이 줄이기','Even out loud and quiet sounds'],
 hall:['Reverb','방이나 홀의 잔향 더하기','Add space and depth'],
 echo:['Delay','메아리처럼 반복하기','Add repeating echoes'],
 drive:['Saturation','따뜻하고 두꺼운 질감','Add warmth and weight'],
 trim:['Gain','소리 크기 맞추기','Adjust the level']
}
const parameters={
 comp:[['Threshold',-60,0,1,-20],['Ratio',1,20,.5,3],['Attack ms',1,150,1,12],['Release ms',10,900,10,180]],
 hall:[['Mix %',0,100,1,18],['Decay s',.25,4,.25,1.5]],
 echo:[['Mix %',0,90,1,16],['Time ms',40,1500,5,330],['Feedback %',0,76,1,22]],
 drive:[['Drive',1,10,.1,2],['Mix %',0,100,1,30]],trim:[['Gain dB',-24,12,.5,0]]
}
const bandColors=['#ff7961','#c69aff','#8ee5b2','#64c4ff']
function unit(type){
 return type==='eq'?{type,bands:[100,350,3000,9500].map((f,j)=>({f,g:0,q:1,kind:['lowshelf','peaking','peaking','highshelf'][j]})),gain:0}:{type,v:parameters[type].map(p=>p[4])}
}
function program(ctx,input,dest){
 let prev=[],parts=[],meter=ctx.createAnalyser(),curOpts={sync:true,pingpong:false},sig=''
 meter.fftSize=4096;meter.smoothingTimeConstant=.74;meter.connect(dest)
 const echoBeats=[2,1,.75,.5,.375,.25,.1875,.125]
 function delaySeconds(v){
  const ms=v[1]/1000
  if(!curOpts.sync)return ms
  const b=B()||.5
  let best=echoBeats[0]
  for(const q of echoBeats)if(Math.abs(q*b-ms)<Math.abs(best*b-ms))best=q
  return best*b
 }
 function node(p,pingpong){
 const first=ctx.createGain(),last=ctx.createGain(),v=p.v
 let adjust,filters=[]
 if(p.type==='eq'){
 let wire=first
 for(let b of p.bands){let n=ctx.createBiquadFilter();wire.connect(n);wire=n;filters.push(n)}
 wire.connect(last)
 adjust=()=>{p.bands.forEach((b,j)=>{let n=filters[j];n.type=b.kind;n.frequency.value=b.f;n.Q.value=b.q;n.gain.value=b.g});last.gain.value=10**(p.gain/20)}
 }else if(p.type==='comp'){
 let c=ctx.createDynamicsCompressor();first.connect(c).connect(last)
 adjust=()=>{c.threshold.value=v[0];c.ratio.value=v[1];c.attack.value=v[2]/1000;c.release.value=v[3]/1000}
 }else if(p.type==='trim'){first.connect(last);adjust=()=>last.gain.value=10**(v[0]/20)}
 else{
 const wet=ctx.createGain(),dry=ctx.createGain()
 first.connect(dry).connect(last);wet.connect(last)
 let change
 if(p.type==='hall'){
 const rev=ctx.createConvolver();first.connect(rev).connect(wet);let old
 change=()=>{if(old===v[1])return;old=v[1];let ir=ctx.createBuffer(2,Math.floor(ctx.sampleRate*old),ctx.sampleRate)
 for(let k=0;k<2;k++){let ch=ir.getChannelData(k);for(let i=0;i<ch.length;i++)ch[i]=(Math.random()*2-1)*(1-i/ch.length)**3}
 rev.buffer=ir}
 }else if(p.type==='echo'){
  if(pingpong){
   const dL=ctx.createDelay(2),dR=ctx.createDelay(2),f=ctx.createGain(),pL=ctx.createStereoPanner(),pR=ctx.createStereoPanner()
   pL.pan.value=-.85;pR.pan.value=.85
   first.connect(dL);dL.connect(pL).connect(wet);dL.connect(dR);dR.connect(pR).connect(wet);dR.connect(f).connect(dL)
   change=()=>{const t=delaySeconds(v);dL.delayTime.value=t;dR.delayTime.value=t;f.gain.value=Math.min(.8,v[2]/100)}
  }else{
   let d=ctx.createDelay(2),f=ctx.createGain();first.connect(d).connect(wet);d.connect(f).connect(d)
   change=()=>{d.delayTime.value=delaySeconds(v);f.gain.value=v[2]/100}
  }
 }else{
 let sh=ctx.createWaveShaper();first.connect(sh).connect(wet)
 change=()=>{sh.curve=Float32Array.from({length:2049},(_,i)=>Math.tanh((i/1024-1)*v[0])/Math.sqrt(v[0]))}
 }
 adjust=()=>{change();wet.gain.value=v[p.type==='drive'?1:0]/100;dry.gain.value=1-wet.gain.value}
 }
 return {first,last,filters,adjust}
 }
 function update(list=[],opts={}){
 const pp=!!opts.pingpong
 curOpts={sync:opts.sync??true,pingpong:pp}
 const live=list.filter(x=>!x.off),nextSig=pp?'a':'b'
 if(!meter.ready||sig!==nextSig||prev.length!==live.length||live.some((p,i)=>p!==prev[i])){
 sig=nextSig;meter.ready=true;input.disconnect();parts.forEach(n=>n.last.disconnect())
 let tail=input;prev=live;parts=live.map(p=>node(p,pp))
 parts.forEach(n=>{tail.connect(n.first);tail=n.last});tail.connect(meter)
 }
 parts.forEach(n=>n.adjust())
 }
 return {update,meter}
}
function insertPanel(which,focus=-1){
 wake()
 let voice=which===-2,mix=which===-1,layer=layers[which]
 const config=voice?micFx:mix?fx:(layer.insert??=flat()),list=config.plugins??=[]
 if(layer)trackBus(layer,ac,master)
 const engine=voice?mic?.strip:mix?rack:chains.get(layer)
 function refresh(){if(mix)rack.sync();else engine?.update();if(!voice)persistSong()}
 function edit(fn,j){if(!voice)snapshot();fn();refresh();insertPanel(which,j)}
 const title=mix?'MASTER':voice?'MIC':layer.dr||names[layer.i]
 popup('INSERT · '+title,`<div class=plug><div class=row><button id=plugAdd>＋ ${tr('플러그인','Add effect')}</button>${voice?'':'<button id=aud onclick="toggle()">▶</button>'}<button id=plugBack>${tr('완료','Done')}</button></div><div id=chain></div><div id=moduleBox></div></div>`)
 if(!voice)mountInsertKeys(which)
 if(!voice){let b=document.createElement('button');b.textContent=tr('소리 듣기','Audition');b.onclick=()=>hearFx(which);$('plugBack').before(b)}
 sync()
 $('plugBack').onclick=()=>voice?micPanel():layer||$('deskPane')?tracks():closeBox()
 let box=$('moduleBox')
 const button=(el,t,fn,on=false)=>{let b=document.createElement('button');b.textContent=t;b.onclick=fn;if(on)b.className='on';el.append(b);return b}
 const presets=document.createElement('div');presets.className='row';$('chain').before(presets)
 // FX menu toggles: lock echoes to the song tempo / alternate them left-right
 const syncRow=document.createElement('div');syncRow.className='row fxFlags83';
 const flagBtns=[]
 for(const [key,label,def] of [['sync',tr('BPM 싱크','BPM sync'),true],['pingpong',tr('핑퐁 딜레이','Ping-pong delay'),false]]){
  const b=document.createElement('button');b.type='button';b.textContent=label
  const on=config[key]===undefined?def:!!config[key]
  b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))
  b.onclick=()=>edit(()=>config[key]=!(config[key]===undefined?def:!!config[key]),focus)
  flagBtns.push(b);syncRow.append(b)
 }
 $('chain').before(syncRow)
 const storeKey=slot+'insertBank',bank=get(storeKey)||[],choices=document.createElement('select')
 choices.setAttribute('aria-label',tr('프리셋','Preset'))
 choices.add(new Option(tr('내 프리셋','My presets'),''))
 bank.forEach((p,i)=>choices.add(new Option(p.name,String(i))))
 presets.append(choices)
 function saveBank(){try{localStorage[storeKey]=JSON.stringify(bank);insertPanel(which)}catch{toast('Storage error')}}
 button(presets,tr('프리셋 저장','Save preset'),async()=>{
 const name=(await input97(tr('프리셋 이름','Preset name')))?.trim().slice(0,40);if(!name)return
 let i=bank.findIndex(p=>p.name===name)
 if(i>=0&&!await ask97(tr('덮어쓸까?','Replace preset?')))return
 const data=copy(config);delete data.vol
 bank[i<0?bank.length:i]={name,data};saveBank()
 })
 choices.onchange=()=>{loadBtn.disabled=delBtn.disabled=!choices.value}
 const loadBtn=button(presets,tr('불러오기','Load'),()=>{let p=bank[+choices.value];if(p)edit(()=>Object.assign(config,flat(),{plugins:[],sendA:0,sendB:0,bypassA:false,bypassB:false},copy(p.data)),-1)})
 const delBtn=button(presets,tr('삭제','Delete'),async()=>{if(await ask97(tr('프리셋 삭제?','Delete preset?'))){bank.splice(+choices.value,1);saveBank()}})
 choices.onchange()
 list.forEach((p,j)=>button($('chain'),(j+1)+' · '+pluginList[p.type][0]+(p.off?' ○':''),()=>insertPanel(which,j),j===focus))
 function libraryView(){
 box.innerHTML='<p>'+tr('원하는 소리부터 골라 봐. 설정은 나중에 바꿀 수 있어.','Pick a sound. You can fine-tune it later.')+'</p><div class=row id=recipes></div><input id=searchFX placeholder="'+tr('효과 검색 · EQ, 잔향, 딜레이','Search effects')+'"><div id=catalog></div>'
 function add(p){if(list.length>=8)return notice97(tr('한 채널에 최대 8개야.','Up to 8 per channel.'));edit(()=>list.push(p),list.length);if(!voice&&!running)hearFx(which)}
 for(let [k,e,i] of [['목소리 또렷하게','Clear vocal',0],['먹먹함 줄이기','Less mud',1],['부드러운 고음','Soft highs',2],['작은 방','Small room',3]]){
 button($('recipes'),tr(k,e),()=>{let p=unit(i===3?'hall':'eq');if(i===3)p.v=[12,.75];else if(i===0){p.bands[0].kind='highpass';p.bands[0].f=78;p.bands[2].g=2.5;p.bands[1].g=-2}else if(i===1){p.bands[1].f=285;p.bands[1].g=-3.5}else{p.bands[3].f=6200;p.bands[3].g=-4}add(p)})
 }
 for(let [type,[name,k,e]] of Object.entries(pluginList)){
 let b=button($('catalog'),name+'　'+tr(k,e),()=>add(unit(type)));b.dataset.match=(name+k+e+({eq:'이큐 필터',comp:'컴프레서',hall:'리버브',echo:'딜레이',drive:'새츄레이션',trim:'게인'}[type])).toLowerCase()
 }
 $('searchFX').oninput=e=>{for(let b of $('catalog').children)b.hidden=!b.dataset.match.includes(e.target.value.trim().toLowerCase())}
 }
 $('plugAdd').onclick=libraryView
 if(!list[focus])return libraryView()
 let p=list[focus]
 box.innerHTML='<div class=row id=moduleTools></div><div id=panelFX></div>'
 let tools=$('moduleTools'),parent=$('panelFX')
 button(tools,p.off?tr('효과 켜기','Enable'):tr('원음 비교','Bypass'),()=>edit(()=>p.off=!p.off,focus),p.off)
 for(let d of [-1,1])if(list[focus+d])button(tools,d===1?'→':'←',()=>edit(()=>list.splice(focus+d,0,...list.splice(focus,1)),focus+d))
 button(tools,tr('초기화','Reset'),()=>edit(()=>list[focus]=unit(p.type),focus))
 button(tools,tr('제거','Remove'),()=>edit(()=>list.splice(focus,1),focus-1))
 function slider(root,name,min,max,step,obj,key,log=false){
 const line=document.createElement('label');line.innerHTML='<span>'+name+'</span><input type=range><b></b>'
 const bar=line.children[1];Object.assign(bar,{min:log?Math.log(min):min,max:log?Math.log(max):max,step:log?.001:step})
 function display(){bar.value=log?Math.log(obj[key]):obj[key];line.lastChild.textContent=+obj[key].toFixed(2)}
 bar.onpointerdown=()=>{if(!voice)snapshot()};bar.oninput=()=>{obj[key]=log?Math.round(Math.exp(+bar.value)):+bar.value;display();refresh()};display();root.append(line);return display
 }
 if(p.type==='eq'){
 const hint=document.createElement('small')
 hint.textContent=tr('왼쪽은 저음 · 오른쪽은 고음 · 점을 위로 끌면 강조','Bass on left · Treble on right · Drag up to boost')
 parent.before(hint)}
 if(p.type!=='eq'){let [,k,e]=pluginList[p.type];parent.textContent=tr(k,e);parameters[p.type].forEach(([name,min,max,step],j)=>slider(parent,name,min,max,step,p.v,j));return}
 parent.innerHTML='<canvas id=eqGraph></canvas><div class=row id=bandList></div><div id=bandEdit></div><small>'+tr('왼쪽은 저음, 오른쪽은 고음이야. 점을 위로 끌면 커지고 아래로 끌면 작아져. Q를 높이면 좁은 구간만 바뀌어. Cut은 좌우로 움직여.','Drag left/right for frequency and up/down for gain. Higher Q targets a narrower range.')+'</small>'
 const graph=$('eqGraph'),g=graph.getContext('2d'),meter=engine?.program?.meter,fft=new Uint8Array(2048)
 const filters=p.bands.map(()=>ac.createBiquadFilter()),freq=Float32Array.from({length:360},(_,j)=>20*1000**(j/359)),mag=new Float32Array(360),phase=new Float32Array(360)
 let selected=0,drag=false,displays=[],w,h
 const X=f=>18+(w-36)*Math.log(f/20)/Math.log(1000),Y=g=>16+(h-42)*(.5-g/36)
 function bands(){
 $('bandList').replaceChildren();let ed=$('bandEdit');ed.replaceChildren()
 p.bands.forEach((b,j)=>button($('bandList'),'● '+(j+1),()=>{selected=j;bands()},selected===j).style.borderColor=bandColors[j])
 let b=p.bands[selected],type=document.createElement('select')
 for(let [k,n] of Object.entries({highpass:'Low Cut',lowshelf:'Low Shelf',peaking:'Peak',highshelf:'High Shelf',lowpass:'High Cut'}))type.add(new Option(n,k,false,k===b.kind))
 type.onchange=()=>{b.kind=type.value;bands();refresh()};$('bandList').append(type)
 displays=[slider(ed,'Hz',20,20000,1,b,'f',true),slider(ed,'Q',.15,12,.05,b,'q')]
 if(!b.kind.endsWith('pass'))displays.push(slider(ed,'Gain dB',-18,18,.1,b,'g'))
 displays.push(slider(ed,'Out dB',-12,12,.1,p,'gain'))
 }
 function draw(){
 if(!graph.isConnected||!$('modal').open)return
 w=graph.clientWidth;h=graph.clientHeight;graph.width=2*w;graph.height=2*h;g.scale(2,2)
 if(meter)meter.getByteFrequencyData(fft)
 let curve=new Float32Array(360).fill(p.gain)
 filters.forEach((n,j)=>{let b=p.bands[j];n.type=b.kind;n.frequency.value=b.f;n.Q.value=b.q;n.gain.value=b.g;n.getFrequencyResponse(freq,mag,phase);mag.forEach((v,k)=>curve[k]+=20*Math.log10(Math.max(.00001,v)))})
 g.fillStyle='#71bbe43f';for(let j=0;j<360;j++){let v=(fft[Math.round(freq[j]*4096/ac.sampleRate)]||0)/255;g.fillRect(X(freq[j]),h-25,2,-v*(h-42))}
 g.strokeStyle='#d4e3ff25';g.fillStyle='#b7c6da';g.font='10px sans-serif'
 for(let f of [20,50,100,200,500,1000,2000,5000,10000,20000]){g.fillRect(X(f),h-25,1,3);g.fillText(f<1000?f:f/1000+'k',X(f)-6,h-7);g.beginPath();g.moveTo(X(f),10);g.lineTo(X(f),h-26);g.stroke()}
 for(let db=-18;db<=18;db+=6){g.fillText(db,0,Y(db));g.fillRect(18,Y(db),w-36,db===0?1:.25)}
 g.strokeStyle=p.off?'#999':'#ffda96';g.lineWidth=2;g.beginPath();curve.forEach((v,k)=>g.lineTo(X(freq[k]),Y(clamp(v,-18,18))));g.stroke()
 p.bands.forEach((b,j)=>{let x=X(b.f),y=Y(b.kind.endsWith('pass')?0:b.g);g.fillStyle=bandColors[j];g.beginPath();g.arc(x,y,selected===j?10:8,0,Math.PI*2);g.fill();g.fillStyle='#111';g.fillText(j+1,x-3,y+3)})
 setTimeout(draw,55)
 }
 graph.onpointerdown=e=>{if(!voice)snapshot();let r=graph.getBoundingClientRect();let dist=p.bands.map(b=>Math.hypot(X(b.f)-e.clientX+r.left,Y(b.kind.endsWith('pass')?0:b.g)-e.clientY+r.top));selected=dist.indexOf(Math.min(...dist));bands();drag=true;graph.setPointerCapture(e.pointerId)}
 graph.onpointermove=e=>{if(!drag)return;let r=graph.getBoundingClientRect(),b=p.bands[selected];b.f=Math.round(20*1000**clamp((e.clientX-r.left-18)/(w-36),0,1));if(!b.kind.endsWith('pass'))b.g=Math.round(360*(.5-clamp((e.clientY-r.top-16)/(h-42),0,1)))/10;displays.forEach(d=>d());refresh()}
 graph.onlostpointercapture=()=>drag=false;bands();draw()
}
function hearFx(index){
 wake()
 const l=layers[index],sample=l?.a[0]||[l?.i??idx,0,0,1,0,1,1]
 sound(sample,ac.currentTime+.02,ac,l?trackBus(l,ac,master):master,.8,1.8)
}
function mountInsertKeys(index,container){
 const root=document.createElement('div'),l=layers[index]
 root.id='insertKeys'
 ;(container||document.querySelector('.plug')).append(root)
 const split=innerWidth<650
 let lines=Array.from({length:split?2:1},()=>{let line=document.createElement('div');root.append(line);return line})
 let white=0
 for(let n=0;n<27;n++){
 const b=document.createElement('button'),label=notation(n+oct*12),upper=split&&n>=14
 b.textContent=split||matchMedia("(pointer:coarse)").matches?label:keyRows[n];b.title=label+(n%12===0?' · B♯'+(3+oct+Math.floor(n/12)):n%12===5?' · E♯'+(4+oct+Math.floor(n/12)):'');b.dataset.key=n
 if(label.includes('#')){
 b.className='sharp';b.style.left=(100*(white-(upper?8:0))-(split&&n===13?62:31))/(split?8:16)+'%'
 }else white++
 lines[+upper].append(b)
 }
 root.play=(n,id)=>{
 let b=root.querySelector('[data-key="'+n+'"]');if(!b||held[id]===b)return
 wake();lift(id)
 let sample=container?idx:l?.vocal?0:(l?.i??idx),ev=[sample,n+oct*12,l?0:lo,l?1:hi,0,.5,l?1:rate]
 const bus=l?trackBus(l,ac,master):master
 const src=sound(ev,ac.currentTime,ac,bus,l?.vol??1)
 if(container){captureNote(ev,ac.currentTime);if(playing)played(n,ev)}held[id]=b;activeNotes[id]={ev,now:ac.currentTime,src};b.classList.add('active');light84()
 }
 root.onpointerdown=e=>{let k=e.target.dataset.key;if(k==null)return;e.preventDefault();root.setPointerCapture(e.pointerId);root.play(+k,'fx'+e.pointerId)}
 root.onpointermove=e=>{if(!root.hasPointerCapture(e.pointerId))return;let k=document.elementFromPoint(e.clientX,e.clientY)?.dataset.key;if(k!=null)root.play(+k,'fx'+e.pointerId)}
 root.onlostpointercapture=e=>lift('fx'+e.pointerId)
}
