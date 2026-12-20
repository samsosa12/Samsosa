// FLOW · Each obstacle is identified in world coordinates, independent of scene reloads.
const runLine={n:0,total:0,end:0,air:null,clean:0,boost:0,flash:0,passes:new Map(),recent:new Map(),sparks:[],tint:'#8cffe2'}
const circuit=[-33,-22,-11,0,11,22,33],laneZ=6.4
const flowFX=document.createElement('canvas'),flowPanel=document.createElement('div')
flowFX.id='rushFX';flowPanel.id='flowPanel'
flowPanel.innerHTML='<section><strong></strong><b></b><span></span></section><small></small><div><i></i></div>'
flowPanel.hidden=flowFX.hidden=true
document.body.append(flowFX,flowPanel)
const calmFX=matchMedia('(prefers-reduced-motion: reduce)')
const courseNames={0:'BK STEPS',1:'ALLEY RUN',2:'BAMBOO LINE',4:'NEON RAIL',5:'TIDAL ROCK',6:'RED DUST',7:'GRASS RIDGE',10:'WERK LINE'}
function makeCourse(i){
 if(!courseNames[i])return
 let color=['#ffb256','#ff7771','#89fbd2',null,'#6dfbff','#fff1ae','#ffc37f','#edff98'][i===10?4:i]
 passage(i);roofLine(i);let lit='#'+new T.Color(color).getHexString();buildStreet(i,lit)
 for(let j=0;j<circuit.length;j++){
 let x=circuit[j]+[0,1,-1,2,-2,1,-1][j],z=[6.35,8.25,6.55,9.15,6.6,8.1,6.3][(j+i)%7],h=[.57,.49,.57,0,.68,.62,.57,.51][i===10?4:i]
 let kind=['stairs','crate','log','','rail','rock','gate','hill'][i===10?4:i]
 if(i===5){x*=.74;z+=.3}
 if(Math.abs(x-12)<2&&z>7)z=6.25
 if(j===3||j===5){
 const c=['#946756','#553346','#996637','','#313563','#716155','#924929','#779044'][i===10?4:i]
 h=j===3?.88:.68
 for(let n=-2;n<=2;n++){
 let y=h-.11*Math.abs(n)
 box(base,x+n*.34,y/2,z,.345,y,1.27,c)
 box(base,x+n*.34,y,z,.345,.042,1.28,i===4?lit:'#eed8b3')
 }
 obstacles.push([x,z,.91,h,'ledge']);continue
 }
 let marker=[x,z,.75,h,kind];obstacles.push(marker)
 if(i===0)for(let k=0;k<3;k++){box(base,x,.095+.19*k,z,1.4-.4*k,.19,1.55,'#495165');box(base,x,.19+.19*k,z,1.42-.4*k,.025,1.59,lit)}
 if(i===1){box(base,x,.245,z,1,.49,1.48,'#b83e36');for(let n of [-1,1])for(let k=-2;k<=2;k++)box(base,x+.502*n,.24,z+.25*k,.02,.12,.13,'#461e25');box(base,x,.51,z,.98,.05,1.48,lit)}
 if(i===2){for(let k of [-1,1]){cyl(base,x+k*.21,.21,z,.215,1.62,.215,'#a3693e').rotation.x=Math.PI/2;cyl(base,x,.44,z,.17,1.65,.17,'#d08b55').rotation.x=Math.PI/2;cyl(base,x,.44,z+k*.53,.18,.075,.18,lit).rotation.x=Math.PI/2}}
 if(i===4||i===10){for(let k of [-1,1]){box(base,x,.33,z+k*.69,.14,.66,.14,dark);box(base,x,.66,z,.12,.06,1.68,lit);box(base,x,.38,z,.08,.05,1.47,'#6b4a7a')}}
 if(i===5){for(let d=-1;d<=1;d++)ball(base,x,.08,z+d*.46,.62,.53-.13*Math.abs(d),.45,'#655060');box(base,x,.606,z,.32,.04,.44,lit)}
 if(i===6){box(base,x,.27,z,.24,.54,1.54,'#b94628');for(let d=-2;d<=2;d++)box(base,x,.29,z+.3*d,.25,.21,.14,ivory).rotation.x=.37}
 if(i===7){ball(base,x,0,z,.91,.52,.95,'#689937');for(let k=-2;k<=2;k++)ball(base,x,.5-.026*k*k,z+.22*k,.053,.064,.045,lit)}
 }
 for(let d of [-1,1]){
 box(base,d*38,1.28,8.08,.08,2.56,.08,dark)
 sign(d*38,2.42,8.08,courseNames[i],3.2,.6)
 }
}
function startLine(){
 if(!courseNames[place]&&place!==14&&!area84())return
 if(playing)instrument()
 closeBox();if(!ride)rideToggle(true)
 navigate(-38,laneZ,courseNames[place])
 path.flow=true
 say(tr('출발 지점으로 이동 중','Heading to the start'))
}
function lineTip(){say(tr('착지 후 5초 안에 다음 기술 연결','Chain your next trick within 5s'));setTimeout(()=>{if(!path)say('')},5000)}
function flowAir(){
 repeat83=null
 if(!ride||playing||path||!courseNames[place]&&place!==14&&!area84())return
 runLine.air={x:px,z:pz,start:ramp(px,pz),peak:0,items:new Set(),failed:false}
}
function flowKey(a){return place+'/'+a[0].toFixed(2)+'/'+a[1].toFixed(2)}
function flowBase(n){return n>=20?40:n>=10?25:n>=5?15:n>=3?10:5}
function flowRank(n){return n>=20?'UNREAL':n>=10?'FLOW':n>=5?'GROOVE':n>=3?'SMOOTH':'NICE'}
function awardFlow(key,label,bonus,perfect=false){
 let f=runLine,now=performance.now()
 if(!ride||playing||path||switched||leaving||!courseNames[place]&&place!==14&&!area84())return
 if(now<f.recent.get(key))return
 if(f.n&&now>=f.end)bankFlow()
 f.recent.set(key,now+20000)
 f.clean=perfect?f.clean+1:0
 if(f.clean>=2){bonus+=10;label+=' · PERFECT'}
 f.n++;let amount=clamp(Math.round((flowBase(f.n)+bonus)*.135),1,12)
 f.total+=amount;f.end=now+5000;f.flash=1
 f.tint=f.n>=20?'#ff82e1':f.n>=10?'#ffba40':f.n>=5?'#f4ff78':'#82ffe1'
 flowPanel.dataset.best=f.n>Math.max(1,me.flowBest||0)?'yes':'no';flowPanel.hidden=false;flowPanel.style.setProperty('--tone',f.tint)
 flowPanel.querySelector('strong').textContent='×'+f.n
 flowPanel.querySelector('b').textContent=flowRank(f.n)
 flowPanel.querySelector('span').textContent='● '+f.total
 flowPanel.querySelector('small').textContent=label+'  +'+amount
 flowPanel.querySelector('i').style.transform='scaleX(1)'
 if(!calmFX.matches)flowPanel.querySelector('section').animate([{transform:'scale(1.38) skewX(-8deg)'},{transform:'scale(.94)'},{transform:'scale(1)'}],{duration:310})
 f.burst=true
 if(!ac)return
 let note=220*2**(([0,3,5,7,10][(f.n-1)%5]+12*Math.min(2,Math.floor((f.n-1)/5)))/12)
 for(let j=0;j<(f.n%5===0?3:1);j++){
 let o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+j*.049
 o.frequency.value=note*(j===1?1.25:j===2?1.5:1)
 g.gain.value=0;g.gain.linearRampToValueAtTime(.23*prefs.env,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+.31)
 o.connect(g).connect(monitor74(ac));o.start(t);o.stop(t+.32)
 }
}
function bankFlow(){
 let f=runLine,sum=f.total,count=f.n
 f.n=f.total=f.end=f.clean=0;flowPanel.hidden=true
 if(!sum||switched||leaving)return
 const best=count>Math.max(1,me.flowBest||0),peak=sum>(me.flowPeak||0)&&!!me.flowPeak
 me.flowPeak=Math.max(me.flowPeak||0,sum)
 me.coins+=sum;me.flowBest=Math.max(me.flowBest||0,count);me.flowCoins=(me.flowCoins||0)+sum
 keep();payout(sum,'FLOW ×'+count+(best?tr(' · 최고 콤보!',' · NEW BEST'):peak?tr(' · 최다 코인!',' · BEST RUN'):''))
 document.querySelectorAll('.flowRecords').forEach(el=>el.outerHTML=flowRecords())
}
function clearFlow(){
 unhook(false,true);noHook=pushOff=0;
 bankFlow();runLine.air=null;runLine.passes.clear();runLine.sparks=[];runLine.boost=runLine.flash=0;flowFX.hidden=true
}
function flowLand(){
 let f=runLine,a=f.air;f.air=null
 if(!a||a.failed||!ride||path||playing)return
 let dx=px-a.x,dz=pz-a.z,dist=Math.hypot(dx,dz)
 if(dist<1.8)return
 let high=a.peak>=1.28,spin=high&&Math.abs(spinY)>=Math.PI*2,flip=high&&a.flip?.elapsed>=a.flip?.duration,pipe=a.start>1.55&&a.peak>3
 const freeze=high&&a.grabTime85>=.18,kick=high&&a.kick>=.25,tricks=Number(freeze)+Number(kick)+Number(spin)+Number(!!flip),bonus=15*tricks+(pipe?20:0)+(tricks?Math.floor((a.peak-1.28)*8):0)+(tricks>=2?15:0)
 let title=[freeze&&'FREEZE',kick&&'KICKFLIP',spin&&'360°',flip&&('BACKFLIP'+(a.rotations85>1?' ×'+a.rotations85:'')),pipe&&'HIGH AIR'].filter(Boolean).join(' + ')
 const scored=(key,name,extra,clean)=>{
 let n=f.n
 awardFlow(key,name,bonus+extra,clean)
 if(f.n>n&&tricks>=2)awardFlow(key+'/link',title,5)
 }
 for(let o of a.items){
 let [x,z,r,h,kind]=o
 let u=((x-a.x)*dx+(z-a.z)*dz)/(dist*dist)
 if(u<=0||u>=1||Math.hypot(px-x,pz-z)<r||Math.hypot(a.x-x,a.z-z)<r)continue
 let miss=Math.hypot(x-a.x-dx*u,z-a.z-dz*u)
 if(miss>r)continue
 let clean=miss<r*.68&&Math.abs(.5-u)<.23
 scored(flowKey(o),(kind||'bench').toUpperCase()+(title?' · '+title:''),kind?0:5,clean)
 return
 }
 if(pipe||tricks)scored(place+'/air/'+Math.floor((a.x+43)/10),title,0,false)
}
function flowPass(ox,oz){
 const f=runLine
 if(!ride||path||jumpY||upV||playing||!courseNames[place]&&place!==14&&!area84()){f.passes.clear();return}
 for(let o of obstacles){
 if(o[4]==='solid')continue
 let [x,z,r]=o,dist=Math.hypot(px-x,pz-z),p=f.passes.get(o)
 if(!p){if(dist<r+.9&&dist>=r)f.passes.set(o,{x:ox,z:oz,low:dist});continue}
 p.low=Math.min(p.low,dist)
 if(dist<r+.9)continue
 f.passes.delete(o)
 if(p.low>=r&&p.low<r+.22&&(p.x-x)*(px-x)+(p.z-z)*(pz-z)<0)awardFlow(flowKey(o),'CLOSE CALL',5)
 }
}
function showDay(){return Math.floor(((offset?jamNow():Date.now())+9*3600000)/86400000)}
function flowGuide(){
 popup('FLOW COMBO','<h3>'+tr('5초 안에 다음 장애물 넘기','Clear another obstacle within 5s')+'</h3><p>'+tr('지도에서 FLOW를 누르면 출발점으로 이동해. 장애물 너머에 착지해. 펜스 방향으로 뛰어 올라타거나 벽에 비스듬히 점프해 봐. 다시 점프하면 튕겨 나와. PC는 W와 Space, 모바일은 스틱과 점프. 공중에서 좌우를 길게 눌러 회전해.','Use FLOW on the map. Clear obstacles, land along a rail or jump diagonally at a wall. Jump again to pop off. W + Space or stick + Jump. Hold left or right in the air to spin.')+'</p><p>×1　1 ●　·　×3　1 ●　·　×5　2 ●<br>×10　3 ●　·　×20　5 ●</p><p>'+tr('공중에서 점프를 다시 누르면 백덤블링, 꾹 누르면 연속 회전. 왼쪽 Shift 또는 프리즈를 길게 누르면 보드를 잡아. A·D나 스틱으로 좌우 회전해 봐. 1.28m 높이와 1.8m 거리를 넘겨 착지하면 기술 보너스가 붙어. 판정당 최대 12코인. 같은 장애물은 20초 후에 다시 인정돼. 5초가 지나거나 내리면 정산돼.','Press Jump in the air for a backflip, hold to repeat. Hold left Shift or Freeze to grab. Rotate with A/D or the stick. Clear 1.28m height and 1.8m distance for trick bonuses. Up to 12 coins per score. Each obstacle resets after 20s. Bank after 5s or dismount.')+'</p>'+(courseNames[place]?'<button class=accent onclick="startLine()">▶ '+courseNames[place]+'</button>':''))
}
function flowFrame(speed,t){
 const f=runLine,now=performance.now()
 if(f.n){if(f.end<=now)bankFlow();else flowPanel.querySelector('i').style.transform='scaleX('+clamp((f.end-now)/5000,0,1)+')'}
 let active=ride&&!playing&&!$('modal').open
 f.boost+=((active?clamp((speed-3)/5.8,0,1):0)-f.boost)*(1-Math.exp(-delta*6))
 f.flash=Math.max(0,f.flash-delta*2.8)
 if(calmFX.matches)f.burst=false; if(!active||calmFX.matches||(!f.burst&&f.boost<.05&&!f.sparks.length)){flowFX.hidden=true;return}
 flowFX.hidden=false
 const w=innerWidth,h=innerHeight,ctx=flowFX.getContext('2d')
 if(flowFX.width!==w||flowFX.height!==h){flowFX.width=w;flowFX.height=h}
 ctx.clearRect(0,0,w,h)
 let s=f.boost,accent=me.case?gearColor[me.case]||f.tint:f.tint
 const rear=hero.deck?.matrixWorld||hero.o.matrixWorld
 const v=new v3(0,-.04,-.87).applyMatrix4(rear).project(cam)
 let x=(v.x*.5+.5)*w,y=(.5-v.y*.5)*h
 if(slide&&f.sparks.length<55)for(let i=0;i<4;i++)f.sparks.push({x,y,vx:(Math.random()-.5)*300,vy:40+Math.random()*230,age:0,life:.18+Math.random()*.2,col:i%2?f.tint:"#ffba52"})
 if(f.burst){
 f.burst=false
 for(let j=0;j<Math.min(68,32+f.n*2);j++){
 let a=Math.random()*1.36,force=(.4+Math.random())*Math.min(w*.81,520)
 f.sparks.push({x,y,vx:Math.cos(a)*force*(j%2?-1:1),vy:-Math.sin(a)*force,age:0,life:.26+Math.random()*.38,col:[f.tint,'#fff8c5','#ff9846','#ffffff'][j%4]})
 }}
 ctx.globalCompositeOperation='lighter'
 if(s>.04){
 for(let j=0;j<48;j++){
 let a=j*2.39996,u=(j*.618+t*(1.13+.09*(j%5)))%1
 let vx=Math.cos(a)*w*.72,vy=Math.sin(a)*h*.72
 let start=.49+u*.49,len=(.03+.026*(j%4)+.12*f.flash)*s
 ctx.globalAlpha=(.12+.29*f.flash)*Math.sin(u*Math.PI)*s;ctx.strokeStyle=j%3?'#ffffff':accent;ctx.lineWidth=j%5?1.3:2.6
 ctx.beginPath();ctx.moveTo(w*.5+vx*start,h*.48+vy*start);ctx.lineTo(w*.5+vx*(start+len),h*.48+vy*(start+len));ctx.stroke()
 }
 if(place!==3){
 for(let d of [-1,1]){
 let end=new v3(0,-.05,-.87-1.7*s).applyMatrix4(rear).project(cam)
 let dx=(end.x-v.x)*w*.5,dy=(v.y-end.y)*h*.5
 const trail=ctx.createLinearGradient(x,y,x+dx,y+dy)
 trail.addColorStop(0,accent);trail.addColorStop(1,'transparent');ctx.strokeStyle=trail
 for(let j=0;j<3;j++){ctx.globalAlpha=s*(j===0?.8:.42);ctx.lineWidth=j===0?4:1.7
 let ox=x+d*(14+j*4);ctx.beginPath();ctx.moveTo(ox,y);ctx.lineTo(ox+dx+d*(j+1)*9,y+dy+Math.sin(t*12+j)*5);ctx.stroke()}
 }}
 }
 for(let p of f.sparks){
 p.age+=delta;p.x+=p.vx*delta;p.y+=p.vy*delta;p.vy+=delta*735
 ctx.globalAlpha=Math.max(0,1-p.age/p.life);ctx.strokeStyle=p.col;ctx.lineWidth=3
 ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-p.vx*.035,p.y-p.vy*.035);ctx.stroke()
 }
 f.sparks=f.sparks.filter(p=>p.age<p.life);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'
}
let slide=null,pushOff=0,noHook=0
const railZ=-8.4,wallZ=-10.3
function buildStreet(i,lit){
 const timber=[2,5,7].includes(i),metal=timber?'#865034':'#303141'
 for(let n=-15;n<=1;n+=2)box(base,n,.45,railZ,.12,.9,.14,metal)
 for(let y of [.39,.88])box(base,-7,y,railZ,16.1,.106,.13,metal)
 box(base,-7,.944,railZ,16.1,.033,.14,timber?'#ffd38b':'!#a8ff6a')
 for(let n=5;n<23;n+=2){
 box(base,n,1.54,wallZ,1.99,3.08,.43,timber?'#82634e':i===4?'#24233e':'#685150')
 if(timber){for(let d of [-1,1])box(base,n+d*.45,1.55,wallZ+.26,.83,2.92,.09,'#997855')}
 else for(let j=0;j<4;j++)box(base,n,1+j*.3,wallZ+.224,1.98,.018,.025,'#a98972')
 }
 for(let y of [.28,3.06])box(base,13,y,wallZ+.26,18.1,.045,.08,'#4a5064')
 sign(13,1.79,wallZ+.34,i===4?'서울   /   NIGHT LINE':'JJ:AM    /    '+courseNames[i],6.1,1.32)
}
function railStart(){
 if(playing)instrument()
 closeBox();if(!ride)rideToggle(true)
 navigate(-19.4,railZ,'FENCE');path.flow=true;say(tr('펜스로 이동 중','Heading to the fence'))
}
function hook(kind,dir,side){
 repeat83=null
 const air=runLine.air
 if(kind==='rail'&&air){
 if(air.flip&&air.flip.elapsed>=air.flip.duration)goal('flip')
 flowLand()
 }
 slide={kind,dir,side,meters:0,sec:0}
 runLine.air=null;spinY=upV=0;runLine.passes.clear()
 jumpY=kind==='rail'?.58:Math.max(.74,jumpY)
 if(kind==='rail')pz=railZ
 else pz=wallZ+side*.59
 heading=dir*Math.PI/2;runLine.burst=true
 slideLabel.hidden=false
}
const slideLabel=document.createElement('b')
slideLabel.id='slideLabel';slideLabel.hidden=true;document.body.append(slideLabel)
function unhook(pop=false,cancel=false){
 if(!slide)return
 const {kind,side,meters}=slide,kind88=!!slide.track78;if(!kind88)wallPush80=[0,side]
 slide=null;slideLabel.hidden=true
 if(cancel){jumpY=upV=pushOff=0;return}
 noHook=.36;upV=pop?6.4:1.25
 if(kind==='wall')pushOff=(kind88?1:side)*(pop?6:3.3)
 if(meters>=2.8)awardFlow(place+'/'+kind,kind==='rail'?'GRIND '+Math.floor(meters)+'m':'WALL RIDE',Math.min(20,Math.floor(meters)*2))
 flowAir()
}
function slideMove(dt,u,v){if(slide.track78)return glide78(dt,u,v)
 const a=slide,rail=a.kind==='rail'
 let speed=rail?9.65:9.05
 if(path||u*a.dir<-.34||rail&&Math.abs(v)>.82&&a.sec>.24){unhook();return 0}
 a.sec+=dt;a.meters+=speed*dt;px+=a.dir*speed*dt
 heading=a.dir*Math.PI/2
 jumpY=rail?.58:1.08+.41*Math.sin(a.sec*2.48)
 slideLabel.textContent=(rail?'GRIND':'WALL RIDE')+'  '+a.meters.toFixed(1)+' m'
 if(Math.floor(a.sec*11)!==Math.floor((a.sec-dt)*11)){
 let o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.type='triangle';o.frequency.value=rail?480+Math.random()*150:160
 g.gain.value=.095*prefs.env;g.gain.exponentialRampToValueAtTime(.0001,t+.045);o.connect(g).connect(monitor74(ac));o.start();o.stop(t+.05)
 }
 if(rail?(px<=-15||px>=1):(px<=4||px>=22||a.sec>=1.19))unhook()
 return speed
}
function contactStreet(nx,nz,dt){if(area84()||place===14)return contact78(nx,nz)
 if(ride&&jumpY>.3&&noHook<=0&&!path&&onLand(place)&&!slide){
 const pos=rideWall80(nx,nz);if(slide)return pos
 }
 if(!courseNames[place]&&place!==14&&!area84()||path)return [nx,nz]
 const able=ride&&!runLine.air?.flip&&jumpY>.2&&noHook<=0&&Math.abs(nx-px)>dt*2.5
 if(nx>-15&&nx<1){
 const gap=Math.abs(nz-railZ),cross=(pz-railZ)*(nz-railZ)<=0
 const flip=runLine.air?.flip,ready=!flip||flip.elapsed>=flip.duration
 if(ride&&noHook<=0&&upV<0&&jumpY<=.85&&jumpY>=.28&&(gap<.52||cross)&&ready){
 const dir=Math.sign(Math.abs(nx-px)>.01?nx-px:Math.sin(heading))||1
 hook('rail',dir,1);return [nx,railZ]
 }
 if(jumpY<.58&&(gap<.43||cross)){
 if(px<=-15||px>=1)nx=px
 else nz=railZ+(pz<railZ?-1:1)*.43
 }}
 if(nx>=4&&nx<=22&&Math.abs(nz-wallZ)<.61){
 const side=pz>=wallZ?1:-1
 if(able&&Math.abs(nz-wallZ)<Math.abs(pz-wallZ)&&jumpY>.36){
 hook('wall',Math.sign(nx-px),side);return [nx,wallZ+side*.59]
 }
 if(px<4||px>22)nx=px
 else nz=wallZ+side*.61
 }
 return [nx,nz]
}
function slidePose(a,kind,side,t){
 if(kind==='wall'&&place===14)a.o.rotation.z=side*.66;else a.o.rotation.x=kind==='wall'?side*.56:0
 a.torso.rotation.z=.16*Math.sin(t*8)
 a.arms[0].arm.rotation.z=-1.36;a.arms[1].arm.rotation.z=1.42
}
function flowRecords(){
 const stats=[[tr('최고 콤보','Best combo'),'×'+(me.flowBest||0)],[tr('한 번에 번 최다 코인','Best run'),'● '+(me.flowPeak||0).toLocaleString()],[tr('보드 누적 수익','All rides'),'● '+(me.flowCoins||0).toLocaleString()]]
 return playSummary81()+'<div class=flowRecords><div>FLOW　/　'+tr('보드 기록','Board stats')+'</div>'+stats.map(([label,value])=>'<section><small>'+label+'</small><b>'+value+'</b></section>').join('')+'</div>'
}

