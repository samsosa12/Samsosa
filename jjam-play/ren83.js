// REN shares the same renderer as the dressing room. Keep the model while drawing.
const renKind83=fit=>fit===0?'pants':fit===40?'hat':fit===41?'shoe':'shirt'
let renRoom83
function printRoom83(){
 if(renRoom83)return renRoom83
 const room=renRoom83=new T.Group(),light='!#ffe1b6',steel='#3c5360',rack='#22212f',oak='#a36f51'
 box(room,0,2,-2.2,16,8,.15,'#1b2630')
 box(room,0,-.079,0,16,.12,10,'#342c35')
 for(let i=-10;i<=10;i++){
 box(room,i*.34,2,-2.09,.316,7,.03,i%2?'#233342':'#263746')
 box(room,i*.34,-.014,0,.331,.018,7,i%2?'#735747':'#684f43')
 }
 for(const d of [-1,1]){
 const u=d*1.56
 box(room,d*.89,1.45,-1.92,.026,3.2,.04,light)
 for(const x of [-.44,.44])box(room,u+x,1,-1.45,.033,2,.06,steel)
 for(const y of [.18,.45,1.96])box(room,u,y,-1.43,.95,.05,.49,oak)
 for(let j=0;j<6;j++){
 const c=['#c8765b','#945362','#e9ca9e','#7ca7a5','#465670','#325061'][j],x=u-.34+j*.135
 if(d<0){
 cyl(room,x,1.851,-1.38,.014,.151,.014,steel)
 box(room,x,1.43,-1.38,.097,.66,.37,c)
 box(room,x,1.59,-1.21,.103,.31,.2,c).rotation.x=-.41
 }else{
 if(j%2===0)box(room,u,.72+j*.22,-1.43,.87,.04,.43,oak)
 for(let l=0;l<3;l++){
 const y=.84+Math.floor(j/2)*.44
 box(room,u+(j%2?.205:-.205),y+l*.087,-1.4,.37,.084,.39,c)
 }
 }
 cyl(room,x,2.13,-1.38,.055,.28,.055,c)
 cyl(room,x,2.293,-1.38,.052,.045,.052,rack)
 cyl(room,x,2.158,-1.38,.056,.075,.056,'#eee7cb')
 }
 }
 cyl(room,0,-.005,0,.825,.016,.825,'#332d3b')
 cyl(room,0,.003,0,.764,.009,.764,'#534452')
 const canvas=document.createElement('canvas');canvas.width=640;canvas.height=176
 const g=canvas.getContext('2d')
 g.fillStyle='#ffc98f';g.fillRect(0,0,640,176)
 g.font='italic 900 105px Arial';g.fillStyle='#251f28';g.textAlign='center';g.fillText('REN',320,108)
 g.font='bold 24px Arial';g.fillText('CUSTOM   /   PRINT WORKS',320,151)
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
 const panel=new T.Mesh(new T.PlaneGeometry(1.45,.41),new T.MeshBasicMaterial({map}))
 panel.position.set(0,2.36,-1.94);room.add(panel)
 return room
}
function renPortrait83(v,p){
 const {shape,design,full,angle,patch}=p
 let rig=v.rig83
 if(!rig||rig.shape!==shape){
 rig?.dispose()
 const o=body({...me,design},false,false).o
 const tex=new T.CanvasTexture(patch);tex.colorSpace=T.SRGBColorSpace
 const print=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false})
 const badges=[]
 o.traverse(m=>{if(m.userData.renPrint83){m.material=print;badges.push(m.geometry)}})
 rig=v.rig83={shape,o,tex,dispose(){tex.dispose();print.dispose();badges.forEach(g=>g.dispose())}}
 }
 const w=v.clientWidth||320,h=v.clientHeight||380,aspect=w/h
 const scale=Math.min(2,devicePixelRatio||1,850/Math.max(w,h))
 const width=Math.round(w*scale),height=Math.round(h*scale)
 if(v.width!==width||v.height!==height){v.width=width;v.height=height}
 if(thumbRenderer.domElement.width!==width||thumbRenderer.domElement.height!==height)thumbRenderer.setSize(width,height,false)
 const k=renKind83(design.fit)
 const [y,z,xFit]=full?[1.06,3.99,1.94]:({shirt:[1.146,1.82,1.83],pants:[.522,1.77,1.33],hat:[1.84,1.45,1.28],shoe:[.19,1.18,1.14]})[k]
 thumbCam.aspect=aspect;thumbCam.updateProjectionMatrix()
 thumbCam.position.set(0,y+(k==='shoe'&&!full?.2:.04),Math.max(z,xFit/aspect))
 thumbCam.lookAt(0,y,0)
 rig.tex.image=patch;rig.tex.needsUpdate=true;rig.o.rotation.y=angle
 const room=printRoom83()
 thumbScene.add(room,rig.o)
 try{
 thumbRenderer.render(thumbScene,thumbCam)
 const g=v.getContext('2d');g.clearRect(0,0,width,height);g.drawImage(thumbRenderer.domElement,0,0,width,height)
 }finally{thumbScene.remove(room,rig.o)}
}
function openRen83(){
 const choices=tr(['반팔','긴팔','재킷','바지','모자','신발'],['Tee','Long sleeve','Jacket','Pants','Cap','Shoes'])
 const price=currentStep()==='custom'||!me.designs?.length?0:500
 popup('REN   /   CUSTOM',`<div class=ren83>
 <section class=mirror83><canvas id=labPreview></canvas>
 <div><span>↔ ${tr('밀어 회전','Drag to rotate')}</span><button id=renZoom83>${tr('전신','Full body')}</button></div></section>
 <section class=tools83>
 <div class=kind83>
 <select id=labFit aria-label="${tr('의상','Garment')}">${choices.map((n,i)=>'<option value="'+[12,1,3,0,40,41][i]+'">'+n+'</option>').join('')}</select>
 <select id=base83 aria-label="${tr('내 옷','Owned items')}"></select></div>
 <div id=cut73><canvas width=320 height=320 id=cloth73></canvas></div>
 <div class=paints83>
 <label><input id=labColor type=color value="#303650">${tr('원단','Fabric')}</label>
 <label><input type=color id=dye73 value="#ffac55">${tr('잉크','Ink')}</label>
 <input type=range min=2 max=46 value=12 id=size73 aria-label="${tr('붓 두께','Brush width')}">
 <button id=eraser73 aria-label="${tr('지우개','Erase')}">⌫</button><button id=undo73 aria-label="Undo">↶</button><button id=redo73 aria-label="Redo">↷</button></div>
 <div class=acts83><button id=import73>Ploy</button><button id=stash73>↓ ${tr('저장','Save')}</button><button id=load73>↑ ${tr('열기','Open')}</button>
 <button id=makeDesign class=accent>${tr('제작 · 착용','Make & wear')} ● ${price}</button></div>
 <small id=renStatus83 role=status></small></section></div>`,'renDesk83')
 const c=$('cloth73'),g=c.getContext('2d',{willReadFrequently:true}),view=$('labPreview'),back=[],ahead=[],fit=$('labFit'),base=$('labColor'),ownedPick=$('base83')
 let erase=false,last,turn,angle=0,full=false,scheduled=false,touch=null
 const report=s=>{$('renStatus83').textContent=s}
 const proof=document.createElement('canvas')
 proof.width=192;proof.height=160
 const proofCtx=proof.getContext('2d')
 let stamped=null
 const read=()=>({fit:+fit.value,...(ownedPick.value!==''?{base83:+ownedPick.value}:{}),color:base.value,sleeve:base.value,pocket:base.value,text:'',x:50,y:50,size:96,angle:50})
 function refresh(){
 scheduled=false
 if(view!==$('labPreview')||!$('modal').open)return
 const d=read()
 $('cut73').dataset.fit=fit.value;$('cut73').style.backgroundColor=base.value
 if(touch===null&&!stamped){
 const ink=design73(c)
 proofCtx.clearRect(0,0,192,160);if(ink)decode73(proofCtx,ink)
 stamped=proof
 }
 portrait(view,{design:d,shape:JSON.stringify(d),angle,full,patch:touch===null?stamped:c},'ren83')
 }
 function schedule(){
 if(!scheduled){scheduled=true;requestAnimationFrame(refresh)}
 }
 function list(){
 const k=renKind83(+fit.value)
 ownedPick.innerHTML='<option value="">'+tr('무지','Blank')+'</option>'
 for(let i=k==='hat'?1:0;i<(k==='hat'?hatColors.length:clothing.length);i++){
 if(!owned(k,i)&&me[k]!==i)continue
 if(k==='shirt'&&renFit83(i)!==+fit.value)continue
 const option=document.createElement('option');option.textContent=tr('내 옷 · ','Owned · ')+(garment(k,i,me.sex)||('#'+i));option.value=i;ownedPick.append(option)
 }
 angle=0;schedule()
 }
 fit.onchange=list
 ownedPick.onchange=()=>{
 const k=renKind83(+fit.value)
 if(ownedPick.value!=='')base.value=(k==='hat'?hatColors:clothing)[+ownedPick.value].replace('!','')
 schedule()
 }
 base.oninput=schedule
 $('renZoom83').onclick=e=>{full=!full;e.currentTarget.textContent=full?tr('확대','Detail'):tr('전신','Full body');schedule()}
 view.onpointerdown=e=>{turn=[e.clientX,angle];view.setPointerCapture(e.pointerId)}
 view.onpointermove=e=>{if(turn&&view.hasPointerCapture(e.pointerId)){angle=turn[1]+(e.clientX-turn[0])*.02;schedule()}}
 const snap=()=>g.getImageData(0,0,320,320)
 function checkpoint(){back.push(snap());if(back.length>20)back.shift();ahead.length=0}
 function move(a,b){if(a.length){b.push(snap());g.putImageData(a.pop(),0,0);stamped=null;schedule()}}
 $('undo73').onclick=()=>move(back,ahead);$('redo73').onclick=()=>move(ahead,back)
 function eraseMode(v){erase=v;$('eraser73').classList.toggle('on',erase);$('eraser73').setAttribute('aria-pressed',String(v))}
 $('eraser73').onclick=()=>eraseMode(!erase)
 $('dye73').oninput=()=>eraseMode(false)
 function stroke(e){
 const r=c.getBoundingClientRect(),x=(e.clientX-r.left)*320/r.width,y=(e.clientY-r.top)*320/r.height
 g.globalCompositeOperation=erase?'destination-out':'source-over';g.strokeStyle=$('dye73').value;g.lineWidth=+$('size73').value;g.lineCap='round'
 g.beginPath();g.moveTo(...(last||[x+.01,y]));g.lineTo(x,y);g.stroke();last=[x,y];schedule()
 }
 c.onpointerdown=e=>{if(touch!=null)return;touch=e.pointerId;checkpoint();c.setPointerCapture(touch);last=null;stroke(e)}
 c.onpointermove=e=>{if(touch===e.pointerId)stroke(e)}
 c.onlostpointercapture=c.onpointercancel=c.onpointerup=e=>{if(touch===e.pointerId){touch=null;last=null;stamped=null;schedule()}}
 function load(key){
 if(!localStorage[key])return report(tr('저장한 그림이 없어','No saved artwork'))
 const im=new Image()
 im.onload=()=>{checkpoint();g.globalCompositeOperation='source-over';g.clearRect(0,0,320,320);g.drawImage(im,0,0,320,320)
 if(key===artKey()){let q=snap(),a=q.data;for(let j=0;j<a.length;j+=4)if(a[j]===231&&a[j+1]===221&&a[j+2]===196)a[j+3]=0;g.putImageData(q,0,0)}
 stamped=null;schedule()};im.src=localStorage[key]
 }
 $('import73').onclick=()=>load(artKey());$('load73').onclick=()=>load(artKey()+'ren')
 $('stash73').onclick=()=>{try{localStorage[artKey()+'ren']=c.toDataURL();ding();report(tr('이 기기에 그림 저장 완료','Art saved on this device'))}catch{report(tr('공간 부족','Storage full'))}}
 $('makeDesign').onclick=async()=>{
 const patch=design73(c)
 if(!patch)return report(tr('그림을 그리거나 Ploy에서 가져와 줘','Draw or import from Ploy'))
 const d={...read(),patch}
 if(me.coins<price||me.designs?.length>=8)return report(tr('코인 또는 보관함 확인 · 최대 8벌','Check coins or 8 item limit'))
 if(price&&!await ask97('● 500 ?'))return
 me.coins-=price;(me.designs??=[]).push(d);goal('custom');wearDesign(me.designs.length-1)
 }
 const observer=new ResizeObserver(schedule)
 observer.observe(view)
 $('modal').addEventListener('close',()=>{observer.disconnect();view.rig83?.dispose();view.rig83=null},{once:true})
 list()
}
