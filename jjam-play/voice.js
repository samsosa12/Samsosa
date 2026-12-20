const chains=new WeakMap(),flat=()=>({low:0,mid:0,high:0,verb:0,echo:0,comp:0})
function strip(ctx,dest,c,privateMic=false){
 let bus=ctx.createGain(),nodes=[]
 for(let [type,f] of [['lowshelf',160],['peaking',1150],['highshelf',4800]]){
 let n=ctx.createBiquadFilter();n.type=type;n.frequency.value=f;nodes.push(n)
 }
 let out=ctx.createGain(),dry=ctx.createGain(),wc=ctx.createGain(),comp=ctx.createDynamicsCompressor(),rv=ctx.createGain(),wet=ctx.createGain(),delay=ctx.createDelay(2)
 comp.threshold.value=-20;comp.ratio.value=4;comp.attack.value=.008
 const processing=program(ctx,bus,nodes[0]);nodes[0].connect(nodes[1]).connect(nodes[2]).connect(dry).connect(out)
 nodes[2].connect(comp).connect(wc).connect(out)
 nodes[2].connect(delay).connect(wet).connect(out)
 let rev
 let sum=privateMic?ctx.createGain():dest
 out.connect(sum);if(privateMic)sum.connect(dest)
 let sends

 function update(){
 processing.update(c.plugins,c);if(c.sendA||c.sendB||sends){
 const a=aux(ctx,sum,privateMic?c:fx)
 if(!sends){sends=[ctx.createGain(),ctx.createGain()];sends.forEach((n,j)=>{n.gain.value=0;out.connect(n).connect(j?a.delay:a.room)})}
 sends[0].gain.setTargetAtTime(c.bypassA?0:c.sendA||0,ctx.currentTime,.008)
 sends[1].gain.setTargetAtTime(c.bypassB?0:c.sendB||0,ctx.currentTime,.008)
 }
 nodes.forEach((n,j)=>n.gain.value=c[['low','mid','high'][j]]||0)
 dry.gain.value=c.comp?0:1;wc.gain.value=c.comp?1:0
 if(c.verb&&!rev){
 rev=ctx.createConvolver()
 let b=ctx.createBuffer(1,Math.floor(ctx.sampleRate*1.2),ctx.sampleRate),a=b.getChannelData(0)
 for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*(1-i/a.length)**3
 rev.buffer=b;nodes[2].connect(rev).connect(rv).connect(out)}
 rv.gain.value=c.verb||0;delay.delayTime.value=B()*.75;wet.gain.value=c.echo||0
 }
 update();return {bus,out:sum,update,program:processing}
}
function trackBus(l,ctx,dest){
 l.insert??=flat()
 let cached=chains.get(l)
 if(!cached||cached.dest!==dest){const pan=ctx.createStereoPanner();pan.pan.value=l.pan||0;pan.connect(dest);cached={...strip(ctx,pan,l.insert),dest,pan};chains.set(l,cached)}
 if(l.insert.sendA||l.insert.sendB)aux(ctx,cached.pan,fx)
 return cached.bus
}
let mic=null,monitor=false,broadcast=false,recorder=null,micFx=flat(),tuneAmount=0,acquiring=false
function voiceFlag(){return broadcast&&mic&&!soloOrbit()?mic.sid:''}
let inputId='',latencyFix=0
function micPanel(){
 const t=tr
 popup(t('마이크 트랙 · ','Mic track · ')+(mic?'ON':'OFF'),`<p>${t('마이크 켜기 → 보컬 녹음 → 정지하면 새 트랙이 생겨. 음성 대화는 별도야. 모니터링은 이어폰을 먼저 연결해 줘.','Enable mic → Record → Stop to add a new track. Sharing is separate. Connect headphones before monitoring.')}</p>
 ${channelPicker()}${mic?audioScope():''}<div class=row><button id=micPower class=accent onclick="powerMic()">${mic?t('마이크 끄기','Mic off'):t('마이크 켜기','Enable mic')}</button>
 <button onclick="insertPanel(-2)">INSERT</button><button onclick="sendPanel(-2)">SEND</button><button class="subBack15" onclick="tracks()" aria-label="${t('뒤로','Back')}" title="${t('뒤로','Back')}">‹</button></div>
 <p id=micStatus></p><select id=micDevice ${mic?'disabled':''}><option value="">Default mic</option></select><label>Offset ms <input type=number min=-200 max=500 value=${latencyFix} onchange="latencyFix=clamp(+this.value||0,-200,500)"></label>
 ${mic?`<div class=row><button onclick="toggleMonitor()" class="${monitor?'on':''}">${t('이어폰 모니터','Monitor')} ${monitor?'ON':'OFF'}</button>
 <button onclick="micRecord()" class="${recorder?'on':''}">${recorder?t('정지 · 트랙 추가','Stop & add track'):t('● 보컬 녹음','● Record vocal')}</button></div>
 <label>Pitch Assist <input type=range min=0 max=1 step=.05 value="${tuneAmount}" ${mic.pitch?'':'disabled'} oninput="tuneAmount=+this.value;mic.pitch.port.postMessage(tuneAmount);this.nextSibling.textContent=Math.round(tuneAmount*100)+'%'"><b>${Math.round(tuneAmount*100)}%</b></label>
 <small>${t('단일 목소리 반음 보정 · 실험 기능. 녹음은 최대 2분, 내 테이프에서 저장.','Experimental chromatic tuning for one voice. Record up to 2 min, then save in Tapes.')}</small>
 <p><button ${soloOrbit()?'disabled':''} onclick="shareVoice()" class="${broadcast?'on':''}">${t('근처 음성 대화','Nearby voice')} ${broadcast?'ON':'OFF'}</button> <span id=voiceCount></span></p>
 <small>${t('서로 켠 사람끼리만 음성이 전달돼. 주변 플레이어와 직접 연결되며 IP 주소가 상대에게 보일 수 있어.','Both players must opt in. Direct connections may disclose your IP address to nearby players.')}</small>`:''}`)
 const input=$('micDevice');input.onchange=()=>inputId=input.value
 navigator.mediaDevices?.enumerateDevices?.().then(devices=>{for(let d of devices)if(d.kind==='audioinput'&&d.deviceId)input.add(new Option(d.label||'MIC '+input.length,d.deviceId));input.value=inputId}).catch(()=>{})
 micBadge()
}
let localSpeaker='',speakerTimer
const fullMic=document.createElement('button')
fullMic.id='fullMic';fullMic.onclick=micPanel;fullMic.hidden=true
$('gear').prepend(fullMic)
function inputBadge(){scopeTick();
 const active=!!mic&&mic.speaks()
 localSpeaker=mic?(active?'🔊':'🔈'):''
 let label=mic?localSpeaker+' '+(broadcast?'LIVE':recorder?'REC':'MIC ON'):'MIC OFF'
 for(const el of [$('micbtn'),fullMic])if(el.textContent!==label)el.textContent=label
 fullMic.hidden=!mic
 const status=$('micStatus')
 if(mic&&status){
 const message=localSpeaker+' '+(active?tr('소리 감지','Sound detected'):tr('입력 대기','Listening'))+' · '+(broadcast?tr('근처 대화 켜짐','Nearby voice on'):tr('내 기기에서만 사용 중','Local only'))
 if(status.textContent!==message)status.textContent=message
 }
}
function micBadge(){
 if(mic&&!speakerTimer)speakerTimer=setInterval(inputBadge,65)
 if(!mic){clearInterval(speakerTimer);speakerTimer=null}
 inputBadge()
 $('micbtn').classList.toggle('hot',!!mic)
 if($('voiceCount'))$('voiceCount').textContent=tr('연결 ','Connected ')+[...links.values()].filter(x=>x.pc.connectionState==='connected').length
}
let micGen=0
async function powerMic(desk=false){
 if(mic){closeVoice();desk?tracks():micPanel();return}
 if(acquiring)return
 acquiring=true;let stream,gen=++micGen
 try{
 wake();stream=await navigator.mediaDevices.getUserMedia({audio:{deviceId:inputId?{exact:inputId}:undefined,channelCount:{ideal:micChannels},echoCancellation:true,noiseSuppression:true,autoGainControl:false},video:false})
 let src=ac.createMediaStreamSource(stream),dest=ac.createMediaStreamDestination(),chain=strip(ac,dest,micFx,true),pitch
 if(micChannels===1)try{await ac.audioWorklet.addModule('./pitch.js');pitch=new AudioWorkletNode(ac,'pitch-assist',{outputChannelCount:[1]});pitch.port.postMessage(tuneAmount)}catch{}
 if(gen!==micGen||document.hidden||!$('micPower')&&!$('deskBody')){stream.getTracks().forEach(x=>x.stop());return}
 if(pitch)src.connect(pitch).connect(chain.bus);else src.connect(chain.bus)
 const an=ac.createAnalyser();an.fftSize=1024;chain.out.connect(an)
 mic={an,samples:new Float32Array(1024),speaks:levelTap(src),src,stream,dest,strip:chain,pitch,sid:newId().slice(0,16)}
 stream.getAudioTracks()[0].onended=closeVoice;micBadge();desk?tracks():micPanel()
 }catch{stream?.getTracks().forEach(x=>x.stop());if($('micStatus'))$('micStatus').textContent=tr('브라우저 마이크 권한과 입력 장치를 확인해 줘.','Check browser permission and audio input.')}
 finally{acquiring=false}
}
async function toggleMonitor(desk=false){
 if(!mic)return toast(tr('Mic ON을 먼저 눌러 줘','Turn Mic on first'))
 if(monitor)mic.strip.out.disconnect(destination(ac))
 else{if(!await ask97(tr('이어폰을 연결했어? 스피커에서는 소리가 울릴 수 있어.','Headphones connected? Speakers may cause feedback.')))return;if(!mic)return;mic.strip.out.connect(destination(ac))}
 monitor=!monitor;desk?tracks():micPanel()
}
function closeVoice(){
 micGen++;stopLinks();broadcast=monitor=false
 if(recorder?.state==='recording')recorder.stop()
 if(mic){mic.src.disconnect();mic.pitch?.disconnect();mic.strip.out.disconnect();for(let s of [mic.stream,mic.dest.stream])s.getTracks().forEach(t=>t.stop());mic=null}
 micBadge()
 if($('micPower'))micPanel()
}
function micRecord(){
 if(!mic)return
 if(recorder){if(recorder.state==='recording')recorder.stop();return}
 try{
 const rec=new MediaRecorder(new MediaStream(mic.stream.getAudioTracks().slice(0,1))),chunks=[],startBar=barStart,spb=B()
 recorder=rec;rec.since=performance.now();let channels=recordLane?.channels||micChannels,requested=recordLane
 rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
 rec.onstop=async()=>{
  if(rec.quiet84)monitor74(ac).gain.setTargetAtTime(volume74(),ac.currentTime,.015)
  clearTimeout(limit);recorder=null;recordLane=null;finish();micBadge()
  try{
   let b=await ac.decodeAudioData(await new Blob(chunks,{type:rec.mimeType}).arrayBuffer())
   if(channels===1&&b.numberOfChannels>1){let mono=ac.createBuffer(1,b.length,b.sampleRate);let m=mono.getChannelData(0);for(let ch=0;ch<b.numberOfChannels;ch++){let src=b.getChannelData(ch);for(let n=0;n<m.length;n++)m[n]+=src[n]/b.numberOfChannels}b=mono}
   const crop=Math.round(Math.max(0,rec.skip+latencyFix*.001)*b.sampleRate)
   if(crop>=b.length){toast(tr('카운트인 후 녹음해 줘','Wait for count-in'));return}
   let dry=ac.createBuffer(b.numberOfChannels,b.length-crop,b.sampleRate)
   for(let i=0;i<b.numberOfChannels;i++)dry.copyToChannel(b.getChannelData(i).subarray(crop),i)
   b=dry
   const id=names.length;names.push((b.numberOfChannels===1?'Mono':'Stereo')+' · Vocal '+new Date().toLocaleTimeString());buf[id]=b
   finish();snapshot();let l=layers.includes(requested)?requested:blank(id);l.vocal=true
   stashPass(l);l.i=id;delete l.original;delete l.pitchData;delete l.correction
   const size=takeMode?N()*spb:b.duration
   for(let t=0;t<b.duration-.02;t+=size){
    if(t)stashPass(l)
    const end=Math.min(b.duration,t+size)
    l.a.push([id,0,t/b.duration,end/b.duration,4*startBar,Math.min(512-4*startBar,(end-t)/spb),1,1,false,blockId(l,4*startBar,Math.min(512,4*startBar+(end-t)/spb))])
   }
   goal('vocal');sel=layers.includes(l)?layers.indexOf(l):layers.push(l)-1;ni=0;armed=-1;if(!takeMode)barEnd=Math.min(128,Math.max(barEnd,startBar+Math.ceil(b.duration/spb/4)))
   if($('modal').open&&($('micPower')||$('deskBody'))){tracks();start()}else toast(tr('보컬 트랙 추가 · 테이프에 저장해 줘','Vocal added · Save in Tapes'))
  }catch{if($('micPower'))micPanel();notice97(tr('녹음 파일을 읽을 수 없어.','Cannot decode recording.'))}
 }
 finish();rec.start();if(prefs.quietMic84){rec.quiet84=true;monitor74(ac).gain.setTargetAtTime(0,ac.currentTime,.01)}const began=ac.currentTime;running=true;recording=false;step=-16;origin=began+(linked?barWait():.085)+4*B();rec.skip=origin-began;timer=setInterval(pump,20);pump();sync()
 const limit=setTimeout(()=>{if(rec.state==='recording')rec.stop()},120000)
 micBadge();if($('deskBody'))tracks();else micPanel()
 }catch{recorder=recordLane=null;toast('REC unavailable');if($('micStatus'))$('micStatus').textContent=tr('녹음을 지원하지 않는 브라우저야.','Recording unavailable.')}
}
window.addEventListener('pagehide',closeVoice)
const links=new Map()
function endLink(id){let a=links.get(id);if(!a)return;links.delete(id);a.pc.close();a.source?.disconnect();a.vol?.disconnect();if(a.audio)a.audio.srcObject=null}
function stopLinks(){for(let id of links.keys())endLink(id)}
async function shareVoice(){
 if(!mic||soloOrbit())return
 if(!broadcast&&!await ask97(tr('근처에서 음성 대화를 켠 사람에게 가공된 목소리를 보낼까? 연결 시 Cloudflare STUN을 사용해.','Send processed audio to nearby voice participants? Uses Cloudflare STUN.')))return
 if(!mic||soloOrbit())return
 broadcast=!broadcast;stopLinks();mic.sid=newId().slice(0,16);micPanel()
}
async function signalTo(id,a,sdp){
 const pc=a.pc
 await pc.setLocalDescription(sdp)
 if(pc.iceGatheringState!=='complete')await new Promise(done=>{let wait=setTimeout(done,3000);pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(wait);done()}}})
 if(links.get(id)!==a||!voiceFlag())return
 await api('signal',{to:id,signal:{from:mic.sid,to:a.sid,token:a.token,sdp:pc.localDescription}})
}
function makeLink(id,sid,token){
 const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]}),a={pc,sid,token,since:Date.now(),lastSeen:Date.now()}
 links.set(id,a)
 pc.ontrack=e=>{
 if(links.get(id)!==a)return
 let stream=new MediaStream([e.track])
 a.audio=new Audio();a.audio.muted=true;a.audio.srcObject=stream;a.audio.play().catch(()=>{})
 a.source=ac.createMediaStreamSource(stream);a.speaks=levelTap(a.source);a.vol=ac.createGain();a.vol.gain.value=0;a.source.connect(a.vol).connect(destination(ac))
 }
 pc.onconnectionstatechange=micBadge
 pc.addTrack(mic.dest.stream.getAudioTracks()[0],mic.dest.stream)
 return a
}
function voiceUpdate(r){
 if(!voiceFlag()){stopLinks();return}
 const nearIds=[...peers].filter(([id,a])=>!blocked83(id,2)&&a.voice&&distance(a)<9).sort((a,b)=>distance(a[1])-distance(b[1])).slice(0,4).map(x=>x[0])
 for(const [id,a] of links){
 let other=peers.get(id)
 a.lastSeen=Date.now()
 if(!nearIds.includes(id)||a.sid!==other.voice||a.pc.connectionState==='failed'||(a.pc.connectionState!=='connected'&&Date.now()-a.since>16000))endLink(id)
 else a.vol?.gain.setTargetAtTime(prefs.friends*clamp((9-distance(other))/6,0,1),ac.currentTime,.06)
 }
 for(let id of nearIds){
 let other=peers.get(id),a=links.get(id)
 const signal=r.signals?.find(v=>v[0]===id)?.[1]
 if(r.self<id){
 if(!a){a=makeLink(id,other.voice,newId().slice(0,16));a.pc.createOffer().then(o=>signalTo(id,a,o)).catch(()=>endLink(id))}
 if(signal?.token===a.token&&signal.to===mic.sid&&signal.sdp?.type==='answer'&&a.pc.signalingState==='have-local-offer'&&!a.answer){a.answer=true;a.pc.setRemoteDescription(signal.sdp).catch(()=>endLink(id))}
 }else if(signal?.to===mic.sid&&signal.from===other.voice&&signal.sdp?.type==='offer'&&a?.token!==signal.token){
 endLink(id);a=makeLink(id,other.voice,signal.token)
 a.pc.setRemoteDescription(signal.sdp).then(()=>a.pc.createAnswer()).then(o=>signalTo(id,a,o)).catch(()=>endLink(id))
 }
 }
 micBadge()
}
setInterval(()=>{if(broadcast&&links.size)for(const [id,a] of links){if(!peers.has(id)||distance(peers.get(id))>=9||Date.now()-a.lastSeen>4000)endLink(id)}},250)
function levelTap(node){
 const meter=ac.createAnalyser();meter.fftSize=1024;node.connect(meter)
 const data=new Float32Array(meter.fftSize)
 let hold=0,floor=.002
 return ()=>{
 meter.getFloatTimeDomainData(data)
 let sum=0;for(const v of data)sum+=v*v
 let rms=Math.sqrt(sum/data.length),now=performance.now()
 if(rms>Math.max(.005,floor*2.6))hold=now+430
 else floor+=.04*(rms-floor)
 return hold>now
 }
}
function speaking(id){return !!links.get(id)?.speaks?.()}

