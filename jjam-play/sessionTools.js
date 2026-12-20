let editTool='',loopOn=true,takeMode=false,passIndex=0,recordLane=null
function clipTool(v){editTool=editTool===v?'':v;document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('on',b.dataset.tool===editTool))}
function editClip(l,j,at){
 const v=l.a[j]
 if(!v)return
 snapshot();marked.clear()
 if(editTool==='erase')l.a.splice(j,1)
 if(editTool==='mute')v[8]=!v[8]
 if(editTool==='split'&&v[5]>.04){
 const len=v[5],t=clamp(at-v[4],.02,len-.02),tail=v.slice()
 tail[4]+=t;tail[5]=len-t;v[5]=t
 if(l.vocal||v[0]>=builtins){const dur=buf[v[0]]?.duration||len*B();v[3]=tail[2]=Math.min(v[3],v[2]+t*B()*(v[6]||1)/dur)}
 l.a.splice(j+1,0,tail)
 }
 ni=Math.min(j,Math.max(0,l.a.length-1));roll();persistSong()
}
function allClips(l){return [...l.a,...(l.takes||[]).flat()]}
function stashPass(l){
 const a=l.a.filter(inWindow)
 if(a.length)(l.takes??=[]).push(a)
 l.a=l.a.filter(e=>!inWindow(e))
}
function inWindow(e){return e[4]>=barStart*4&&e[4]<barEnd*4}
function choosePass(i,j){
 const l=layers[i];if(!l?.takes?.[j])return
 finish();snapshot();const a=l.takes.splice(j,1)[0];stashPass(l);l.a.push(...a);sel=i;ni=0;tracks()
}
function captureNote(ev,now){
 if(!recording||!layers[writing])return
 const b=(now-origin)/B()
 if(b<-.06||b>=N()&&!takeMode)return
 advanceTake(b)
 ev[4]=barStart*4+Math.max(0,b)%N();markRecorded(layers[writing],ev);layers[writing].a.push(ev)
}
function advanceTake(b){
 if(!takeMode||!recording||!layers[writing])return
 const pass=Math.floor(b/N())
 if(pass>passIndex){closeBlock(layers[writing],barEnd*4);stashPass(layers[writing]);passIndex=pass;laneDraw()}
}
function addMono(){
 finish();snapshot();let l=blank(0);l.vocal=true;l.channels=1;l.name='Mono '+(layers.length+1)
 sel=layers.push(l)-1;ni=0;armed=-1;tracks()
}
async function trackRecord(i){
 if(recorder){micRecord();return}
 if(recording){finish();tracks();return}
 if(!layers[i]){addTrack();i=sel}
 if(sel!==i){sel=i;ni=0;tracks()}
 const l=layers[i]
 if(l.vocal){
 if(!mic){if(!await ask97(tr('마이크를 켜고 녹음할까요?','Enable microphone and record?')))return;micChannels=l.channels||1;await powerMic(true)}
 if(!mic)return toast(tr('마이크 권한을 확인해 줘','Check mic permission'))
 recordLane=l;micRecord();return
 }
 armed=i;start(true)
}
function takeMenu(l,i){
 return l.takes?.length?'<select onchange="choosePass('+i+',+this.value)"><option disabled selected>TAKE · '+(l.takes.length+1)+'</option>'+l.takes.map((a,n)=>'<option value="'+n+'">TAKE '+(n+1)+'</option>').join('')+'</select>':''
}
function mixerRow(l,i){
 return `<div class=laneKeys>
 <button onclick="trackRecord(${i})" class=recLane title="${tr('녹음','Record')}">●</button>
 <button aria-pressed="${!!l.mute}" title="${tr('음소거','Mute')}" onclick="sel=${i};flip('mute')">M</button>
 <button aria-pressed="${!!l.solo}" title="${tr('솔로','Solo')}" onclick="sel=${i};flip('solo')">S</button>
 <button onclick="insertPanel(${i})" title="FX · Insert" aria-label="FX">FX</button></div>
 <details class=laneMore><summary title="${tr('믹서 · 삭제','Mixer · Delete')}">•••</summary><div class=laneExtras><input type=color aria-label="Clip color" value="${l.color||'#69d5bd'}" oninput="layers[${i}].color=this.value;laneDraw();if(sel===${i})roll();persistSong()">
  <label>VOL <output>${Math.round((l.vol??1)*100)}%</output><input type=range min=0 max=1.5 step=.01 value=${l.vol} oninput="this.previousElementSibling.value=Math.round(this.value*100)+'%';layers[${i}].vol=+this.value;persistSong()"></label>
 <label>PAN <output data-panout="${i}">${panText(l.pan||0)}</output><input type=range data-pan="${i}" min=-1 max=1 step=.01 value=${l.pan||0} oninput="setPan(${i},+this.value)" ondblclick="setPan(${i},0)" onpointerup="tapPan84(event,${i})"></label>

 ${l.vocal?'<button class="'+(monitor?'on':'')+'" onclick="toggleMonitor(true)">Monitor</button>':''}
 ${l.i>=builtins?'<button data-q="pitch" onclick="sel='+i+';vocalEditor()">'+tr('파형 음정편집','Waveform & pitch')+'</button>':''}
 ${takeMenu(l,i)}<button onclick="removeLane(${i})">🗑 ${tr("삭제","Delete")}</button></div></details>`
}
function panText(n){n=Math.round(clamp(n??0,-1,1)*100);return n===0?'C':(n<0?'L':'R')+Math.abs(n)}
function setPan(i,n){const l=layers[i];if(!l)return;n=clamp(Math.round(n*100)/100,-1,1);l.pan=n;const p=chains.get(l)?.pan;if(p&&ac)p.pan.setTargetAtTime(n,ac.currentTime,.008);persistSong();document.querySelectorAll('[data-panout="'+i+'"]').forEach(o=>o.textContent=panText(n));document.querySelectorAll('[data-pan="'+i+'"]').forEach(inp=>{if(+inp.value!==n)inp.value=n})}
function tapPan84(e,i){const el=e.currentTarget,d=el._tap84;if(d&&performance.now()-d.t<340&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<16){el._tap84=null;setPan(i,0)}else el._tap84={t:performance.now(),x:e.clientX,y:e.clientY}}
function deskTop(l){
 return `<div class="row dawTop"><button data-q="save" title="${tr('저장','Save')}" aria-label="${tr('저장','Save')}" onclick="tapes()">💾</button>
 <button id=aud data-q=audition onclick="toggle()" title="${tr('재생/정지','Play/Stop')}" aria-label="${tr('재생/정지','Play/Stop')}">▶</button><button id=deskRec onclick="trackRecord(sel)" title="${tr('녹음','Record')}" aria-label="${tr('녹음','Record')}">●</button>
 ${[['split','✂ '+tr('자르기','Cut')],['erase','🗑 '+tr('삭제','Delete')],['mute','🔇 '+tr('음소거','Mute')]].map(([k,n])=>'<button class="t15 '+(editTool===k?'on':'')+'" data-tool="'+k+'" onclick="clipTool(\''+k+'\')" title="'+n+'">'+n+'</button>').join('')}
 <button title="${tr('되돌리기','Undo')}" aria-label="${tr('되돌리기','Undo')}" onclick="historyGo(0)">↶</button><button title="${tr('다시 실행','Redo')}" aria-label="${tr('다시 실행','Redo')}" onclick="historyGo(1)">↷</button>
 <button data-met title="${tr('메트로놈','Metronome')}" onclick="toggleMetro()">♩</button><button onclick="wav(null,this)">↓ WAV</button><button title="${tr('여러 음표 동시 선택','Multi-select')}" aria-label="${tr('다중 선택','Multi-select')}" class="t15 ${multi73?'on':''}" onclick="multi73=!multi73;this.classList.toggle('on',multi73);marked.clear();scope=0;if(layers[sel])roll()">☑ ${tr('다중 선택','Multi')}</button><select id=grid onchange="grid=+this.value"><option value="0" ${grid===0?"selected":""}>Free</option>${[4,1,.5,.25,.125,1/3].map((n,i)=>'<option value="'+n+'" '+(n===grid?'selected':'')+'>'+[tr('한 마디','Bar'),tr('정박','Beat'),'1/8','1/16','1/32','1/8T'][i]+'</option>').join('')}</select><button title="${tr('전체삭제','Clear all')}" onclick="clearSong73()">🗑 ${tr('전체삭제','Clear all')}</button><button onclick="command84('copy')">${tr('복사','Copy')}</button><button onclick="command84('paste')">${tr('붙여넣기','Paste')}</button><button onclick="edit84()">${tr('편집','Edit')}</button><b id=deskCount></b></div>
 <div class="row addStrip"><button onclick="powerMic(true)">Mic ${mic?'ON':'OFF'}</button><button onclick="addMono()">＋ ${tr('마이크 트랙','Mic track')} (Mono)</button>
 <button onclick="addTrack()">＋ ${tr('트랙 추가','Track')}</button><button onclick="samples79()">♫ ${tr("샘플","Samples")}</button>
</div><div class="tempo75">
 ${field75('deskTempo','BPM',tempo,50,210)}
 <div class="switch75">
 <button aria-pressed="${loopOn}" onclick="finish();loopOn=!loopOn;if(!loopOn)takeMode=false;tracks()">↻ ${tr('반복','Loop')}<small>${loopOn?'ON':'OFF'}</small></button>
 <button aria-pressed="${takeMode}" onclick="finish();takeMode=!takeMode;if(takeMode)loopOn=true;tracks()">TAKE<small>${takeMode?'ON':'OFF'}</small></button>
 </div>
 ${field75('first',tr('시작 마디','Start bar'),barStart+1,1,128)}
 ${field75('length',tr('반복 길이 · 마디','Length · bars'),barEnd-barStart,1,128-barStart)}
 </div>${mic?audioScope():''}${layers.some(l=>l.vocal)?'<label class=micSafe84><input type=checkbox '+(prefs.quietMic84?'checked':'')+' onchange="prefs.quietMic84=this.checked;localStorage.jamPrefs=JSON.stringify(prefs)">'+tr('스피커 사용 시 · 마이크 녹음 중 게임 음소거','Speakers · mute game while recording vocals')+'</label>':''}
 <div class="row sampleStrip"><button onclick="deskPick(idx-1)">‹</button><button class=space id=samplePick onclick="library(true)" title="${tr('악기 카테고리','Instrument categories')}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(names[idx])}　⌄</button>
 <button onclick="deskPick(idx+1)">›</button><button onclick="deskPick(idx+1+Math.floor(Math.random()*(builtins-1)),true)">${tr('셔플','Shuffle')}</button></div><div id=keyDock></div>`
}
function changeVelocity(n){
 for(let e of targets())e[7]=n/100
 $('velocityNumber').textContent=n;persistSong()
}
let listeningLabel=''
async function previewTape(v,b){
 wake();finish()
 const same=listening?.button===b;stopListen();if(same)return
 const bus=ac.createGain(),token=listening={bus,button:b,sources:[]};listeningLabel=b.textContent;b.textContent='■ '+v.title
 quietBand();bus.connect(monitor74(ac))
 try{
 const blob=await wav(v,null,true),buffer=await ac.decodeAudioData(await blob.arrayBuffer())
 if(listening!==token)return
 const src=ac.createBufferSource();src.buffer=buffer;src.connect(bus);token.sources.push(src);src.onended=()=>{if(listening===token)stopListen()};src.start()
 }catch{if(listening===token)stopListen()}
}

