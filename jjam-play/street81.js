// Only count foreground gameplay. Session time is not written back as a new total on login.
let tickAt81=null,session81=0,seen81=null,clockMark81=0
function tick81(now=performance.now()){
 const active=live&&!leaving&&!switched
 if(seen81!==key){seen81=key;tickAt81=null;session81=clockMark81=0}
 if(active&&tickAt81!==null){
 const dt=now-tickAt81
 if(dt>0&&dt<=10000){
 session81+=dt
 me.playMs81=(Number(me.playMs81)||0)+dt
 if(session81-clockMark81>=15000){clockMark81=session81;spotDirty=true;saveMe()}
 if(Math.floor(session81/3600000)>Math.floor((session81-dt)/3600000)){
 const text=tr('이번 접속 '+Math.floor(session81/3600000)+'시간 · 누적 ','Session '+Math.floor(session81/3600000)+'h · Total ')+duration81(me.playMs81)
 const b=document.createElement('div');b.className='hour81';b.textContent=text;b.setAttribute('role','status')
 const host=$('modal').open?$('modal'):document.body
 host.append(b);setTimeout(()=>b.remove(),5200)
 }
 }
 }
 tickAt81=active&&!document.hidden?now:null
}
function duration81(ms=0){
 const m=Math.floor(ms/60000)
 return tr(Math.floor(m/60)+'시간 '+m%60+'분',Math.floor(m/60)+'h '+m%60+'m')
}
function playSummary81(){
 return '<div class="info81"><b>◷ '+tr('누적 플레이 ','Total ')+duration81(me.playMs81)+'</b><small>'+tr('이번 접속 ','This session ')+duration81(session81)+'</small>'+((canPin81())?'<button onclick="musicMenu81()">♫ '+tr('여기에 음악 놓기','Place music here')+'</button>':'')+'</div>'
}
// Skip hidden subtrees (Three still updates their transforms by default).
function skipHidden81(node){
 node.updateMatrixWorld=function(force){
 if(this.visible)T.Object3D.prototype.updateMatrixWorld.call(this,force)
 }
}
let cap81=Infinity,n81=0,elapsed81=0,fps81=0,slow81=0,fast81=0
function sample81(ms,gap){
 if(!live||document.hidden||$('modal').open||gap>450||gap<=0){n81=elapsed81=0;return}
 n81++;elapsed81+=gap
 if(elapsed81<2000)return
 fps81=Math.round(n81*1000/elapsed81);elapsed81=n81=0
 slow81=fps81<24?slow81+1:0;fast81=fps81>=29?fast81+1:0
 if(prefs.auto81===false||spray48?.drawing||playing)return
 const ceiling=Math.min(devicePixelRatio,prefs.quality*1.45),current=Math.min(cap81,ceiling)
 if(slow81>=2&&current>.8){cap81=Math.max(.8,current*.8);slow81=fast81=0;resize3()}
 else if(fast81>=8&&cap81<ceiling){cap81=cap81+.14>=ceiling?Infinity:cap81+.14;fast81=0;resize3()}
}
function auto81(){
 prefs.auto81=prefs.auto81===false
 cap81=Infinity;slow81=fast81=0;resize3();localStorage.jamPrefs=JSON.stringify(prefs);settings()
}
function display81(){
 return '<p><button onclick="auto81()">'+tr('자동 해상도','Adaptive resolution')+' · '+(prefs.auto81===false?'OFF':'ON')+'</button>　'+(fps81?fps81+' FPS':'')+'</p>'
}

