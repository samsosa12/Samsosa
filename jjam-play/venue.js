function countryNames73(){places[0]=tr('미국','USA');places[2]=tr('태국','Thailand');places[10]=tr('독일','Germany')}
let boothToken='',radioOut=null,radioBusy=false,radioTaken=false,radioLinks=new Map(),opening73=false
function dropRadio(id){
 const a=radioLinks.get(id);if(!a)return
 a.pc.close();a.src?.disconnect();a.vol?.disconnect();if(a.audio)a.audio.srcObject=null;radioLinks.delete(id)
}
function stopRadio(){
 const token=boothToken;boothToken='';radioOut=null;radioTaken=false
 for(const id of radioLinks.keys())dropRadio(id)
 if(token)api('djRelease',{token}).catch(()=>{})
}
async function openDJ(){
 if(!window.RTCPeerConnection)return toast("WebRTC required")
 if(place!==10&&place!==14)return toast(tr("독일 중앙의 야외 부스에서 시작해 줘","Visit the outdoor booth in Germany"))
 if(opening73||djRoom)return
 const origin=place;wake();opening73=true
 try{
 const r=await api('djClaim')
 if(!r.token)return toast(r.away?tr('부스 옆에서 다시 눌러 줘','Try again near the booth'):tr('다른 DJ가 사용 중이야','Booth occupied'))
 if(place!==origin){api('djRelease',{token:r.token}).catch(()=>{});return}
 stopRadio();boothToken=r.token
 startDeck73()
 radioOut=ac.createMediaStreamDestination();djRoom.sum.connect(radioOut)
 }catch{stopRadio();toast(tr('DJ 연결을 확인해 줘','Check DJ connection'))}finally{opening73=false}
}
async function radioLink(id,token,offer,stamp){
 dropRadio(id)
 const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]})
 const a={pc,token,stamp,since:Date.now()};radioLinks.set(id,a)
 try{
 if(offer){
 pc.addTrack(radioOut.stream.getAudioTracks()[0],radioOut.stream)
 await pc.setRemoteDescription({type:'offer',sdp:offer})
 }else{
 pc.addTransceiver('audio',{direction:'recvonly'})
 pc.ontrack=e=>{
 if(radioLinks.get(id)!==a)return
 const s=new MediaStream([e.track]);a.audio=new Audio();a.audio.muted=true;a.audio.srcObject=s;a.audio.play().catch(()=>{})
 a.src=ac.createMediaStreamSource(s);a.vol=ac.createGain();a.vol.gain.value=0;a.src.connect(a.vol).connect(destination(ac))
 }
 }
 await pc.setLocalDescription(offer?await pc.createAnswer():await pc.createOffer())
 if(pc.iceGatheringState!=='complete')await new Promise(ok=>{pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')ok()};setTimeout(ok,2500)})
 if(radioLinks.get(id)===a)await api('djSignal',{token,listener:id,stamp,sdp:pc.localDescription.sdp})
 }catch{if(radioLinks.get(id)===a)dropRadio(id)}
}
async function pollRadio(){
 const origin=place,dist=place===14?Math.hypot(px+15,pz+16):Math.hypot(px,pz+2)
 if(!live||place!==10&&place!==14||dist>=23){
 if(boothToken&&djRoom)closeBox()
 if(radioTaken||radioLinks.size||boothToken)stopRadio()
 return
 }
 if(!ac||radioBusy||opening73||typeof RTCPeerConnection==='undefined')return
 radioBusy=true
 try{
 const token=boothToken,r=await api('djPoll',{token})
 if(token!==boothToken||place!==origin)return
 if(token){
 if(!r.host){closeBox();return}
 for(const q of r.requests)if(radioLinks.get(q.listener)?.stamp!==q.stamp)radioLink(q.listener,token,q.offer,q.stamp)
 for(const [id,a] of radioLinks)if(['failed','closed','disconnected'].includes(a.pc.connectionState))dropRadio(id)
 }else{
 radioTaken=!!(r.token||r.busy)
 const a=radioLinks.get('listen')
 if(!r.token)return dropRadio('listen')
 if(!a||a.token!==r.token||a.pc.connectionState==='failed'||a.pc.connectionState!=='connected'&&Date.now()-a.since>16000)radioLink('listen',r.token)
 else if(r.answer&&a.pc.signalingState==='have-local-offer')await a.pc.setRemoteDescription({type:'answer',sdp:r.answer})
 else a.vol?.gain.setTargetAtTime(prefs.friends*clamp((23-dist)/13,0,1),ac.currentTime,.14)
 }
 }catch{}finally{radioBusy=false}
}
setInterval(pollRadio,1300)
places[13]='PLOY GALLERY';skies[13]=['#151316','#48403b','#ad9680']
function ploy73(){
 popup('PLOY · ART',`<button class=accent onclick="artBoard(false)">✎ ${tr('작품 그리기','Studio')}</button><button onclick="gallery()">♡ ${tr('전체 작품 · 투표','Collection · Vote')}</button><button onclick="enter(13,[13,0,8,0,.02,Math.PI])">▥ ${tr('전시 입장','Enter gallery')}</button><p>${tr('좋아요 1개부터 전시 후보가 돼요. 정면에는 최다 득표작을, 나머지 19곳에는 매일 추첨한 작품을 걸어요.','One vote qualifies an artwork. The top piece takes center stage. The other 19 rotate daily.')}</p>`)
}
function like73(v,b){
 b.textContent=(v.liked?'♥ ':'♡ ')+(v.likes||0);b.disabled=!!(v.mine||v.liked)
 b.onclick=async()=>{b.disabled=true;try{const r=await api('artLike',{art:v.id});v.likes=r.likes;v.liked=true;like73(v,b);ding()}catch{b.disabled=false;toast('Offline')}}
}
function artView73(v){
 popup(v.artist,'<img id=largeArt73 style="width:100%;max-height:58dvh;object-fit:contain"><button id=heart73></button><button onclick="gallery()">Gallery</button>')
 $('largeArt73').src=v.picture;like73(v,$('heart73'))
}
function museum73(){
 const hall=scene
 const stone='#e7dcc7',oak='#573d2c',brass='#cfaa64'
 box(base,0,-.14,-2,40,.28,32,'#a48770')
 for(let j=-18;j<=18;j++)box(base,j,.001,-2,.015,.003,32,oak)
 box(base,0,7,-2,40,.24,32,stone)
 for(let d of [-1,1]){
 box(base,d*19,3,-2,.4,8,32,stone)
 box(base,0,3,d===1?11.8:-16.8,39,8,.5,d===1?stone:'#243f39')
 for(let x=-14;x<=14;x+=4)box(base,x,6.8,-2,.16,.2,29,'!#ffebbc')
 for(let z of [-6,3]){
 const plinth=group(base,d*7,0,z)
 box(plinth,0,.6,0,1.7,1.2,1.7,stone);box(plinth,0,1.22,0,1.74,.06,1.74,brass)
 for(let j=0;j<18;j++){const a=j*.25+d;ball(plinth,.35*Math.sin(a),1.36+j*.109,.28*Math.cos(a),.54,.11,.29,j%5?oak:brass).rotation.y=a}
 }
 }
 sign(0,4.62,-16.41,'P L O Y    /    SELECTED  WORKS',9,1)
 sign(0,2.5,11.45,'EXIT',3,.75,false)
 const frames=[]
 function frame(x,z,angle,size){
 const f=group(scene,x,2.24,z);f.rotation.y=angle
 box(f,0,0,0,size+.4,size*.75+.4,.16,frames.length?oak:brass)
 box(f,0,0,.09,size+.21,size*.75+.21,.04,'#fff6e5')
 box(f,0,size*.375+.45,.24,size*.64,.07,.19,'!#ffd790')
 const spot=roomSpot(x+Math.sin(angle)*1.5,z+Math.cos(angle)*1.5,'PLOY · ART',gallery)
 frames.push({f,size,spot})
 }
 frame(0,-16.4,0,4.9)
 for(const d of [-1,1]){
 for(const x of [6,11,16])frame(d*x,-16.4,0,3.35)
 for(const z of [-12,-7,-2,3,8])frame(d*18.65,z,-d*Math.PI/2,3.2)
 }
 for(const x of [-13,-7,9])frame(x,11.4,Math.PI,3.5)
 roomSpot(0,9.7,'EXIT',()=>me.indoor78===13?enter(14,[14,23,47,Math.PI,0,0]):enter(2,[2,20,8,0,0,Math.PI]))
 optimize(base);resize3()
 api('exhibition').then(list=>list.forEach((v,i)=>{
 if(scene!==hall||!frames[i])return
 const {f,size,spot}=frames[i]
 spot.n=(i?'':'★ ')+v.artist+' · ♥ '+v.likes;spot.action=()=>artView73(v)
 const image=new Image()
 image.onload=()=>{
 if(scene!==hall)return
 const tex=new T.Texture(image);tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true
 const art=new T.Mesh(new T.PlaneGeometry(size,size*.75),new T.MeshBasicMaterial({map:tex}))
 art.userData.temp=true;art.position.z=.125;f.add(art)
 };image.src=v.picture
 })).catch(()=>toast('Gallery offline'))
}
function design73(c){
 const t=document.createElement('canvas');t.width=t.height=48
 const g=t.getContext('2d');g.drawImage(c,0,0,48,48)
 const pixels=g.getImageData(0,0,48,48).data,palette=[],codes=[]
 for(let i=0;i<pixels.length;i+=4){
 if(pixels[i+3]<70){codes.push(0);continue}
 const color=Array.from(pixels.slice(i,i+3))
 let k=palette.findIndex(a=>a.every((v,j)=>v===color[j]))
 if(k<0&&palette.length<15)k=palette.push(color)-1
 if(k<0){let best=Infinity;palette.forEach((a,n)=>{let dist=a.reduce((s,v,j)=>s+(v-color[j])**2,0);if(dist<best){best=dist;k=n}})}
 codes.push(k+1)
 }
 if(!palette.length)return null
 let data=''
 for(let i=0;i<codes.length;i+=2)data+=String.fromCharCode(codes[i]*16+codes[i+1])
 return palette.map(a=>a.map(x=>x.toString(16).padStart(2,'0')).join('')).join('').padEnd(90,'0')+btoa(data)
}
function decode73(g,str){
 const bytes=atob(str.slice(90))
 for(let i=0;i<2304;i++){
 const v=bytes.charCodeAt(i>>1),color=i%2?v&15:v>>4
 if(color){g.fillStyle='#'+str.slice((color-1)*6,color*6);g.fillRect(i%48*4,Math.floor(i/48)*160/48,4.1,3.45)}
 }
}
function customLab(){openRen83()}
