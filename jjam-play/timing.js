let undoStack=[],redoStack=[],armed=-1,ni=0,scope=0,grid=1,beatWidth=38,activeNotes={},editAt=0
const wrap=(x,n)=>(x%n+n)%n,copy=structuredClone,notation=p=>notes[wrap(p,12)]+(4+Math.floor(p/12))
function state(){return {songKey,minorKey,layers,sel,ni,tempo,barStart,barEnd,fx,rhythm,jamming,idx,lo,hi,mode,oct,rate}}
function restore(s){finish();songKey=s.songKey??0;minorKey=s.minorKey??true;({layers,sel,ni,tempo,barStart,barEnd,fx,rhythm,jamming,idx,lo,hi,mode,oct,rate}=copy(s));armed=-1;rack?.sync();render();sync()}
function snapshot(){undoStack.push(copy(state()));if(undoStack.length>36)undoStack.shift();redoStack=[]}
function historyGo(f){pickSet84.clear();marked.clear();let a=f?redoStack:undoStack,b=f?undoStack:redoStack;if(a.length){b.push(copy(state()));restore(a.pop());tracks()}}
function targets(){if(marked.size&&marked.has(layers[sel]?.a[ni]))return [...marked];let a=layers[sel]?.a||[],e=a[ni];return !e?[]:a.filter(v=>v===e||scope===2||scope===1&&Math.abs(v[4]-e[4])*B()<.075)}
function addTrack(dr=false){wake();finish();snapshot();let l=blank(dr?13:idx);if(dr){l.dr=genres[rhythm];for(let s=0;s<N()*4;s++)for(let e of beatEvents(rhythm,s)){e[4]+=barStart*4;l.a.push(e)}jamming=false}
 sel=layers.push(l)-1;ni=0;scope=0;armed=dr?-1:sel;tracks()}