// A pin references an existing LP. No song bytes or artwork are copied into the map.
let pins81=[],markers81=[],world81,zone81,next81=0,scan81=null,anchor81,serial81=0
const canPin81=()=>area84()||place===14||place===9||onLand(place)
function here81(){return {district:place,x:px,z:pz,y:ramp(px,pz)}}
function nearby81(){return pins81.filter(p=>p.district===place&&distance(p)<=3.4&&Math.abs(p.y-ramp(px,pz))<2.4).sort((a,b)=>distance(a)-distance(b))}
function clear81(){
 for(const m of markers81)m.removeFromParent()
 markers81=[];pins81=[];serial81++;scan81=null;anchor81=null;next81=0
}
async function scanPins81(){
 const now=performance.now()
 if(!live||!key||!canPin81()||!scene||switched||leaving||document.hidden||spray48?.drawing)return
 if(zone81!==place||world81!==scene){clear81();zone81=place;world81=scene}
 if(scan81||now<next81&&(!anchor81||distance(anchor81)<22||now<next81-10000))return
 const rev=scan81=++serial81,pos=here81()
 next81=now+12000;anchor81=pos
 try{
 const rows=await api('pinScan',pos)
 if(rev!==serial81||world81!==scene||place!==pos.district)return
 pins81=rows
 }catch{next81=now+4500}finally{if(rev===serial81)scan81=null}
}
setInterval(scanPins81,1250)
function musicFrame81(t){
 if(!canPin81())return
 if(zone81!==place||world81!==scene){scanPins81();return}
 let i=0,closest
 for(const p of pins81){
 const d=distance(p)
 if(d>19)continue
 let m=markers81[i]
 if(!m){
 m=markers81[i]=group(scene)
 cyl(m,0,0,0,.265,.048,.265,'#141121').rotation.x=Math.PI/2
 cyl(m,0,0,0,.227,.055,.227,'!#82f6dc').rotation.x=Math.PI/2
 cyl(m,0,0,0,.208,.06,.208,'#221933').rotation.x=Math.PI/2
 cyl(m,0,0,0,.094,.066,.094,'!#ffc472').rotation.x=Math.PI/2
 }
 m.visible=!spray48;m.position.set(p.x,p.y+.82+.055*Math.sin(t*2),p.z);m.quaternion.copy(cam.quaternion)
 if(!spray48&&d<10&&i<6)tag(p.x,p.y+1.25,p.z,'♫ '+p.title.slice(0,20),'#95ffde')
 if(d<=3.4&&Math.abs(p.y-ramp(px,pz))<2.4&&(!closest||d<distance(closest)))closest=p
 i++
 }
 for(;i<markers81.length;i++)markers81[i].visible=false
 if(closest&&!spray48&&!playing&&(!near||!questGiver(near)&&distance(closest)<distance(near)))near={...closest,type:'drop81',n:'♫ '+tr('음악 듣기','Listen')}
}
async function pin81(record){
 if(!canPin81()||playing||spray48)return
 const result=await api('pinPlace',{record,...here81()})
 if(!result.ok)throw Error()
 closeBox();clear81();scanPins81();toast(tr('♫ 여기에 음악을 놓았어','♫ Music placed here'))
}
async function dropPlace81(r){
 if(!canPin81()||playing||spray48)return
 const result=await api('dropMove',{record:r.id,...here81()})
 if(!result.ok)throw Error()
 clear81();scanPins81();toast(tr('♫ 거리 음악을 여기로 옮겼어','♫ Street drop moved here'))
 if($('lpPage'))musicMenu81()
}
async function playPin81(r){
 wake();endLP();const token=lpRequest
 $('lpSong').textContent='···'
 try{
 const {audio}=await api('lpPlay',{record:r.id})
 if(token!==lpRequest||!lpOpen())return
 const data=new Int16Array(Uint8Array.from(atob(audio),s=>s.charCodeAt(0)).buffer),buf=ac.createBuffer(1,data.length,22050)
 buf.copyToChannel(Float32Array.from(data,x=>x/32768),0)
 spinLP(buf,r.title,r.artist,r.color)
 }catch{if(token===lpRequest&&lpOpen())$('lpSong').textContent=tr('재생할 수 없는 음반','LP unavailable')}
}
async function musicMenu81(){
 if(playing||spray48||!canPin81())return toast(tr('먼저 작업을 마쳐 줘','Finish your session first'))
 if(editing)closeBox()
 path=null;boardSpeed=0;wake()
 const page=lpPanel('<div id="street81"></div>'),list=$('street81')
 $('lpSong').textContent=tr('거리의 음악','Street records')
 $('lpBy').textContent=places[place]
 function title(s){const el=document.createElement('h3');el.textContent=s;list.append(el)}
 function tile(r,own){
 const row=document.createElement('article')
 row.style.setProperty('--label81',vinylColors[r.color])
 row.innerHTML='<strong>'+esc(r.title)+'</strong><small>'+esc(r.artist)+' · '+r.bpm+' BPM · '+Math.ceil(r.seconds)+'s</small>'+credit79(r)
 const actions=document.createElement('div');actions.className='row'
 function add(label,fn){
 const b=document.createElement('button');b.textContent=label
 b.onclick=async()=>{b.disabled=true;try{await fn()}catch{toast(tr('연결을 확인해 줘','Check connection'))}finally{b.disabled=false}}
 actions.append(b)
 }
 add('▶ '+tr('듣기','Play'),()=>playPin81(r))
 if(own){
 const placed=r.district!=null
 if(placed)row.insertAdjacentHTML('beforeend','<small>⌖ '+esc(places[r.district])+' · '+Math.round(r.x)+', '+Math.round(r.z)+'</small>')
 add(placed?tr('여기로 이동','Move here'):tr('여기 놓기','Place here'),()=>r.drop?dropPlace81(r):pin81(r.id))
 if(placed)add(tr('거두기','Pick up'),async()=>{
 if(!(await api('pinRemove',{record:r.id})).ok)throw Error()
 clear81();await scanPins81();if(page===$('lpPage'))musicMenu81()
 })
 }
 row.append(actions);list.append(row)
 }
 const close=nearby81()
 if(close.length){title(tr('근처 음악','Nearby'));for(const r of close)tile(r,false)}
 title(tr('내 음악 놓기','Place my music'))
 list.insertAdjacentHTML('beforeend','<small>'+tr('거리 음악은 LP 샵에 올리지 않고 이 자리에만 숨길 수 있어. LP 샵 진열은 선택이야.','Street drops stay only where you hide them — listing in the LP shop is optional.')+'</small><p><button onclick="lpPick(true)">＋ '+tr('내 테이프로 거리에 숨기기','Hide a tape on the street')+'</button> <button onclick="lpShop()">♫ SOSA LP SHOP</button></p>')
 try{
 const mine=await api('pinMine')
 if(page!==$('lpPage'))return
 for(const r of mine)tile(r,true)
 }catch{if(page===$('lpPage'))title(tr('내 LP를 불러오지 못했어','Library unavailable'))}
}
