let jet84=false,thrust84=false,ski84=false,dive84=0,cast84=null,wind84=null
const water84=()=>place===16&&terrain84?.water(px,pz)
const swim84=()=>water84()&&!ski84&&!jet84&&!jumpY&&!ride
const mode84=()=>jet84?1:ski84?2:swim84()?3:cast84?4:(typeof spray48!=='undefined'&&spray48&&!inspection?5:0)
function reset84(){
 if(cast84)endFish84()
 jet84=thrust84=ski84=false;holdJump=null;grade84=dive84=0
 jetSound84(false)
}
function jetSound84(on){
 if(!on){if(wind84){const {o,g}=wind84;g.gain.setTargetAtTime(0,ac.currentTime,.04);o.stop(ac.currentTime+.2);wind84=null}return}
 if(!ac)return
 if(!wind84){
 const o=ac.createOscillator(),g=ac.createGain(),f=ac.createBiquadFilter()
 o.type='sawtooth';f.frequency.value=430;g.gain.value=0;o.connect(f).connect(g).connect(monitor74(ac));o.start();wind84={o,g}
 }
 wind84.o.frequency.setTargetAtTime(thrust84?97:63,ac.currentTime,.08)
 wind84.g.gain.setTargetAtTime(.058*(prefs.env??1),ac.currentTime,.08)
}
function jetToggle84(){
 if(!unlocked('piano'))return journal()
 if(cast84||ski84||playing||slide||swim84())return
 if(ride)rideToggle(true)
 if(ride)return
 wake();jet84=!jet84;thrust84=false;runLine.air=null
 if(!jet84){jetSound84(false);toast(tr('제트팩 OFF · 걷기','Jetpack OFF · walk'))}
 else toast(tr('점프 꾹 · 상승　떼기 · 하강','Hold jump to ascend · release to descend'))
}
function skiToggle84(){
 if(ski84){ski84=ride=false;rideUI();jumpY=upV=0;return}
 if(!unlocked('piano'))return journal()
 if(place!==16||pz<51.6||cast84||jet84||jumpY)return
 pz=Math.max(pz,55.6);level84=elevation84(px,pz);ski84=ride=true;dive84=0;rideUI();ding()
}
const species84=[['멸치','Anchovy'],['망둑어','Goby'],['청어','Herring'],['고등어','Mackerel'],['나비고기','Butterflyfish'],['쥐치','Filefish'],['쏠배감펭','Lionfish'],['돌돔','Knifejaw'],['바라쿠다','Barracuda'],['전갱이','Jack'],['황금도미','Golden bream'],['대왕그루퍼','Giant grouper']]
function fishStart84(){
 if(cast84)return endFish84()
 if(!unlocked('piano'))return journal()
 if(place!==16||pz<50||pz>=54.08||jet84||ski84||jumpY)return
 if(ride)rideToggle(true)
 const fish=terrain84.fish.filter(m=>m.visible&&Math.abs(m.position.x-px)<17)
 if(!fish.length)return toast(tr('해변 중앙 산호초에서 낚시할 수 있어 · X ±10','Try the central reef · X ±10'))
 const target=fish[Math.floor(Math.random()*fish.length)],rank=terrain84.fish.indexOf(target),name=species84[rank][+en]
 const line=new T.Line(new T.BufferGeometry().setFromPoints([new v3(),new v3()]),new T.LineBasicMaterial({color:'#fff4bd'}));line.frustumCulled=false;scene.add(line)
 cast84={target,rank,line,name,t:0,pressure:.32,progress:.22,hold:false,bite:1+Math.random()*2}
 heading=Math.atan2(target.position.x-px,target.position.z-pz);yaw=heading-Math.PI;pitch=.22
 $('angling84').hidden=false;wake()
}
function endFish84(){
 if(!cast84)return
 const {line}=cast84;line.removeFromParent();line.geometry.dispose();line.material.dispose();cast84=null;$('angling84').hidden=true
}
function fishFrame84(){
 const f=cast84
 if(!f||$('modal').open)return
 const {target,rank,name,line}=f
 f.t+=delta
 const p=line.geometry.attributes.position
 p.setXYZ(0,px+1.7*Math.sin(heading),level84+2.24,pz+1.7*Math.cos(heading))
 p.setXYZ(1,...target.position.toArray());p.needsUpdate=true
 const t=f.t-f.bite,band=.225-.009*rank,mid=.5+.21*Math.sin(t*(1.35+rank*.11))+.06*Math.sin(t*4)
 const buzz=ms=>navigator.vibrate?.(ms)
 if(t<0){$('catch84').textContent=tr('찌가 움직일 때까지 기다려…','Waiting for a bite…');return}
 if(!f.bit){buzz([50,40,70]);ding();f.bit=true}
 if(!f.hooked){
 $('catch84').textContent=tr('입질! 지금 누르기','Bite! Tap now')
 if(t>2.6-rank*.08){endFish84();return toast(tr('물고기가 도망갔어','Missed the bite'))}
 if(f.hold)f.hooked=true
 return
 }
 f.pressure=clamp(f.pressure+delta*((f.hold?.65:-.53)+.13*Math.sin(t*6)),0,1)
 const ok=Math.abs(mid-f.pressure)<band
 if(ok&&!f.ok)buzz(15);f.ok=ok
 f.progress+=delta*(ok?.36-rank*.013:-.13)
 $('catch84').textContent=name+' · '+tr('꾹 눌렀다 떼며 초록 유지','Hold / release to stay green')+' '+Math.round(100*f.progress)+'%'
 $('band84').style.cssText='left:'+100*(mid-band)+'%;width:'+200*band+'%'
 $('needle84').style.left=100*f.pressure+'%'
 if(f.progress<=0||f.progress>=1){
 if(f.progress>=1){
 const coins=28+rank*9
 catch85(rank,coins)
 target.visible=false;setTimeout(()=>target.visible=true,24000)
 }else toast(tr('줄이 풀렸어 · 다시 도전!','Escaped! Try again'))
 endFish84()
 }
}
function motion84(t){
 if(area84()){continent.dome.position.set(px,level84,pz);terrain84.frame?.(t)}
 if(!live)return
 if(place===16&&water84()&&ride&&!ski84&&!jumpY){ride=false;rideUI()}
 if(jet84){
 upV=clamp(upV+(thrust84?17:-10)*delta,-4.4,9)
 jumpY=clamp(jumpY+upV*delta,0,place===14?Math.max(0,76-ramp(px,pz)):54)
 if(!jumpY)upV=0
 jetSound84(jumpY>0)
 }
 if(swim84())dive84=clamp(dive84+delta*(thrust84?.85:-.72),0,1.28)
 else dive84=0
 if(cast84)fishFrame84()
 const shelf=$('tools84')
 const controls=place===14||onLand(place)||area84()
 shelf.hidden=!controls
 $('grab85').hidden=!ride||ski84||!controls
 $('grab85').classList.toggle('on',wantsGrab85())
 $('jet84').hidden=!controls||ski84||swim84()||!!cast84
 $('jet84').classList.toggle('on',jet84)
 $('ski84').hidden=place!==16||jet84||!!cast84
 $('ski84').disabled=!ski84&&pz<51.6
 $('ski84').classList.toggle('on',ski84)
 $('rod84').hidden=place!==16||jet84||ski84||swim84()
 $('rod84').disabled=pz<50||pz>=54.08
 $('rod84').classList.toggle('on',!!cast84)
 if(swim84()&&!thrust84&&!$('modal').open&&!$('leapBtn').dataset.dive){$('leapBtn').dataset.dive='1';toast(tr('점프 꾹 · 잠수　떼기 · 수면','Hold jump to dive · release to surface'))}
 if(!swim84()&&$('leapBtn').dataset.dive)delete $('leapBtn').dataset.dive
}
function vehicle84(a,mode,t,id){
 if(a.rig84){a.rig84.visible=!!mode&&mode===a.rig84.userData.kind}
 if(!mode)
  if(a.rig84?.userData.kind){if(returnRig85(a,t))return}
  else{a.lastMode85=0;return}
 if(!mode||mode===3)a.lastMode85=0
 if(!mode)return
 if(mode===3){
 a.pack.visible=false;a.shadow.visible=false;a.o.rotation.x=1.22;a.o.position.y+=.63+.07*Math.sin(t*4)
 a.arms.forEach(({arm,elbow},i)=>{arm.rotation.x=t*4+i*Math.PI;arm.rotation.z=(i?1:-1)*.4;elbow.rotation.x=-.6})
 a.legs.forEach(({leg},i)=>leg.rotation.x=.38*Math.sin(7*t+Math.PI*i))
 return
 }
 const c=(id>=13?gearColor[id]||['#e3afff','#fc6677','#aaf7ff','#fee18a'][id%4]:id>=4?gemColors[id-4]:palette[id])||'#88dbee',light=id?'!'+c:'!#6fffe4'
 rigFrame85(a,mode,t,id,c,light)
}
function tools84(){
 const b=document.createElement('aside');b.id='tools84';b.hidden=true
 for(const [id,title,fn,path] of [
 ['rod84','낚시 · Fishing',fishStart84,'M3 21 16 3h5v13q0 6-5 1l2-1M5 15l4 3'],
 ['ski84','제트스키 · Jet ski',skiToggle84,'M2 12h8l4-5h7l-5 9H5ZM14 7l-3-4H8M2 20q3-3 7 0t7 0 6 0'],
 ['jet84','제트팩 · Jetpack [Z]',jetToggle84,'M4 15V6l3-4 3 4v9ZM14 15V6l3-4 3 4v9ZM7 18v4m10-4v4M10 9h4']]){
 const el=document.createElement('button');el.id=id;el.title=title;el.setAttribute('aria-label',title);el.onclick=fn;el.innerHTML='<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg>';b.append(el)
 }
 grabUI85(b);document.body.append(b);document.body.insertAdjacentHTML('beforeend','<div id=angling84 hidden><b id=catch84></b><div><i id=band84></i><em id=needle84></em></div><button id=reel84>REEL</button></div>')
 const r=$('reel84')
 r.onpointerdown=e=>{if(cast84){cast84.hold=true;r.setPointerCapture(e.pointerId)}}
 r.onlostpointercapture=()=>{if(cast84)cast84.hold=false}
}
window.addEventListener('blur',()=>{thrust84=false;if(cast84)cast84.hold=false})
if(document.body.nodeType===1)tools84()