function setBars(){let a=clamp(Math.floor(+$('first').value||1)-1,0,127),z=clamp(Math.floor(+$('length').value||4),1,128-a);finish();snapshot();barStart=a;barEnd=a+z;tracks()}
function deskPick(n,shuffle=false){
 if(shuffle)n=wrap(n,builtins)
 const l=layers[sel];snapshot();pick(n,false);$('samplePick').textContent=names[idx]+'　⌄';listen(idx)
 if(l&&!l.vocal&&!l.dr&&names[l.i]!=null){l.i=idx;l.name=names[idx];const badge=document.querySelector('.lanes .lane>button.on span');if(badge)badge.textContent=(sel+1)+' · '+names[idx];for(let e of l.a){e[0]=idx;e[2]=0;e[3]=e[6]=1}roll()}
 persistSong()
}
let multi73=false,trackFocus=false
async function clearSong73(){
 if(recording||recorder||!await ask97(tr('모든 트랙을 지울까? 저장한 테이프는 유지돼.','Clear all tracks? Saved tapes stay.')))return
 finish();snapshot();layers=[];sel=ni=scope=barStart=0;barEnd=8;armed=-1;marked.clear();tracks()
}
function seek73(beat){
 if(recording||recorder)return
 beat=clamp(Math.floor(beat*4)/4,0,511.75)
 if(beat<barStart*4||beat>=barEnd*4){barStart=Math.floor(beat/4);barEnd=128;if($('first')){$('first').value=barStart+1;$('length').value=barEnd-barStart;$('length').max=128-barStart;adjust75("first",0);adjust75("length",0)}}
 // Only continue playing when the transport is already running. While stopped,
 // tapping the bar ruler moves the playhead without starting playback.
 clipCursor=beat
 if(running){start(false,beat-4*barStart);return}
 const cur=$('cursor');if(cur)cur.style.left=(beat*beatWidth)+'px'
 const body=$('deskBody');if(body)body.style.setProperty('--play84',(beat*view84)+'px')
}
function tracks(){saveScroll84();const y49=$('deskScroll')?.scrollTop||0;if(place===11||place===13)return;if(!unlocked('piano'))return journal();goal('studio');marked.clear();releaseKeys();
 wake();if(recording)finish();sel=clamp(sel,0,Math.max(0,layers.length-1));let l=layers[sel];ni=clamp(ni,0,Math.max(0,(l?.a.length||1)-1))
 if(l&&!l.dr&&!l.vocal&&(l.i<builtins||credits79.has(l.i)))idx=l.i
 popup(tr('트랙','Tracks'),`${deskTop(l)}${lanes()}
 ${l?`<div id=scroll tabindex=0><div id=roll></div></div><div class="row rollCtl4"><button type=button onclick="zoom(-1)" aria-label="${tr('축소','Zoom out')}" title="${tr('축소','Zoom out')}">−</button><button type=button onclick="zoom(1)" aria-label="${tr('확대','Zoom in')}" title="${tr('확대','Zoom in')}">＋</button><button type=button onclick="scope=scope===2?0:2;roll()" title="${tr('전체 음표 선택 영역','Select all notes')}">ALL</button><button type=button class=arr4 onclick="shiftBeat4(-1)" aria-label="${tr('박자 왼쪽','Beat left')}" title="${tr('선택 음표 왼쪽으로','Move selection left')}">◀</button><button type=button class=arr4 onclick="modify('pitch',1)" aria-label="${tr('반음 위','Semitone up')}" title="${tr('반음 위','Semitone up')}">▲</button><button type=button class=arr4 onclick="modify('pitch',-1)" aria-label="${tr('반음 아래','Semitone down')}" title="${tr('반음 아래','Semitone down')}">▼</button><button type=button class=arr4 onclick="shiftBeat4(1)" aria-label="${tr('박자 오른쪽','Beat right')}" title="${tr('선택 음표 오른쪽으로','Move selection right')}">▶</button></div>
 <div class="row chord4" id="chordRow4"><button type=button id="chordGrp4" onclick="toggleChord4()" aria-pressed="true" title="${tr('같은 박자 화음을 통째로 선택해 이동','Group notes at the same beat')}">🔗 ${tr('코드묶음','Chord group')}</button><button type=button class="chBtn4" onclick="chordStep4(-1)" aria-label="${tr('이전 코드','Previous chord')}" title="${tr('이전 코드 (미리듣기)','Previous chord (preview)')}">‹</button><b id="chordName4">—</b><button type=button class="chBtn4" onclick="chordStep4(1)" aria-label="${tr('다음 코드','Next chord')}" title="${tr('다음 코드 (미리듣기)','Next chord (preview)')}">›</button><button type=button class="addChord4" onclick="addChord4()" title="${tr('커서 위치에 화음 찍기','Place chord at cursor')}">＋ ${tr('코드','Chord')}</button></div>
 <div class="row tools73"><button title="Copy" onclick="duplicateNotes()">${tr("복사","Copy")}</button><button title="Quantize" onclick="modify('snap',1)">${tr("딱맞춤","Snap")}</button><button title="${tr('클립 자르기 · 페이드 · 게인','Clip cut · fade · gain')}" onclick="clipEditSel84()">✎ ${tr('클립 편집','Clip')}</button><button onclick="modify('move',-1)">−1ms</button><button onclick="modify('move',1)">+1ms</button><button title="${tr('선택 음표 삭제','Delete selected notes')}" onclick="modify('del')">🗑 ${tr('삭제','Delete')}</button></div>
`:tr('트랙을 추가하거나 REC로 녹음해 봐. 4박을 세고 시작해.','Add a track or use REC. Recording starts after four beats.')}`,'wide')
 let m=$('modal'),wrapBox=document.createElement('div');wrapBox.id='deskBody';while(m.children.length>1)wrapBox.append(m.children[1]);m.append(wrapBox);m.insertAdjacentHTML('beforeend','<div id=deskPane hidden></div>')
 const middle=document.createElement('div');middle.id='deskScroll'
 middle.innerHTML='<div id=rollHead15 class=row></div>'
 const dock=$('keyDock')
 for(const child of [...wrapBox.childNodes])if(child!==dock&&!child.classList?.contains('dawTop'))middle.append(child)
 const viewBar=document.createElement('div');viewBar.id='viewToggle84';viewBar.className='row'
 viewBar.innerHTML='<button type=button data-view=tracks onclick="dawToggle84(\'tracks\')">▤ '+tr('트랙','Tracks')+'</button><button type=button data-view=piano onclick="dawToggle84(\'piano\')">🎹 '+tr('피아노롤','Piano roll')+'</button><button type=button data-view=mixer onclick="dawToggle84(\'mixer\')">🎚 '+tr('믹서','Mixer')+'</button><button type=button id=proTab4 data-view=pro onclick="proPanel4()" title="'+tr('PRO 도구 · 스템/MIDI · 스윙 · 스케일','PRO tools · stems/MIDI · swing · scale')+'">✦ '+tr('PRO','PRO')+'</button><button type=button id=dawHelp4 class=helpBtn4 onclick="help4(\'daw\')" aria-label="'+tr('도움말','Help')+'" title="'+tr('버튼 설명','Button guide')+'">?</button>'
 wrapBox.append(viewBar,middle,dock)
 const mixerBox=document.createElement('div');mixerBox.id='mixer84';mixerBox.hidden=true;wrapBox.append(mixerBox)
 dock.insertAdjacentHTML('afterbegin',quickPads84())
 mountInsertKeys(l&&!l.vocal?sel:-1,$('keyDock'));sync();if(l){roll(true);let lane=m.querySelector('.lanes .lane>button.on');if(lane){const box=lane.parentNode.parentNode,row=lane.parentNode,top=row.offsetTop,h=row.offsetHeight,snag=h+6,sc=box.scrollTop,ch=box.clientHeight;if(top<sc)box.scrollTop=Math.max(0,Math.floor(top/snag)*snag);else if(top+h>sc+ch)box.scrollTop=Math.min(Math.max(0,box.scrollHeight-ch),Math.ceil((top+h-ch)/snag)*snag)}}persistSong()
 middle.scrollTop=y49;deskBind84();applyDawView84()
}
function zoom(n){beatWidth=clamp(beatWidth+n*12,12,132);roll(true)}
function flip(k){snapshot();layers[sel][k]=!layers[sel][k];if(running)start();tracks()}
function nextNote(n){let a=layers[sel].a;if(!a.length)return;ni=wrap(ni+n,a.length);roll(true);sound(a[ni])}
function roll(focus=false){
 laneDraw();const piano15=typeof dawView84!=='undefined'&&dawView84==='piano',touch15=matchMedia('(pointer:coarse)').matches||innerWidth<960;let rowH=piano15?(touch15?46:26):(touch15?29:20); let l=layers[sel],a=l.a,e=a[ni],bot=-49,max=61,r=$('roll'),all=targets(),sc=$('scroll')
 if(r)r.classList.toggle('piano15',piano15);if(sc)sc.classList.toggle('piano15',piano15)
 let drumIds=l.dr?[...new Set(a.map(v=>v[0]))]:null
 if(drumIds){bot=-1;max=drumIds.length+1}
 let w=512*beatWidth;r.style.width=w+'px';r.style.height=(max-bot+3)*rowH+'px';r.style.setProperty('--beat',beatWidth+'px');r.style.setProperty('--rh',rowH+'px')
 r.innerHTML='<div id=cursor></div><div style="pointer-events:none;position:absolute;inset:0 auto 0 '+barStart*4*beatWidth+'px;width:'+N()*beatWidth+'px;background:#faba6212"></div>'+Array.from({length:128},(_,i)=>'<small style="left:'+i*4*beatWidth+'px">'+(i+1)+'</small>').join('')
 if($('cursor'))$('cursor').style.left=(clipCursor*beatWidth)+'px'
 const ruler=document.createElement('div');ruler.onclick=e=>seek73((e.clientX-r.getBoundingClientRect().left)/beatWidth);ruler.className='fixedRuler';for(const el of [...r.querySelectorAll('small')])ruler.append(el);r.prepend(ruler)
 const side=document.createElement('div');side.className='miniKeys73';r.append(side)
 if(!drumIds)for(let k=-48;k<=60;k++){
 let label=document.createElement('small');label.dataset.pitch=k;label.textContent=notation(k);label.className=[1,3,6,8,10].includes(wrap(k,12))?'black':'';if(all.some(v=>v[1]===k))label.classList.add('lit');label.style.cssText='top:auto;left:2px;bottom:'+((k-bot)*rowH)+'px;color:'+(piano15?'#eaf6ff':'#fff8')+';font-size:'+(piano15?'12px':'10px')+(piano15?';font-weight:700;'+(k%12===0?'background:#4ff5ff26;border-radius:4px;color:#7dfff2;':''):'');if(piano15)label.classList.add('mk15');side.append(label)
 }
 if(drumIds)drumIds.forEach((id,k)=>{let label=document.createElement('small');label.textContent=names[id];label.style.cssText='top:auto;left:0;bottom:'+((k+1)*rowH)+'px;color:#fff9';side.append(label)})
 a.forEach((v,j)=>{let b=document.createElement('button');b.style.left=v[4]*beatWidth+'px';b.title=drumIds?names[v[0]]:notation(v[1]);if(!drumIds&&v[5]*beatWidth>29)b.textContent=b.title;b.style.bottom=((drumIds?drumIds.indexOf(v[0]):v[1])-bot)*rowH+'px';b.style.width=Math.max(16,(drumIds?Math.min(v[5],.45):v[5])*beatWidth-1)+'px';b.style.background=j===ni?'#ff8b4a':all.includes(v)?'#ffe392':l.color||'#88c7bf';b.style.opacity=v[8]?'.32':'1';r.append(b)})
 if($('vel'))$('velocityNumber').textContent=$('vel').value=Math.round((e?.[7]??1)*100)
 editPointers(r,l,a,bot,rowH,drumIds)
 const det4=$('detail');if(det4)det4.textContent=e?notation(e[1])+' · '+(1+Math.floor(e[4]/4))+':'+(1+e[4]%4).toFixed(2)+' · '+e[5].toFixed(2)+'♩ · '+names[e[0]]:'—'
 if(focus){sc.scrollLeft=Math.max(0,(e?.[4]??4*barStart)*beatWidth-sc.clientWidth*.25);sc.scrollTop=(max+2-(e?.[1]||0))*rowH-sc.clientHeight*.54}
 if(typeof updateRollHead15==='function')updateRollHead15()
}
function modify(op,x){
 if(op==='snap'&&layers[sel]?.a.length)goal('snap')
 let l=layers[sel],a=l.a,group=targets(),e=a[ni],voice=l.dr?+(l.a.find(v=>v[0]===idx)?.[0]??l.i):idx;snapshot()
 if(op==='add'){let p=x?x[1]:e?.[1]||0,t=x?x[0]:(e?e[4]+grid:barStart*4);ni=a.push([voice,clamp(p,-48,60),0,1,clamp(grid?Math.round(t/grid)*grid:t,0,512-(grid||.25)),grid||.25,1])-1;
 const note=a[ni],region=clipBlocks(l,a.slice(0,-1)).find(b=>b.start<=note[4]&&note[4]<b.end)
 if(region&&region.id!=='legacy')note[9]=region.id
 sound(note)}
 else if(op==='del'){l.a=a.filter(v=>!group.includes(v));ni=0}
 else{
 if(op==='voice'&&(scope===2||!a.length)){l.i=voice;l.dr=''}
 for(let v of group){
 if(op==='voice'){v[0]=voice;v[2]=0;v[3]=v[6]=1}
 if(op==='move')v[4]=clamp(v[4]+x*.001/B(),0,511.99)
 if(op==='snap')v[4]=clamp(v[4]+(Math.round(v[4]/(grid||.25))*(grid||.25)-v[4])*x,0,511.99)
 if(op==='velocity')v[7]=clamp((v[7]??1)+x,.05,1.5)
 if(op==='pitch')v[1]=clamp(v[1]+x,-48,60)
 if(op==='len')v[5]=clamp(v[5]+(grid||.01)*x,.035,512-v[4])
 if(op==='cut'&&v[5]>.08){v[5]/=2;let other=v.slice();other[4]+=v[5];a.push(other)}
 }
 if(!running)for(let v of group.slice(0,10))sound(v,ac.currentTime+.01+(v[4]-Math.min(...group.map(m=>m[4])))*B(),ac,master,1,v[5]*B())
 }
 if(op==='add'){marked.clear();roll();persistSong()}else tracks()
}
function persistSong(){if(!key)return;try{if(layers.every(l=>l.i<builtins&&allClips(l).every(v=>v[0]<builtins))&&idx<builtins)localStorage[slot+'jamProject']=JSON.stringify(state())}catch{}}
function db(fn){let q=indexedDB.open('sideb'+slot,1);q.onupgradeneeded=()=>q.result.createObjectStore('t');q.onsuccess=()=>fn(q.result.transaction('t','readwrite').objectStore('t'));q.onerror=()=>toast('Storage error')}
function tapes(){wake();if(recording)finish();popup(tr('내 테이프','Tapes'),`<p><button onclick="samples79()">♫ ${tr("내 샘플","Samples")}</button> <button onclick="loopShelf()">♫ NPC ${tr('루프','loops')} · ${me.loops?.length||0}</button></p><input id=title maxlength=45 value="Session ${new Date().toLocaleTimeString()}"><div class=row><button class=accent onclick="saveSong()">${tr('프로젝트 저장','Save project')}</button><button onclick="saveSong(true)">${tr('직전 8박','Last 8 beats')}</button><button onclick="wav()">↓ WAV</button></div><small>${tr('테이프와 불러온 샘플은 이 브라우저에 보관돼.','Tapes and imported audio stay in this browser.')}</small><div id=list></div>`)
 db(s=>{let q=s.openCursor(null,'prev');q.onsuccess=()=>{let cur=q.result;if(!cur||!$('list'))return;let v=cur.value,b=document.createElement('button'),w=document.createElement('button'),row=document.createElement('div')
 row.className='row';b.className='space';b.textContent='▶ '+v.title+' · '+v.tempo+' BPM';w.textContent='↓ WAV'
 b.onclick=()=>previewTape(v,b)
 const load=document.createElement('button');load.textContent=tr('열기','Open');load.dataset.q='open';load.onclick=()=>{stopListen();finish();snapshot();restore(readTape(v));goal('open');tracks()};row.append(load)
 w.onclick=()=>wav(v,w)
 const key=cur.key
 for(let [label,duplicate] of [['＋ Copy',true],['×',false]]){
 let z=document.createElement('button');z.textContent=label
 z.onclick=async()=>{if(!duplicate&&!await ask97(tr('프로젝트를 삭제할까?','Delete project?')))return;db(t=>{if(duplicate)t.put({...v,title:v.title+' · Copy'},Date.now());else t.delete(key);t.transaction.oncomplete=tapes})}
 row.append(z)}
 row.prepend(b,w);$('list').append(row);cur.continue()}})
}
function readTape(source){
 let v={...source,layers:copy(source.layers)},ids={}
 for(let [i,[name,sr,ch,source]] of Object.entries(v.files||{})){let k=names.length;ids[i]=k;if(source)credits79.set(k,source);names.push(source?label79(source):name);buf[k]=new AudioBuffer({sampleRate:sr,length:ch[0].length,numberOfChannels:ch.length});ch.forEach((c,j)=>buf[k].copyToChannel(c,j))}
 if(v.arr){v.layers=v.arr.map(a=>({...blank(a[0]?.[0]||0),a:a.map(e=>[...e.slice(0,4),e[4]/4,1,1])}));v={...state(),...v,barStart:0,barEnd:2,sel:0,ni:0,rhythm:1}}
 for(let l of v.layers){if(l.original!=null)l.original=ids[l.original]??l.original;l.i=ids[l.i]??l.i;for(let a of allClips(l))a[0]=ids[a[0]]??a[0]}v.idx=ids[v.idx]??v.idx;delete v.files;return v
}
let listening=null
function stopListen(){
 if(!listening)return
 const {bus,button,sources}=listening;listening=null
 bus.disconnect();for(let src of sources)try{src.stop()}catch{}
 button.textContent=listeningLabel||'▶';listeningLabel=''
}
function listenLoop(i,button,a=me.loops[i]){
 let same=listening?.button===button;stopListen();if(same)return
 wake();quietBand()
 const l=loopLayer(a),bus=ac.createGain(),beat=60/a.bpm,sources=[]
 bus.gain.value=.62;bus.connect(monitor74(ac))
 const now=ac.currentTime+.05
 let token=listening={button,bus,sources};button.textContent='■'
 for(let e of l.a)sources.push(sound(e,now+e[4]*beat,ac,bus,l.vol*(e[7]??1),e[5]*beat,true))
 setTimeout(()=>{if(listening===token)stopListen()},beat*32000+100)
}
function exportLoop(i,b){
 const a=me.loops[i]
 return wav({title:loopTitle(a),layers:[loopLayer(a)],barStart:0,barEnd:8,tempo:a.bpm,fx:{...flat(),vol:.72},jamming:false},b)
}
function saveSong(retro=false,title84){let v=copy(state());v.title=title84||$('title').value;v.files={}
 if(retro){let a=recent.filter(r=>ac.currentTime-r[1]<8*B());if(!a.length)return toast(tr('최근 입력 없음','No recent notes'));v.layers=[{...blank(),a:a.map(([e,t])=>[...e.slice(0,4),(t-a[0][1])/B(),e[5],e[6]])}];v.barStart=0;v.barEnd=2;v.sel=v.ni=0}
 for(let i of new Set([idx,...v.layers.flatMap(l=>[l.i,l.original,...allClips(l).map(e=>e[0])])]))if(i>=builtins){let b=buf[i];v.files[i]=[names[i],b.sampleRate,Array.from({length:b.numberOfChannels},(_,j)=>b.getChannelData(j)),credits79.get(i)]}
 db(s=>{let q=s.put(v,Date.now());q.transaction.oncomplete=()=>{goal('save');toast(tr('테이프 저장 완료','Tape saved'));if(!title84)tapes()};q.onerror=()=>toast('Storage error')})}
