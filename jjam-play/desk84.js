// A timeline reference belongs to one project only. Keep the lane's event arrays canonical.
let focus84='',pickSet84=new Set(),clipData84=null,scroll84=0,view84=23,ref84,drawAt84=0
const editArea84=()=>document.querySelector('.lanes')
function saveScroll84(){
 const r=editArea84()
 if(r?.nodeType===1)scroll84=r.scrollLeft
 if(ref84!==layers){pickSet84.clear();clipData84=null;ref84=layers;scroll84=barStart*4*view84}
}
function light84(){
 if(!$('roll')||document.body.nodeType!==1)return
 const notes=new Set(Object.values(activeNotes).map(a=>a.ev?.[1]))
 document.querySelectorAll('.miniKeys73 [data-pitch]').forEach(el=>{
 const lit=notes.has(+el.dataset.pitch);el.classList.toggle('live84',lit)
 if(lit){const sc=$('scroll'),a=el.getBoundingClientRect(),b=sc.getBoundingClientRect()
 if(a.top<b.top+22||a.bottom>b.bottom)sc.scrollTop+=a.top-b.top-b.height*.5}
 })
}
function edit84(){
 if(!layers[sel])return
 if(layers[sel].vocal)return layers[sel].i>=builtins?vocalEditor():micPanel()
 insertPanel(sel)
}
function list84(){
 return layers.flatMap((l,i)=>clipBlocks(l,l.a).map(b=>({...b,i,key:i+':'+b.id})))
}
function select84(){return list84().filter(b=>pickSet84.has(b.key))}
function remove84(items){
 for(const b of items){
 const set=new Set(b.events)
 b.l.a=b.l.a.filter(v=>!set.has(v))
 if(b.l.regions)delete b.l.regions[b.id]
 }
 pickSet84.clear()
}
function payload84(items){
 if(!items.length)return null
 const start=Math.min(...items.map(b=>b.start)),end=Math.max(...items.map(b=>b.end))
 return {start,end,rows:items.map(b=>({lane:b.l,a:b.events.map(v=>v.slice()),start:b.start,end:b.end}))}
}
function paste84(data,to,move=[]){
 if(!data||!data.rows.every(r=>layers.includes(r.lane)))return
 const dt=to-data.start
 if(to<-.0001||data.end+dt>512.0001)return toast(tr('128마디 범위를 확인해 줘','Outside the 128 bar timeline'))
 snapshot();remove84(move)
 for(const b of data.rows){
 const l=b.lane,id=blockId(l,b.start+dt,b.end+dt)
 for(const v of b.a){const e=v.slice();e[4]+=dt;e[9]=id;l.a.push(e)}
 pickSet84.add(layers.indexOf(l)+':'+id)
 }
 clipCursor=data.end+dt;extendSong(clipCursor)
}
function trim84(b,edge,t){
 const lo=edge<0?t:b.start,hi=edge>0?t:b.end
 if(hi-lo<.04||lo<0||hi>512)return
 const next=[]
 for(const v of b.events){
 const e=v.slice()
 if(b.l.vocal||e[0]>=builtins){
 const scale=(e[3]-e[2])/e[5]
 if(scale>0){
 const left=Math.min(Math.max(0,e[4]-lo),e[2]/scale),right=Math.min(Math.max(0,hi-e[4]-e[5]),(1-e[3])/scale)
 if(edge<0&&e[4]<=b.start+.001){e[4]-=left;e[5]+=left;e[2]=Math.max(0,e[2]-left*scale)}
 if(edge>0&&e[4]+e[5]>=b.end-.001){e[5]+=right;e[3]=Math.min(1,e[3]+right*scale)}
 }
 }
 const piece=noteSlice(e,lo,hi,b.l.vocal);if(piece)next.push(piece)
 }
 if(!next.length)return
 snapshot();remove84([b])
 const id=blockId(b.l,lo,hi)
 for(const e of next){e[9]=id;b.l.a.push(e)}
 pickSet84.add(b.i+':'+id);extendSong(hi)
}
function refresh84(){
 if(layers[sel]){ni=clamp(ni,0,layers[sel].a.length-1);roll()}else draw84()
 persistSong()
}
function command84(op){
 if(recording||recorder)return
 if(op==='undo'||op==='redo')return historyGo(op==='redo')
 if(op==='save'){saveSong(false,'Session '+new Date().toLocaleString());return}
 const l=layers[sel];if(!l)return
 if(op==='home'){
 clipCursor=0;scroll84=0;editArea84().scrollLeft=$('scroll').scrollLeft=0
 const was=running;finish();barStart=0;if(was)start();tracks();return
 }
 if(op==='loop'){finish();loopOn=!loopOn;if(!loopOn)takeMode=false;tracks();return}
 if(op==='metro')return toggleMetro()
 if(focus84==='notes'){
 if(op==='all'){scope=2;ni=0;marked=new Set(l.a);roll();return}
 if(op==='up'||op==='down'){if(!l.vocal&&!l.dr)modify('pitch',op==='up'?12:-12);return}
 const a=targets()
 if(op==='paste'){
 if(!clipData84?.notes)return
 const start=clipCursor,length=clipData84.end-clipData84.start
 if(start+length>512)return
 snapshot();marked.clear();scope=0
 for(const v of clipData84.notes){const e=v.slice();e[4]+=start-clipData84.start;if(!l.vocal&&!l.dr&&e[0]<builtins)e[0]=l.i;delete e[9];marked.add(e);ni=l.a.push(e)-1}
 clipCursor+=length;extendSong(clipCursor)
 }else{
 if(!a.length)return
 if(['copy','cut','duplicate'].includes(op)){
 const start=Math.min(...a.map(e=>e[4])),end=Math.max(...a.map(e=>e[4]+e[5]))
 clipData84={notes:a.map(e=>e.slice()),start,end}
 clipCursor=op==='cut'?start:end
 if(op==='copy')return toast(tr('노트 복사','Notes copied'))
 if(op==='duplicate')return command84('paste')
 }
 if(op==='delete'||op==='cut'){snapshot();l.a=l.a.filter(v=>!a.includes(v));marked.clear();ni=scope=0}
 }
 }else{
 const a=select84()
 if(op==='all'){pickSet84=new Set(list84().map(b=>b.key));draw84();return}
 if(op==='paste'){if(!clipData84?.rows)return;paste84(clipData84,clipCursor)}
 else{
 if(!a.length){if(op==='delete'&&trackFocus)removeLane(sel);return}
 if(['copy','cut','duplicate'].includes(op)){
 clipData84=payload84(a);clipCursor=op==='cut'?clipData84.start:clipData84.end
 if(op==='copy')return toast(tr('클립 복사','Clips copied'))
 if(op==='duplicate')paste84(clipData84,clipCursor)
 }
 if(op==='delete'||op==='cut'){snapshot();remove84(a)}
 }
 }
 refresh84()
}
function key84(e){
 if(!$('modal').open||!$('deskBody')||$('deskBody').hidden||!focus84||e.target.isContentEditable||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return false
 const mod=e.ctrlKey||e.metaKey
 const cmd=mod?({KeyD:'duplicate',KeyC:'copy',KeyV:'paste',KeyX:'cut',KeyZ:e.shiftKey?'redo':'undo',KeyA:'all',KeyS:'save'})[e.code]:
 ({Delete:'delete',Backspace:'delete',Home:'home',KeyC:'metro',KeyL:'loop',ArrowUp:e.shiftKey?'up':null,ArrowDown:e.shiftKey?'down':null})[e.code]
 if(!cmd)return false
 e.preventDefault();if(!e.repeat)command84(cmd);return true
}
function deskBind84(){
 const body=$('deskBody'),root=editArea84()
 if(!root||root.nodeType!==1)return
 root.onfocus=()=>focus84='clips'
 if($('scroll'))$('scroll').onfocus=()=>focus84='notes'
 root.onscroll=()=>scroll84=root.scrollLeft
 root.scrollLeft=scroll84
 body.addEventListener('pointerdown',e=>{
 if(e.target.closest('#scroll,.tools73')){focus84='notes';pickSet84.clear();trackFocus=false}
 else if(e.target.closest('.lanes')){focus84='clips';trackFocus=false}
 else if(e.target.closest('#keyDock,input,select'))focus84=''
 },true)
 body.addEventListener('wheel',e=>{
 if(!(e.ctrlKey||e.metaKey))return
 const el=e.target.closest('.lanes,#scroll');if(!el)return
 e.preventDefault()
 const lane=el===root,x=e.clientX-el.getBoundingClientRect().left-(lane?root.querySelector('.line84')?.offsetLeft||0:0)
 const beat=(el.scrollLeft+x)/(lane?view84:beatWidth)
 if(lane){view84=clamp(view84+(e.deltaY<0?4:-4),6,102);draw84()}
 else{beatWidth=clamp(beatWidth+(e.deltaY<0?6:-6),12,132);roll()}
 el.scrollLeft=beat*(lane?view84:beatWidth)-x
 },{passive:false})
 root.onpointerdown=begin84
}
function draw84(){
 if(document.body.nodeType!==1)return
 const root=editArea84();if(!root||root.dataset.drag)return
 const rows=root.querySelectorAll('.line84')
 root.style.setProperty('--w84',512*view84+'px')
 root.style.setProperty('--bar84',4*view84+'px')
 for(const el of rows){
 el.replaceChildren()
 const rule=document.createElement('div');rule.className='rule84'
 for(let i=0;i<128;i+=view84<9?2:1){const n=document.createElement('span');n.textContent=i+1;n.style.left=4*i*view84+'px';rule.append(n)}
 el.append(rule)
 }
 for(const b of list84()){
 const el=rows[b.i];if(!el)continue
 const node=document.createElement('div')
 node.className='block84';node.classList.toggle('muted84',b.events.every(v=>v[8]));node.dataset.block=b.key
 node.classList.toggle('picked84',pickSet84.has(b.key))
 const w=(b.end-b.start)*view84
 node.style.cssText='left:'+b.start*view84+'px;width:'+Math.max(5,w-1)+'px;background:'+(b.l.color||(b.l.vocal?'#ff96a2':['#60c3af','#96a9d4','#d7ad74'][b.i%3]))
 const c=document.createElement('canvas');c.width=Math.min(1800,Math.max(10,Math.ceil(w)));c.height=52
 const g=c.getContext('2d'),scale=c.width/(b.end-b.start)
 g.fillStyle='#14213a99'
 for(const e of b.events){
 const x=(e[4]-b.start)*scale,n=e[5]*scale
 if(e[0]>=builtins&&buf[e[0]]){
 const data=buf[e[0]].getChannelData(0)
 for(let j=0;j<n;j++){let peak=0;for(let k=0;k<12;k++)peak=Math.max(peak,Math.abs(data[Math.floor((e[2]+(j+k/12)*(e[3]-e[2])/n)*data.length)]||0))
 g.fillRect(x+j,26-24*peak,1,1+48*peak)}
 }else g.fillRect(x,43-wrap(b.l.dr?e[0]:e[1],12)*3.3,Math.max(2,n-1),4)
 }
 node.append(c);el.append(node)
 }
}
function begin84(e){
 if(e.button||recording||recorder)return
 const row=e.target.closest('.line84');if(!row)return
 e.preventDefault()
 const root=editArea84(),node=e.target.closest('.block84'),a=list84().find(x=>x.key===node?.dataset.block),rect=row.getBoundingClientRect()
 const snap=n=>clamp(grid?Math.round(n/grid)*grid:Math.round(n*100)/100,0,512)
 const x=ev=>snap((ev.clientX-rect.left)/view84)
 const multi=e.ctrlKey||e.metaKey||multi73
 clipCursor=x(e)
 if(e.target.closest('.rule84')){if(!editTool)seek73(clipCursor);return}
 if(a&&editTool){
 if(editTool==='split')cutBlock(a,clipCursor)
 if(editTool==='erase'){snapshot();remove84([a])}
 if(editTool==='mute'){snapshot();const mute=!a.events.every(v=>v[8]);for(const v of a.events)v[8]=mute}
 return refresh84()
 }
 if(a&&multi&&pickSet84.has(a.key)){pickSet84.delete(a.key);draw84();return}
 if(!multi&&(!a||!pickSet84.has(a.key)))pickSet84.clear()
 if(a)pickSet84.add(a.key)
 const base=new Set(pickSet84),items=select84(),data=payload84(items)
 const bounds=node?.getBoundingClientRect(),side=!a?0:e.clientX-bounds.left<Math.min(15,bounds.width*.35)?-1:bounds.right-e.clientX<Math.min(15,bounds.width*.35)?1:0
 let edge=0,drag=false,box=null,offset=0
 const timer=setTimeout(()=>{if(!drag&&side){edge=side;node.classList.add('edge84')}},320)
 const nodes=[...root.querySelectorAll('.block84')],highlight=()=>nodes.forEach(n=>n.classList.toggle('picked84',pickSet84.has(n.dataset.block)))
 highlight();root.dataset.drag='yes';root.setPointerCapture(e.pointerId)
 root.onpointermove=v=>{
 const dx=v.clientX-e.clientX,dy=v.clientY-e.clientY
 if(!drag&&Math.hypot(dx,dy)<4)return
 drag=true
 if(!a){
 if(v.pointerType!=='mouse'&&!multi){root.scrollLeft-=v.clientX-(root.lastX84??e.clientX);root.lastX84=v.clientX;root.scrollTop-=v.clientY-(root.lastY84??e.clientY);root.lastY84=v.clientY;return}
 if(!box){box=document.createElement('div');box.className='box84';$('modal').append(box)}
 const l=Math.min(v.clientX,e.clientX),t=Math.min(v.clientY,e.clientY)
 box.style.cssText='left:'+l+'px;top:'+t+'px;width:'+Math.abs(dx)+'px;height:'+Math.abs(dy)+'px'
 pickSet84=new Set(base)
 for(const n of nodes){const b=n.getBoundingClientRect();if(b.left<=l+Math.abs(dx)&&b.right>=l&&b.top<=t+Math.abs(dy)&&b.bottom>=t)pickSet84.add(n.dataset.block)}
 highlight()
 }else if(edge){
 const t=x(v),lo=edge<0?t:a.start,hi=edge>0?t:a.end
 if(hi-lo>.03){node.style.left=lo*view84+'px';node.style.width=(hi-lo)*view84+'px'}
 }else{
 offset=clamp(snap(data.start+dx/view84)-data.start,-data.start,512-data.end)
 for(const n of nodes)if(pickSet84.has(n.dataset.block))n.style.transform='translateX('+offset*view84+'px)'
 }
 }
 root.onpointercancel=root.onpointerup=v=>{
 clearTimeout(timer);box?.remove();delete root.dataset.drag;root.lastX84=root.lastY84=null;root.onpointermove=root.onpointerup=root.onpointercancel=null
 if(a&&v.type==='pointerup'){
 if(drag&&edge)trim84(a,edge,x(v))
 else if(drag&&offset)paste84(data,data.start+offset,e.altKey?[]:items)
 else if(!drag&&!multi){
 const now=performance.now()
 if(lastTap84.key===a.key&&now-lastTap84.t<480){clearTimeout(lastTap84.timer);lastTap84={key:null,t:0,timer:0};sel=a.i;clipEdit84(a);return}
 clearTimeout(lastTap84.timer)
 const key=a.key
 const run=()=>{if(lastTap84.key===key){lastTap84.timer=0;lastTap84.done=true}if(!layers.includes(a.l))return;pickSet84=new Set([key]);sel=a.i;ni=a.l.a.indexOf(a.events[0]);tracks()}
 lastTap84={key,t:now,timer:setTimeout(run,220),done:false}
 pickSet84=new Set([key]);highlight();return}
 }
 refresh84()
 }
}

// ---- Stage 2 · clip inspector (cut · fade in/out · gain) reachable from any clip or note ----
let lastTap84={key:null,t:0,timer:0,done:false},lastNoteTap84={v:null,t:0},clipEditSnap84=0,clipEditKey84=''
function clipEditSel84(){
 const l=layers[sel];if(!l||!l.a.length)return toast(tr('편집할 클립이 없어','No clip to edit'))
 const e=l.a[clamp(ni,0,l.a.length-1)],blk=clipBlocks(l,l.a).find(b=>b.events.includes(e))
 if(blk)clipEdit84({...blk,i:sel,key:sel+':'+blk.id})
}
function clipEdit84(b){
 if(!b)return
 const key=b.key||(b.i+':'+b.id);clipEditKey84=key;clipEditSnap84=0
 const ev=b.events,len=Math.max(.25,b.end-b.start)
 const fi=ev[0]?.[10]||0,fo=ev[0]?.[11]||0,g=ev[0]?.[12]??1,gdb=Math.round(20*Math.log10(g)*10)/10
 const maxF=Math.max(.1,Math.round(len*.45*100)/100)
 const html=`<div id=clipEd84 class=clipEd84>
 <div class=row><button type=button onclick="clipPreview84(this)">▶ ${tr('듣기','Preview')}</button><button type=button class=accent onclick="clipSplit84('${key}')">✂ ${tr('자르기','Cut')}</button><button type=button onclick="clipDelete84('${key}')">🗑 ${tr('삭제','Delete')}</button></div>
 <small>${tr('클립을 두 번 탭해도 이 편집이 열려. 자르기는 커서가 클립 안에 있으면 그 자리, 아니면 가운데에서 나눠.','Double-tap any clip to open this. Cut splits at the cursor inside the clip, or at the middle.')}</small>
 <label>FADE IN <input type=range min=0 max=${maxF} step=0.05 value=${Math.min(fi,maxF)} oninput="clipFx84('${key}','fadeIn',+this.value)"><output id=ceFi>${fi.toFixed(2)} ♩</output></label>
 <label>FADE OUT <input type=range min=0 max=${maxF} step=0.05 value=${Math.min(fo,maxF)} oninput="clipFx84('${key}','fadeOut',+this.value)"><output id=ceFo>${fo.toFixed(2)} ♩</output></label>
 <label>GAIN <input type=range min=-18 max=6 step=0.5 value=${gdb} oninput="clipFx84('${key}','gain',+this.value)"><output id=ceG>${gdb.toFixed(1)} dB</output></label>
 <small>${tr('페이드와 게인은 이 클립의 모든 노트에 적용돼. · 0 dB가 원음','Fade and gain apply to every note in this clip · 0 dB is original.')}</small>
 </div>`
 deskPopup(tr('클립 편집 · 자르기 · 페이드 · 게인','Clip · Cut · Fade · Gain'),html)
}
function clipBlockByKey84(key){return list84().find(b=>b.key===key)}
function clipSnap84(){if(!clipEditSnap84){snapshot();clipEditSnap84=1}}
function clipFx84(key,what,val){
 const b=clipBlockByKey84(key);if(!b)return
 clipSnap84()
 for(const e of b.events){if(what==='fadeIn')e[10]=val;else if(what==='fadeOut')e[11]=val;else e[12]=10**(val/20)}
 const o=$(what==='fadeIn'?'ceFi':what==='fadeOut'?'ceFo':'ceG')
 if(o)o.textContent=what==='gain'?val.toFixed(1)+' dB':val.toFixed(2)+' ♩'
 persistSong()
}
function clipPreview84(btn){const b=clipBlockByKey84(clipEditKey84);if(b)previewBlock(b,btn)}
function clipSplit84(key){
 const b=clipBlockByKey84(key);if(!b)return
 let at=clipCursor;if(!(at>b.start+.05&&at<b.end-.05))at=(b.start+b.end)/2
 if(!cutBlock(b,at))return toast(tr('나눌 수 없어','Cannot split here'))
 toast(tr('클립을 나눴어','Clip split'));tracks()
}
function clipDelete84(key){const b=clipBlockByKey84(key);if(!b)return;snapshot();remove84([b]);tracks()}