const auxBuses=new WeakMap()
function aux(ctx,dest,config){
 let a=auxBuses.get(dest)
 if(!a){
 const room=ctx.createConvolver(),delay=ctx.createDelay(2),retA=ctx.createGain(),retB=ctx.createGain(),feedback=ctx.createGain()
 let ir=ctx.createBuffer(2,Math.floor(ctx.sampleRate*2.1),ctx.sampleRate)
 for(let j=0;j<2;j++){const ch=ir.getChannelData(j);for(let n=0;n<ch.length;n++)ch[n]=(2*Math.random()-1)*(1-n/ch.length)**3}
 room.buffer=ir;room.connect(retA).connect(dest);delay.connect(retB).connect(dest);delay.connect(feedback).connect(delay)
 a={room,delay,retA,retB,feedback};auxBuses.set(dest,a)
 }
 const data=[config.returnA??.65,config.returnB??.55,config.feedback??.28,(config.division??.75)*B()]
 if(a.last!==data.join(',')){
 a.last=data.join(',')
 ;[a.retA.gain,a.retB.gain,a.feedback.gain,a.delay.delayTime].forEach((p,j)=>p.setTargetAtTime(data[j],ctx.currentTime,.015))
 }
 return a
}
function trackMenu(){
 popup(tr('트랙 추가','Add track'),`<div class=trackTypes>
 <button class=accent onclick="micPanel()">● ${tr('마이크 트랙 · 목소리 녹음','Mic track · Record voice')}</button>
 <button onclick="addTrack()">♫ ${tr('악기 트랙','Instrument')} · ${esc(names[idx])}</button>
 <button onclick="addTrack(true)">▦ ${tr('드럼 트랙','Drums')} · ${genres[rhythm]}</button>
 <button class="subBack15" onclick="tracks()" aria-label="${tr('뒤로','Back')}" title="${tr('뒤로','Back')}">‹</button></div>`)
}
function sendPanel(i){
 const liveMic=i===-2,c=liveMic?micFx:(layers[i].insert??=flat()),config=liveMic?micFx:fx
 if(!liveMic){trackBus(layers[i],ac,master);snapshot()}
 const update=()=>{
 if(liveMic)mic?.strip.update()
 else{chains.get(layers[i]).update();for(const lane of layers){const ch=chains.get(lane);if(ch?.dest===master&&(lane.insert.sendA||lane.insert.sendB))aux(ac,ch.pan,fx)};persistSong()}
 }
 popup('SEND / '+(liveMic?'MIC':layers[i].dr||names[layers[i].i]),`<p>${liveMic?tr('마이크 전용 효과야. 녹음과 근처 음성에 함께 적용돼.','Private mic effects are included in recording and voice chat.'):tr('원음은 그대로 두고 이 트랙에서 효과로 보낼 양을 정해. RETURN은 모든 트랙에 적용돼.','Keep the dry track and send some audio to each effect. Returns affect all tracks.')}</p>
 ${liveMic?'':'<button id=aud onclick="toggle()">▶</button>'}<div id=sendRack></div><div class=row><button id=sendClear>${tr('이 트랙 전송 끄기','Clear sends')}</button><button id=sendBack class=accent>${tr('완료','Done')}</button></div>`)
 if(!liveMic){let btn=document.createElement('button');btn.textContent=tr('소리 듣기','Audition');btn.onclick=()=>hearFx(i);$('sendRack').before(btn)}
 sync();const root=$('sendRack')
 function fader(parent,obj,k,label,initial,max=1){
 let el=document.createElement('label')
 el.innerHTML='<span>'+label+'</span><input aria-label="'+label+'" type=range min=0 max="'+max+'" step=.01><b></b>'
 let range=el.children[1];range.value=obj[k]??initial
 function display(){el.lastChild.textContent=Math.round(range.value*100)+'%'}
 range.oninput=()=>{obj[k]=+range.value;display();update()};display();parent.append(el)
 }
 for(const [k,name,ret] of [['A','Reverb',.65],['B','Delay',.55]]){
 let card=document.createElement('article'),key='send'+k,off='bypass'+k
 card.innerHTML='<button></button> <strong>'+k+'　'+name+'</strong>'
 let btn=card.firstChild
 function label(){btn.className=c[off]||!c[key]?'':'on';btn.textContent=btn.className?'ON':'OFF'}
 btn.onclick=()=>{if(!c[key]){c[key]=.25;c[off]=false;sendPanel(i)}else c[off]=!c[off];label();update()}
 label();fader(card,c,key,'SEND',0);card.querySelector('input').addEventListener('input',()=>{c[off]=false;label();update()})
 fader(card,config,'return'+k,'RETURN',ret)
 if(k==='B'){
 fader(card,config,'feedback','Feedback',.28,.7)
 for(let [n,v] of [['1/16',.25],['1/8',.5],['1/8 ·',.75],['1/4',1]]){
 let b=document.createElement('button');b.textContent=n;b.className=(config.division??.75)===v?'on':''
 b.onclick=()=>{config.division=v;update();card.querySelectorAll('button:not(:first-child)').forEach(x=>x.classList.toggle('on',x===b))};card.append(b)
 }}
 root.append(card)
 }
 $('sendClear').onclick=()=>{c.sendA=c.sendB=0;update();sendPanel(i)}
 $('sendBack').onclick=()=>liveMic?micPanel():tracks()
}
let micChannels=1
function channelPicker(){
 return '<select aria-label="Mic channels" '+(mic?'disabled':'')+' onchange="micChannels=+this.value"><option value=1>Mono</option><option value=2 '+(micChannels===2?'selected':'')+'>Stereo</option></select>'
}
function audioScope(){
 return '<div class=audioScope><b></b><meter min=0 max=1></meter><canvas width=520 height=52></canvas></div>'
}
function scopeTick(){
 if(!mic?.an||!$('modal').open)return
 const a=mic.samples;mic.an.getFloatTimeDomainData(a)
 let pk=0;for(let f of a)pk=Math.max(pk,Math.abs(f))
 for(let el of document.querySelectorAll('.audioScope')){
 let b=el.querySelector('b');b.textContent=(recorder?'● REC '+Math.floor((performance.now()-recorder.since)/1000)+'s':'MIC')+'　'+Math.round(20*Math.log10(pk+.00001))+' dB'
 b.style.color=recorder?'#ff8373':'#99eed4';el.querySelector('meter').value=pk
 let c=el.querySelector('canvas'),g=c.getContext('2d');g.clearRect(0,0,520,52);g.strokeStyle=b.style.color;g.beginPath()
 for(let j=0;j<520;j++)g.lineTo(j,26-a[j]*60);g.stroke()
 }
}