let exportingWav=false
async function wav(source,button,returnFile=false){
 if(exportingWav)return toast(tr('WAV 변환 중','Rendering WAV'))
 exportingWav=true
 const label=button?.textContent
 if(button){button.disabled=true;button.textContent='…'}
 try{
 const old=state(),count=names.length,sr=44100
 let len,ctx,name
 try{
 if(source)({layers,tempo,barStart,barEnd,fx,rhythm,jamming}=readTape(source))
 name=source?.title||'JJAM-'+tempo
 len=Math.ceil(sr*N()*B());ctx=new OfflineAudioContext(2,len,sr)
 let m=mixer(ctx)
 for(let s=0;s<N()*4;s++)stepAudio(ctx,m.bus,s,s*B()/4)
 }finally{
 ;({layers,tempo,barStart,barEnd,fx,rhythm,jamming}=old)
 for(let i=count;i<names.length;i++){credits79.delete(i);delete buf[i];delete levels[i]}
 for(let k of pitchCache.keys())if(+k.split('/')[0]>=count)pitchCache.delete(k)
 names.length=count
 }
 let audio=await ctx.startRendering(),a=audio.getChannelData(0),right=audio.getChannelData(1),v=new DataView(new ArrayBuffer(44+len*4))
 function str(i,s){[...s].forEach((c,j)=>v.setUint8(i+j,c.charCodeAt(0)))}
 str(0,'RIFF');str(8,'WAVEfmt ');str(36,'data')
 for(let [i,n] of [[4,36+len*4],[16,16],[24,sr],[28,sr*4],[40,len*4]])v.setUint32(i,n,true)
 for(let [i,n] of [[20,1],[22,2],[32,4],[34,16]])v.setUint16(i,n,true)
 for(let j=0;j<len;j++){v.setInt16(44+j*4,32767*clamp(a[j],-1,1),true);v.setInt16(46+j*4,32767*clamp(right[j],-1,1),true)}
 if(returnFile)return new Blob([v],{type:'audio/wav'})
 let link=document.createElement('a');link.href=URL.createObjectURL(new Blob([v],{type:'audio/wav'}));link.download=name.replace(/[^a-zA-Z0-9가-힣_. -]/gu,'_')+'.wav';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000)
 }catch(e){console.error(e);toast(tr('WAV 변환 실패 · 샘플과 저장 공간을 확인해 줘','Could not render WAV'))}
 finally{exportingWav=false;if(button){button.disabled=false;button.textContent=label}}
}
function lanes(){
 return '<div class="lanes" tabindex="0">'+layers.map((u,i)=>{
 const title=(i+1)+' · '+esc(credits79.has(u.i)?names[u.i]:u.name||u.dr||names[u.i])
 return '<div class="lane"><button class="'+(i===sel?'on':'')+'" onclick="sel='+i+';ni=scope=0;trackFocus=true;pickSet84.clear();tracks()"><span>'+title+'</span></button><div class="line84" data-row="'+i+'"></div>'+mixerRow(u,i)+'</div>'
 }).join('')+'</div>'
}
function laneDraw(){draw84()}
let marked=new Set(),dragLane=-1
async function removeLane(i){
 let l=layers[i]
 if(!l||!await ask97(tr('트랙 전체를 삭제할까? 뒤로 버튼으로 복원할 수 있어.','Delete this entire track? Undo restores it.')+'\n'+(i+1)+' · '+(l.dr||names[l.i])))return
 if(layers[i]!==l)return
 finish();snapshot();layers.splice(i,1);if(i<sel)sel--;sel=Math.max(0,Math.min(sel,layers.length-1));armed=-1;scope=ni=0;tracks()
}
function reorderLane(i,j){
 if(i===j||!layers[i]||!layers[j])return
 let chosen=layers[sel],armedLayer=layers[armed];snapshot();layers.splice(j,0,layers.splice(i,1)[0]);sel=layers.indexOf(chosen);armed=layers.indexOf(armedLayer);tracks()
}
function editPointers(r,l,a,bot,rowH,drumIds){
 const nodes=[...r.querySelectorAll('button')],piano15=typeof dawView84!=='undefined'&&dawView84==='piano'
 let start
 r.onpointerdown=e=>{
 if(e.button||e.target!==r)return;trackFocus=false
 start=[e.clientX,e.clientY];r.setPointerCapture(e.pointerId)
 if(e.pointerType==='mouse'){const box=document.createElement('i');box.id='selectionBox';r.append(box)}
 }
 r.onpointermove=e=>{
 const box=$('selectionBox');if(!start||!box)return
 const rect=r.getBoundingClientRect(),x=Math.min(start[0],e.clientX),y=Math.min(start[1],e.clientY)
 Object.assign(box.style,{left:x-rect.left+'px',top:y-rect.top+'px',width:Math.abs(e.clientX-start[0])+'px',height:Math.abs(e.clientY-start[1])+'px'})
 }
 r.onpointercancel=()=>{start=null;$('selectionBox')?.remove()}
 r.onpointerup=e=>{
 if(!start)return
 const box=$('selectionBox'),rect=r.getBoundingClientRect(),moved=Math.hypot(e.clientX-start[0],e.clientY-start[1])>5
 start=null
 if(moved&&box){
 let area=box.getBoundingClientRect();marked.clear();scope=0
 nodes.forEach((el,i)=>{let b=el.getBoundingClientRect();if(b.right>=area.left&&b.left<=area.right&&b.bottom>=area.top&&b.top<=area.bottom)marked.add(a[i])})
 if(marked.size)ni=a.indexOf([...marked][0]);roll();return
 }
 box?.remove();if(moved)return
 if(e.ctrlKey||e.metaKey){clipCursor=clamp((e.clientX-rect.left)/beatWidth,0,512);return}
 if(editTool)return;let k=bot+Math.floor((rect.bottom-e.clientY)/rowH)
 if(drumIds&&drumIds[k]!=null)idx=drumIds[k]
 modify('add',[(e.clientX-rect.left)/beatWidth,drumIds?0:k])
 }
 nodes.forEach((b,j)=>{
 let grab
 b.onpointerdown=e=>{
 if(e.button)return
 e.preventDefault();e.stopPropagation();if(editTool){editClip(l,j,(e.clientX-r.getBoundingClientRect().left)/beatWidth);return}b.setPointerCapture(e.pointerId)
 trackFocus=false
 if(e.ctrlKey||e.metaKey){
 if(!marked.size&&a[ni]&&ni!==j)marked.add(a[ni])
 if(marked.has(a[j])){marked.delete(a[j]);ni=a.indexOf([...marked][0]);scope=0;roll();return}
 }
 if((multi73||e.shiftKey||e.ctrlKey||e.metaKey)&&!marked.has(a[j])){marked.add(a[j]);scope=0}
 else if(!marked.has(a[j]))marked.clear()
 ni=j
 const group=targets(),rect=b.getBoundingClientRect(),edge=Math.min(14,b.offsetWidth*.36),size=false
 const side=multi73?0:e.clientX-rect.left<edge?-1:rect.right-e.clientX<edge?1:0
 grab={x:e.clientX,y:e.clientY,size,alt:e.altKey,ready:true,old:group.map(v=>({v,i:a.indexOf(v),p:v[1],t:v[4],len:v[5],id:v[0]}))}
 if(side||piano15)grab.timer=setTimeout(()=>{if(grab&&!grab.changed){grab.size=side||1;b.style.background="#fff";grab.dp=0;b.classList.add('grab15');if(navigator.vibrate)try{navigator.vibrate(8)}catch{}}},side?320:340)
 }
 b.onpointermove=e=>{
 if(!grab?.ready)return
 const dx=e.clientX-grab.x,dy=e.clientY-grab.y
 if(!grab.changed){if(Math.hypot(dx,dy)<4)return;if(Math.abs(dy)>Math.abs(dx))grab.size=false;snapshot();grab.changed=true
 if(grab.alt&&!grab.size){for(const x of grab.old)a.push(x.v.slice())}}
 let step=!grid?.001/B():grid,dt=Math.round(dx/beatWidth/step)*step,dp=Math.round(-dy/rowH)
 for(let o of grab.old){
 dt=clamp(dt,grab.size===1?.035-o.len:-o.t,grab.size===-1?o.len-.035:512-o.t-o.len)
 dp=drumIds?clamp(dp,-drumIds.indexOf(o.id),drumIds.length-1-drumIds.indexOf(o.id)):clamp(dp,-48-o.p,60-o.p)
 }
 for(let o of grab.old){
 const el=nodes[o.i]
 if(grab.size){if(grab.size===-1){o.v[4]=o.t+dt;el.style.left=o.v[4]*beatWidth+"px"}o.v[5]=o.len+grab.size*dt;el.style.width=Math.max(16,o.v[5]*beatWidth-1)+'px';continue}
 o.v[4]=o.t+dt;el.style.left=o.v[4]*beatWidth+'px'
 let k=drumIds?drumIds.indexOf(o.id)+dp:o.p+dp
 if(drumIds)o.v[0]=drumIds[k];else o.v[1]=k
 el.style.bottom=(k-bot)*rowH+'px'
 if(!drumIds&&el.textContent)el.textContent=notation(k)
 }
 if(!grab.size&&!drumIds&&dp!==(grab.dp||0)){
 grab.dp=dp
 if(!running&&grab.old.length<=10&&performance.now()-(grab.lastSound||0)>65){
 grab.lastSound=performance.now()
 for(const o of grab.old)sound(o.v,ac.currentTime+.005,ac,trackBus(l,ac,master),.52/Math.sqrt(grab.old.length),.24)
 }}
 const det4=$('detail');if(det4)det4.textContent=notation(a[j][1])+' · '+a[j][4].toFixed(2)+' ♩ · '+a[j][5].toFixed(2)+' ♩'
 }
 b.onpointercancel=b.onpointerup=e=>{
 e.stopPropagation();if(!grab)return;clearTimeout(grab.timer)
 if(!grab.changed&&e.type==='pointerup'){
 const now=performance.now()
 if(!editTool&&lastNoteTap84.v===a[j]&&now-lastNoteTap84.t<520){
 lastNoteTap84={v:null,t:0};grab=null
 if(piano15){snapshot();l.a=l.a.filter(v=>v!==a[j]);marked.delete(a[j]);ni=clamp(ni,0,Math.max(0,l.a.length-1));persistSong();roll();return toast(tr('음표 삭제','Note removed'))}
 const blk=clipBlocks(l,l.a).find(bb=>bb.events.includes(a[j]))
 if(blk){sel=layers.indexOf(l);clipEdit84({...blk,i:sel,key:sel+':'+blk.id});return}
 }else lastNoteTap84={v:a[j],t:now}
 const notes=grab.old.length<=10?grab.old:[{v:a[j]}]
 for(const o of notes)sound(o.v,ac.currentTime+.005,ac,trackBus(l,ac,master),.8/Math.sqrt(notes.length),.55)
 }else{lastNoteTap84={v:null,t:0};persistSong()}
 grab=null;roll()
 }
 })
}
function deskPopup(title,html,css){
 let pane=$('deskPane')
 if(!pane||css==='wide'&&html.includes('dawTop'))return false
 $('deskBody').querySelector('#insertKeys')?.remove();$('deskBody').hidden=true;pane.hidden=false
 html=html.replace('id=aud ','id=audPane ');pane.innerHTML='<div class="row subHead15"><button type=button class="subBack15" onclick="tracks()" aria-label="'+tr('뒤로','Back')+'" title="'+tr('뒤로','Back')+'">‹</button><h3>'+esc(title)+'</h3></div>'+html
 $('modal').scrollTop=0;return true
}
function deskPlay(){
 if(!layers[sel]||layers[sel].vocal)return micPanel()
 let l=layers[sel]
 pick(l.i,false);mode=l.dr?3:0;render()
 popup(tr('연주 · 덧녹음','Play · Overdub'),`<div class=row><button id=deskRec onclick="deskRecord()" class=accent>● REC</button><button id=aud onclick="toggle()">▶</button><button data-met onclick="toggleMetro()" class="${metro?'on':''}">♩ MET</button><b id=deskCount></b></div>
 <div class=row><button onclick="oct=clamp(oct-1,-4,4);render();deskKeys()">−</button><select class=space onchange="pick(+this.value,false);render();deskKeys()">${names.map((n,i)=>'<option value="'+i+'" '+(i===idx?'selected':'')+'>'+esc(n)+'</option>').join('')}</select><button onclick="oct=clamp(oct+1,-4,4);render();deskKeys()">+</button></div>
 <div id=deskKeys></div>`+quickPads84()+`<p>${tr('REC를 누르면 네 박 뒤 선택한 트랙에 겹쳐 녹음해.','REC starts a four-beat count-in for the selected track.')}</p>`)
 deskKeys();sync()
}
function deskKeys(){
 let root=$('deskKeys');root.replaceChildren()
 for(let p=0;p<(mode?16:13);p++){
 let b=document.createElement('button');b.dataset.p=p;b.textContent=mode?names[drumSlots[p]]:notation(p+oct*12)
 if(!mode&&b.textContent.includes('#'))b.className='sharp'
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);press(b,e.pointerId)}
 b.onlostpointercapture=e=>lift(e.pointerId)
 root.append(b)
 }
}
function deskRecord(){if(recording)finish();else{armed=sel;start(true)}}