function field75(id,title,value,min,max){
 const key=(d,s)=>`<button aria-label="${title} ${s}" onclick="adjust75('${id}',${d})" ${(d<0?value<=min:value>=max)?'disabled':''}>${s}</button>`
 return `<div class=field75><label for="${id}">${title}</label>${key(-1,'−')}<input id="${id}" aria-label="${title}" type=number inputmode=numeric min=${min} max=${max} value=${value} onchange="adjust75('${id}',0)">${key(1,'+')}</div>`
}
function adjust75(id,d){
 const el=$(id),old=id==='deskTempo'?tempo:id==='first'?barStart+1:barEnd-barStart
 const n=clamp((el.value===''?old:Math.round(+el.value))+d,+el.min,+el.max)
 el.value=n
 if(n!==old){if(id==='deskTempo')setTempo(n);else return setBars()}
 el.previousElementSibling.disabled=n<=+el.min
 el.nextElementSibling.disabled=n>=+el.max
}

// ---- Stage 2 · 4-slot quick sampler (one-shot / loop) ----
const quickDefault84=[13,17,14,15]
let quickTarget84=null,quickSrc84={}
function quickGet84(){
 let q=null;try{q=JSON.parse(localStorage[slot+'quick84']||'null')}catch{}
 if(!Array.isArray(q)||q.length!==4)q=quickDefault84.map(i=>({i,loop:0}))
 return q.map((v,k)=>typeof v==='number'?{i:v,loop:0}:{i:Number.isInteger(v?.i)?v.i:quickDefault84[k],loop:v?.loop?1:0})
}
function quickSave84(q){try{localStorage[slot+'quick84']=JSON.stringify(q)}catch{}}
function quickPads84(){
 const q=quickGet84()
 return '<div id=quick84 aria-label="'+tr('퀵샘플러 4슬롯','Quick sampler')+'">'+q.map((s,k)=>'<div class="qkSlot'+(s.loop?' loop':'')+'"><button class=qkPad type=button data-qk="'+k+'" onpointerdown="quickPress84(event,'+k+')" onpointerup="quickRelease84(event,'+k+')" onpointercancel="quickRelease84(event,'+k+',1)" oncontextmenu="return false"><b>'+esc(names[s.i]||'—')+'</b><small>'+(s.loop?'LOOP':'ONE')+'</small></button><button class=qkCfg type=button title="'+tr('슬롯 악기 고르기','Pick sound')+'" aria-label="'+tr('슬롯 악기 고르기','Pick sound')+'" onclick="quickPick84('+k+')">⋯</button></div>').join('')+'</div>'
}
function quickSync84(){
 const q=quickGet84()
 document.querySelectorAll('.qkPad').forEach(b=>{const k=+b.dataset.qk,s=q[k];b.querySelector('b').textContent=names[s.i]||'—';b.querySelector('small').textContent=s.loop?'LOOP':'ONE';b.closest('.qkSlot').classList.toggle('loop',!!s.loop);b.classList.toggle('playing',!!quickSrc84[k])})
}
function quickPress84(e,k){const b=e.currentTarget;b._down={x:e.clientX,y:e.clientY};b._held=false;clearTimeout(b._hold);b._hold=setTimeout(()=>{b._held=true;quickPick84(k)},560)}
function quickRelease84(e,k,cancel){
 const b=e.currentTarget;clearTimeout(b._hold)
 if(cancel){b._held=false;return}
 if(b._held){b._held=false;return}
 if(Math.hypot(e.clientX-b._down.x,e.clientY-b._down.y)>10)return
 const now=performance.now()
 if(b._tap&&now-b._tap<340){b._tap=0;quickMode84(k);return}
 b._tap=now;quickHit84(k)
}
function quickSet84(k,i){const q=quickGet84();q[k].i=clamp(i|0,0,names.length-1);quickSave84(q);quickSync84()}
function quickMode84(k){
 const q=quickGet84();q[k].loop=q[k].loop?0:1;quickSave84(q)
 if(!q[k].loop&&quickSrc84[k]){try{quickSrc84[k].release?.()}catch{}delete quickSrc84[k]}
 quickSync84()
}
function quickPick84(k){
 if(playing&&!$('modal').open)return
 quickTarget84=k;library(true);cat=-1;drumFilter83=-1;more83=false;filterSounds()
}
function quickHit84(k){
 wake();const s=quickGet84()[k],i=s.i,b=document.querySelector('.qkPad[data-qk="'+k+'"]')
 if(!names[i])return
 if(s.loop){
  if(quickSrc84[k]){try{quickSrc84[k].release?.()}catch{}delete quickSrc84[k];b?.classList.remove('playing');return}
  const ev=[i,0,0,1];ev[13]=1
  const src=sound(ev,ac.currentTime+.004,ac,master,.8,3600)
  quickSrc84[k]=src;src.onended=()=>{if(quickSrc84[k]===src){delete quickSrc84[k];document.querySelector('.qkPad[data-qk="'+k+'"]')?.classList.remove('playing')}}
  b?.classList.add('playing');return
 }
 sound([i,0,0,1],ac.currentTime+.003,ac,master,.85)
 if(b){b.classList.add('hit');setTimeout(()=>b.classList.remove('hit'),170)}
}