// Local x runs from the stair foot to the end of the downhill bank.
function parkZ(i){return i>=5?-6:-14.65}
function parkHeight(x,z,i){
 if(!courseNames[i]||Math.abs(z-parkZ(i))>1.65)return 0
 const u=x-4
 if(u<0||u>=18)return 0
 if(u<4)return .17*(1+Math.floor(u*2))
 if(u<7)return 1.36
 if(u<11)return 2.18
 return 2.18*(18-u)/7
}
function buildPark(i){
 if(!courseNames[i])return
 const z=parkZ(i),rock=['#805849','#514b5d','#886344','','#2c315a','#7e6455','#9d5434','#647933'][i===10?4:i]
 const lip=['#e6b992','#ff8c85','#f5ce83','','#3f6b78','#dec696','#ffbd81','#b5d981'][i===10?4:i]
 for(let n=0;n<72;n++){
 let x=4.125+n*.25,h=parkHeight(x,z,i)
 box(base,x,h*.5,z,.252,h,3.3,rock)
 for(let side of [-1,1])box(base,x,h,z+side*1.59,.252,.045,.11,lip)
 if(n<16&&n%2===0||n===16||n===28||n===44)box(base,x-.09,h+.01,z,.066,.028,3.12,lip)
 }
 for(let n=0;n<6;n++)box(base,11.4+n*.63,1.54,z+1.662,.33,.53,.023,lip).rotation.z=-.46
}