addEventListener('resize',()=>{if($('deskScroll'))requestAnimationFrame(laneDraw)})


// ---- Stage 3 steering · piano-roll one-stop header (track selector chips) ----
function rollTrackName15(u) {
 if (!u) return '—'
 return (u.dr || u.name || (credits79.has(u.i) ? names[u.i] : names[u.i]) || 'Track')
}
function updateRollHead15() {
 const h = $('rollHead15'); if (!h) return
 if (!layers.length) { h.innerHTML = '<small class="rhEmpty15">' + tr('트랙이 없어요 · ＋로 추가', 'No tracks · tap ＋') + '</small><button type=button class="rhAdd15" onclick="rollAddTrack15()">＋ ' + tr('트랙','Track') + '</button>'; return }
 const opts = layers.map((u, i) => `<option value="${i}" ${i === sel ? 'selected' : ''}>${i + 1} · ${esc(rollTrackName15(u))}</option>`).join('')
 h.innerHTML = `<button type=button class="rhStep15" onclick="rollSwitchTrack15(-1)" ${layers.length < 2 ? 'disabled' : ''} aria-label="${tr('이전 트랙', 'Previous track')}">‹</button>
  <select id="rollTrack15" aria-label="${tr('편집 중인 트랙', 'Editing track')}" onchange="rollSwitchTrack15(+this.value)">${opts}</select>
  <button type=button class="rhStep15" onclick="rollSwitchTrack15(1)" ${layers.length < 2 ? 'disabled' : ''} aria-label="${tr('다음 트랙', 'Next track')}">›</button>
  <button type=button class="rhAdd15" onclick="rollAddTrack15()" title="${tr('트랙 추가', 'Add track')}">＋</button>`
}
function rollSwitchTrack15(v) {
 if (!layers.length) return
 if (v === -1) sel = (sel - 1 + layers.length) % layers.length
 else if (v === 1) sel = (sel + 1) % layers.length
 else sel = clamp(v | 0, 0, layers.length - 1)
 ni = 0; scope = 0; marked.clear(); pickSet84.clear(); trackFocus = true
 if (typeof dawView84 !== 'undefined' && dawView84 !== 'piano') { tracks(); return }
 if (layers[sel] && !layers[sel].dr && !layers[sel].vocal && (layers[sel].i < builtins || credits79.has(layers[sel].i))) idx = layers[sel].i
 roll(true); updateRollHead15(); persistSong()
}
function rollAddTrack15() { addTrack() }