// ---- Stage 2 · [트랙 | 믹서] toggle, Master FX, PEAK meter, strips ----
let dawView84='tracks',mxRaf84=0,mxHold84=0,mxBuf84=null
function dawToggle84(v){if(!['tracks','piano','mixer'].includes(v)||dawView84===v)return;dawView84=v;applyDawView84(true)}
function applyDawView84(rebuild=false){
 const body=$('deskBody');if(!body)return
 body.dataset.view=dawView84
 document.querySelectorAll('#viewToggle84 button').forEach(b=>{const on=b.dataset.view===dawView84;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))})
 const box=$('mixer84');if(box){box.hidden=dawView84!=='mixer';if(dawView84==='mixer')mixerBuild84()}
 if(dawView84==='mixer')startMeter84();else stopMeter84()
 if(rebuild&&(dawView84==='tracks'||dawView84==='piano')){laneDraw();if($('roll'))roll(true)}
 if(typeof updateRollHead15==='function')updateRollHead15()
}
function mxVol84(i,v){const l=layers[i];if(!l)return;l.vol=v;const o=$('mxVolOut'+i);if(o)o.textContent=Math.round(v*100)+'%';persistSong()}
function toggleMasterFx84(k){
 fx.master??={};fx.master[k]=!fx.master[k];rack?.sync();persistSong()
 document.querySelectorAll('[data-mfx]').forEach(b=>{const on=!!fx.master[b.dataset.mfx];b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))})
}
function mixerStrip84(l,i){
 const name=(credits79.has(l.i)?names[l.i]:l.name||l.dr||names[l.i])||'—'
 return `<section class="mxStrip${i===sel?' on':''}"><button class=mxName type=button onclick="sel=${i};tracks()">${i+1} · ${esc(name)}</button>
 <div class=mxBody><input class=mxFader type=range min=0 max=1.5 step=.01 value=${l.vol??1} aria-label="${tr('볼륨','Volume')}" oninput="mxVol84(${i},+this.value)"><output id=mxVolOut${i}>${Math.round((l.vol??1)*100)}%</output>
 <div class=mxPan><output data-panout="${i}">${panText(l.pan||0)}</output><input type=range data-pan="${i}" min=-1 max=1 step=.01 value=${l.pan||0} aria-label="${tr('팬','Pan')}" oninput="setPan(${i},+this.value)" ondblclick="setPan(${i},0)" onpointerup="tapPan84(event,${i})"></div></div>
 <div class=mxBtns><button type=button class="${l.mute?'on':''}" aria-pressed="${!!l.mute}" onclick="sel=${i};flip('mute')">M</button><button type=button class="${l.solo?'on':''}" aria-pressed="${!!l.solo}" onclick="sel=${i};flip('solo')">S</button><button type=button onclick="insertPanel(${i})" title="FX · Insert" aria-label="FX">FX</button></div></section>`
}
function mixerBuild84(){
 const box=$('mixer84');if(!box)return
 const m=fx.master||{}
 const presets=[['pump',tr('Sidechain Pump','Sidechain Pump')],['lofi',tr('Lo-Fi / Tape','Lo-Fi / Tape')],['chorus',tr('Stereo Chorus','Stereo Chorus')],['limiter',tr('Master Limiter','Master Limiter')]]
 // r9 · MASTER is the last, sticky (always visible) slim strip on the right; track strips scroll horizontally to its left
 box.innerHTML=`<div id=mxPresets class="row mxPresets4" hidden>${presets.map(([k,n])=>`<button type=button class="${m[k]?'on':''}" data-mfx="${k}" aria-pressed="${!!m[k]}" onclick="toggleMasterFx84('${k}')">${n}</button>`).join('')}</div>
 <div class=mxStrips>${layers.map((l,i)=>mixerStrip84(l,i)).join('')||'<p>'+tr('트랙을 추가하면 여기에 믹서 스트립이 생겨.','Add a track to see a mixer strip.')+'</p>'}
  <section class="mxStrip mxMasterStrip" id=mxMasterStrip aria-label="Master">
   <b class=mxMasterTitle>MASTER</b>
   <div class=mxBody><input class=mxFader id=mxMasterFader type=range min=0 max=1.2 step=.01 value=${fx.vol} aria-label="${tr('마스터 볼륨','Master volume')}" oninput="fx.vol=+this.value;rack?.sync();$('mxMasterVal').textContent=Math.round(this.value*100)+'%';persistSong()"><output id=mxMasterVal>${Math.round(fx.vol*100)}%</output></div>
   <div id=mxMeter class=peakLine4><div class=mxPeak><i id=mxPeakBar></i></div><b id=mxPeakDb>−∞ dB</b></div>
   <button id=mxMasterBtn type=button class=mxToggle4 onclick="toggleMasterFx4(this)" aria-expanded="false" title="${tr('마스터 이펙트','Master FX')}">＋ FX</button>
  </section>
 </div>`
}
function startMeter84(){
 stopMeter84();mxHold84=0
 const step=()=>{
  const bar=$('mxPeakBar'),body=$('deskBody')
  if(!bar||!body||body.dataset.view!=='mixer'||body.hidden||!$('modal').open){mxRaf84=0;return}
  let peak=0
  if(rack?.meter){if(!mxBuf84||mxBuf84.length!==rack.meter.fftSize)mxBuf84=new Float32Array(rack.meter.fftSize);rack.meter.getFloatTimeDomainData(mxBuf84);for(let j=0;j<mxBuf84.length;j++){const a=Math.abs(mxBuf84[j]);if(a>peak)peak=a}}
  mxHold84=Math.max(peak,mxHold84*.985)
  const db=mxHold84>1e-5?20*Math.log10(mxHold84):-99
  bar.style.width=(clamp((db+60)/60,0,1)*100).toFixed(1)+'%'
  bar.classList.toggle('hot',db>-1);bar.classList.toggle('warm',db>-9&&db<=-1)
  const txt=$('mxPeakDb');if(txt)txt.textContent=(mxHold84>1e-5?db.toFixed(1):'−∞')+' dB'+(peak>1?' CLIP':'')
  mxRaf84=requestAnimationFrame(step)
 }
 mxRaf84=requestAnimationFrame(step)
}
function stopMeter84(){if(mxRaf84)cancelAnimationFrame(mxRaf84);mxRaf84=0}