// Footprints stay in district space after the scenery is instanced.
function streetSolids(i){
 function solid(x,z,w,d,h=6){
  const a=[x,z,Math.max(w,d)/2,h,'solid']
  a.half=[w/2,d/2];obstacles.push(a)
 }
 if(onLand(i)&&i!==5)for(const x of [-40,40])for(const z of [.72,5.28])solid(x,z,.13,.13)
 if(i===2)for(const x of [36,42])for(const z of [.6,5.4])solid(x,z,.18,.18,1.28)
 if(i<3)for(let x=-30;x<=30;x+=12)solid(x,.5,.13,.13)
 if(i===0)for(let j=-4;j<=4;j++)solid(-32+j*.76,-14,.65,.55,2.2+Math.cos(j*1.7))
 if(courseNames[i]){for(let x of [-10.2,-5.8])solid(x,-16.9,.48,1.8)
  for(const x of [-38,38])solid(x,8.08,.1,.1)
  solid(-7,railZ,16.1,.14,.96);solid(13,wallZ,18,.5)
 }
 if(i===5){
  for(let x of [-21,-14,13,22])obstacles.push([x,-14,2.28,4,'solid'])
  solid(0,-18,11,3.6);solid(0,-16.4,4.8,1.95)
 }
 if(i===6||i===7)for(let x of [-36,-15,6,25,36])obstacles.push(i===6?[x+4,-15,2.13,1.7,'solid']:[x,-17,2.82,4,'solid'])
 if(i===8){
  solid(0,-10,14.6,1.94);solid(12,-7,6,1.7);solid(6,4,4,1)
  solid(-12,-6,7,1.4);for(const x of [-15,-9])solid(x,-3,1.4,7)
  obstacles.push([-12,-3,1.6,.7,'solid'])
 }
 if(i===11){solid(0,-12,4,1.3);solid(14,-2,1.6,10);for(let x of [-3,3])solid(x,-12,1,1);for(let j=0;j<5;j++)obstacles.push([-12,j*4-10,1.45,1.08,"solid"])}
 if(i===10){
  for(let x=-42;x<43;x+=7)solid(x,-18,.45,.55)
  solid(0,-3,4,1.3,1.35)
  for(const d of [-1,1]){solid(d*7,-6,.32,.37);solid(d*3,-3,1,1)}
 }
}
const courseSize={ledge:[.85,.64],stairs:[.71,.8],crate:[.51,.75],log:[.43,.83],rail:[.07,.84],rock:[.62,.91],gate:[.13,.77],hill:[.91,.95]}
function clearance(a,x,z){
 const dx=Math.abs(x-a[0]),dz=Math.abs(z-a[1]),half=a.half||courseSize[a[4]]
 if(!half)return Math.hypot(dx,dz)-a[2]-(ride?.09:0)
 return Math.max(dx-half[0],dz-half[1])-(ride?.38:.3)
}
function streetStepOK(x,z,X,Z){
 for(const a of obstacles){
  if(place!==14&&!a.bar80&&a[1]===railZ&&jumpY>=.58)continue
  const gap=clearance(a,X,Z)
  if(gap>=0)continue
  if(place===14&&a[3]>8&&jumpY+ramp(x,z)>=a[3]-.001)continue
  if(jumpY+ramp(x,z)>(a.bar80?fence80(a,X,Z):a[3])){
   if(a[4]!=='solid')runLine.air?.items.add(a)
   continue
  }
  if(gap<=clearance(a,x,z)+1e-7)return false
 }
 return true
}
function streetMove(nx,nz){if(area84())return step84(nx,nz)
 if(slide)return [nx,nz]
 const steps=Math.max(1,Math.ceil(Math.hypot(nx-px,nz-pz)/.14))
 let x=px,z=pz
 for(let j=0;j<steps;j++){
  const X=x+(nx-px)/steps,Z=z+(nz-pz)/steps
  if(streetStepOK(x,z,X,Z)){x=X;z=Z;continue}
  if(runLine.air)runLine.air.failed=true
  if(X!==x&&streetStepOK(x,z,X,z))x=X
  else if(Z!==z&&streetStepOK(x,z,x,Z))z=Z
 }
 return [x,z]
}
// On descent, move to the nearest free edge instead of landing inside a prop.
function settleStreet(){
 if(slide||place===3)return
 for(const a of obstacles){
  if(place!==14&&!a.bar80&&a[1]===railZ&&jumpY>=.58)continue
  if(place===14&&a[3]>8&&jumpY+ramp(px,pz)>=a[3]-.001)continue
  if(jumpY+ramp(px,pz)>(a.bar80?fence80(a,px,pz):a[3])||clearance(a,px,pz)>=0)continue
  const half=a.half||courseSize[a[4]],r=ride?.38:.3
  let options
  if(half)options=[[-1,0],[1,0],[0,-1],[0,1]].map(([u,v])=>[u?a[0]+u*(half[0]+r+.01):px,v?a[1]+v*(half[1]+r+.01):pz])
  else{let angle=Math.atan2(pz-a[1],px-a[0]),radius=a[2]+(ride?.1:.01)
   options=Array.from({length:12},(_,j)=>[a[0]+radius*Math.cos(angle+j*pi/6),a[1]+radius*Math.sin(angle+j*pi/6)])}
  let dist=Infinity,best
  for(const [x,z] of options){
   let d=Math.hypot(x-px,z-pz)
   if(d>=dist||x!==clampX(x)||z!==clampZ(z)||obstacles.some(o=>clearance(o,x,z)<0))continue
   dist=d;best=[x,z]
  }
  if(best){[px,pz]=best;if(runLine.air)runLine.air.failed=true}
 }
}
// Build a short local detour only when a guided walk hits a solid.
function routeAround(){
 if(!path||!onLand(place)&&place!==14)return
 const wide=place===14,tx=wide?path.x:clamp(path.x,-42.5,42.5),tz=!wide&&Math.abs(path.x)>43?4:clampZ(path.z)
 const W=wide?389:173,N=W*(wide?357:61),prev=new Int32Array(N).fill(-1),q=new Int32Array(N)
 const X=n=>n%W*.5-(wide?97:43),Z=n=>Math.floor(n/W)*.5-(wide?89:18)
 const start=Math.round((pz+(wide?89:18))*2)*W+Math.round((px+(wide?97:43))*2)
 let head=0,tail=1,best=start,min=Infinity
 q[0]=prev[start]=start
 while(head<tail){
  const n=q[head++],x=X(n),z=Z(n),d=(x-tx)**2+(z-tz)**2
  if(d<min){min=d;best=n;if(d<.12)break}
  for(const j of [n+1,n-1,n+W,n-W]){
   if(j<0||j>=N||prev[j]!==-1||Math.abs(X(j)-x)>1)continue
   const u=X(j),v=Z(j)
   if(place===5&&!ride&&Math.abs(u)>27.5&&Math.abs(v-3)>1.85||ramp(u,v)-ramp(x,z)>.5||obstacles.some(a=>clearance(a,u,v)<.08&&clearance(a,u,v)<=clearance(a,x,z))||players.some(a=>(u-a.x)**2+(v-a.z)**2<1.28&&(u-a.x)**2+(v-a.z)**2<=(x-a.x)**2+(z-a.z)**2)){
    prev[j]=-2;continue
   }
   prev[j]=n;q[tail++]=j
  }
 }
 const turns=[]
 for(let n=best,last=-1;n!==start;last=n,n=prev[n])if(last===-1||last-n!==n-prev[n])turns.push([X(n),Z(n)])
 if(!turns.length||path.detour&&path.retry){path=null;say('');return}
 path.retry=!!path.detour;path.detour=turns;path.road=path.via=false
}
