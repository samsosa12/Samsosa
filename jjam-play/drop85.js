// Preserve catalogue IDs, including the quest-only First Press at 29.
const keys85=[
 ['Tokyo Taxi','#ffc12a','#161621',15000],
 ['Sea Glass','#51efcf','#005e80',17000],
 ['Rose Circuit','#ff5388','#511136',19000],
 ['Solar Flare','#ff632c','#ffdc58',22000],
 ['Ghost Wing','#dddfff','#8c69ff',24000],
 ['Black Star','#9c7aff','#101023',26000]
]
keys85.forEach(([name,c,,price],i)=>{pianoNames[30+i]=name;gearColor[30+i]=c;rates.case[30+i]=price})
function signature85(pack,id){
 const [,c,trim]=keys85[id-30],stars=pack.userData.stars=[]
 for(const d of [-1,1]){
 box(pack,d*.196,0,-.072,.044,1.08,.06,trim)
 for(let j=0;j<8;j++){
 const y=(j-3.5)*.124
 if(id===30){for(let k=0;k<2;k++)box(pack,d*.196,y+.056*k,-.11,.046,.055,.019,(j+k)%2?dark:ivory)}
 if(id===31)mesh(pack,gemGeo,d*.21,y,-.094,.068,.087,.059,j%2?'!'+c:trim).rotation.z=d*.41
 if(id===32){box(pack,d*.207,y,-.108,.032,.093,.02,'!'+c);box(pack,d*.226,y+.043,-.108,.071,.014,.02,ivory)}
 if(id>=33){
 const len=(id===34?.39:id===35?.22:.16)*(.3+.7*(j/7))
 mesh(pack,id===35?gemGeo:cone,d*(.2+len*.34),y,-.064,.052,len,.052,j%2?'!'+c:trim).rotation.z=-d*(id===34?.87:1.22)
 if(j%3===0){let gl=group(pack,d*.21,y,-.15);stars.push(gl);for(let k=0;k<2;k++)mesh(gl,gemGeo,0,0,0,.012,.073,.01,'!#fff6dd').rotation.z=k*1.57}
 }
 }
 }
}
const sizes85=[[7,16],[6,24],[17,38],[23,58],[9,24],[14,39],[18,43],[18,69],[50,160],[21,65],[32,84],[85,260]]
const medals85={3:150,6:400,12:1200}
function speciesCount85(){return species84.filter((_,i)=>me.fish84?.[i]>0).length}
function catch85(i,coins){
 const [lo,hi]=sizes85[i],cm=Math.round((lo+(hi-lo)*Math.random()**1.55)*10)/10
 me.fish84??={};me.bestFish85??={}
 const first=!me.fish84[i],pb=cm>(me.bestFish85[i]||0)
 me.fish84[i]=(me.fish84[i]||0)+1
 if(pb)me.bestFish85[i]=cm
 me.coins+=coins;keep();ding();navigator.vibrate?.([55,60,120])
 if(typeof unlockTapeFish15==='function')unlockTapeFish15(i)
 toast((first?tr('첫 발견! ','New! '):pb?tr('최고 기록! ','Record! '):'')+species84[i][+en]+' '+cm+' cm · +'+coins+' ● · '+tr('도감 ','Log ')+speciesCount85()+'/12')
}
function fishLink85(){
 const n=speciesCount85()
 return '<button class="fishLink85" onclick="guide85()">◈ '+tr('파타야 물고기 도감','Pattaya fish log')+'　'+n+'/12 '+(Object.keys(medals85).some(k=>n>=k&&!me.medals85?.[k])?'● +':'›')+'</button>'
}
function claim85(k){
 if(!Object.hasOwn(medals85,k)||speciesCount85()<k||me.medals85?.[k])return
 me.medals85??={};me.medals85[k]=true;me.coins+=medals85[k];keep();ding();guide85();toast('✦ +'+medals85[k]+' ●')
}
function fishArt85(i){
 const tint=['#9bc6ea','#c4a479','#98dce3','#4badec','#ffe762','#baca88','#ff775d','#9db4c2','#61d7ba','#e2ecbf','#ffc045','#b58b68'][i]
 const h=[8,12,14,12,24,20,22,24,8,15,22,21][i]
 return `<svg viewBox="0 0 128 70" aria-hidden="true"><g transform="translate(0 35) scale(1 ${h/20})"><path fill="${tint}" d="M33 0L9 -18 13 0 9 18ZM48 -12L75 -28 89 -11Z"/><path fill="${tint}" d="M24 0Q77 -41 117 -2Q87 38 24 0"/><path fill="#fff" opacity=".35" d="M32 2Q72 23 112 2Q85 34 32 2"/><path opacity=".45" stroke="#142533" stroke-width="${i%3+2}" d="${Array.from({length:i%5+2},(_,j)=>'M'+(42+j*8)+' '+(-7-j)+'l7 '+(10+j)).join(' ')}"/><path fill="#214456" d="M82 -2L65 13 63 3Z"/></g><circle cx="98" cy="31" r="4" fill="#162335"/><circle cx="99" cy="30" r="1.5" fill="white"/></svg>`
}
function guide85(){
 const n=speciesCount85()
 popup(tr('파타야 물고기 도감','Pattaya fish log')+' · '+n+'/12',`<button onclick="myInfo()">‹ ${tr('내 정보','Profile')}</button>${typeof tapeFishButton15==='function'?tapeFishButton15():''}
 <p>${tr('파타야 해변 중앙 산호초 앞에서 낚시해 봐. 같은 어종도 길이가 달라!','Fish near the central reef. Beat your best length!')}</p>
 <div class="medals85">${Object.keys(medals85).map(k=>`<button onclick="claim85(${k})" ${n<k||me.medals85?.[k]?'disabled':''}>${k}${tr('종',' species')}<br>${me.medals85?.[k]?'✓':(n>=k?tr('받기 ','Claim '):'')+'● '+medals85[k]}</button>`).join('')}</div>
 <div class="field85">${species84.map((a,i)=>`<article class="${me.fish84?.[i]?'':'lost'}">${fishArt85(i)}<b>${a[+en]}</b><small>${me.fish84?.[i]?('× '+me.fish84[i]+' · '+(me.bestFish85?.[i]?'★ '+me.bestFish85[i]+' cm':tr('길이 미기록','No length'))):tr('미발견','Undiscovered')}</small></article>`).join('')}</div>`)
}
// Use ordinary compatible stamps for composite nozzles.
function tips85(d,style,q){
 if(style<3){if(style)d.push(null,style);return [d]}
 const r=d[2],mini=d.slice()
 if(style===4){mini[2]=Math.max(.001,r*.42);mini.push(null,1);return [mini]}
 if(style===5){mini.push(null,1);d[2]=Math.max(.001,r*.62);return [mini,d]}
 const step=new v3(.59*r,0,0).applyQuaternion(q)
 d[2]=mini[2]=Math.max(.001,r*.32)
 for(let i=0;i<3;i++){const v=step.getComponent(i);const lim=i===1?60:d[0]>=14?(i===0?101:93):60;mini[i+3]=clamp(mini[i+3]-v,-lim,lim);d[i+3]=clamp(d[i+3]+v,-lim,lim)}
 return [mini,d]
}

// The two keyboard halves travel from the strap to their working positions.
function buildRig85(a,mode,id,c,light){
 const g=group(a.o),body=group(g),halves=[],fire=[],fins=[]
 const trim=keys85[id-30]?.[2]||dark
 g.userData={kind:mode,id,halves,body,fire,fins}
 for(const s of [-1,1]){
 const wing=group(g)
 halves.push(wing)
 box(wing,0,0,0,.203,1.04,.127,c)
 box(wing,0,0,-.07,.176,.862,.013,trim)
 for(let j=0;j<10;j++){
 box(wing,0,(j-4.5)*.081,-.084,.153,.074,.019,ivory)
 if(![2,6,9].includes(j))box(wing,s*.037,(j-4)*.081,-.105,.082,.041,.025,dark)
 }
 for(const d of [-1,1])box(wing,0,d*.468,-.071,.165,.021,.018,light)
 if(mode===1){
 const pod=group(body,s*.31,1.09,-.4)
 cyl(pod,0,0,0,.153,.64,.158,trim)
 ball(pod,0,.324,0,.146,.132,.146,c)
 for(const y of [-.34,-.25,.22])cyl(pod,0,y,0,.17,.073,.17,c)
 for(const y of [-.39,-.19,.15])cyl(pod,0,y,0,.154,.031,.154,light)
 const flame=group(pod,0,-.406,0)
 mesh(flame,cone,0,-.285,0,.12,.57,.119,light).rotation.x=Math.PI
 mesh(flame,cone,0,-.147,-.025,.102,.31,.1,'!#fffceb').rotation.x=Math.PI
 fire.push(flame)
 const fin=group(pod,s*.085,.11,0);fins.push(fin)
 const len=id>=30?.58+((id-30)%3)*.092:id>3?.55:.37
 for(let k=0;k<3;k++){
 mesh(fin,gemGeo,0,.27-k*.114,-.02*k,.084,len*(.66-k*.126),.069,k===1?light:c).rotation.z=s*k*.2
 }
 }else if(mode===2){
 ball(body,s*.434,-.17,.07,.175,.249,1.14,trim)
 box(body,s*.55,-.144,.02,.032,.062,1.51,light)
 mesh(body,gemGeo,s*.438,.074,-.723,.092,.316,.286,c).rotation.x=-.59
 for(let j=0;j<3;j++)box(body,s*.44,.017,-.83+.088*j,.167,.027,.042,light)
 }
 }
 if(mode===1){
 box(body,0,1.099,-.37,.53,.55,.19,trim)
 mesh(body,gemGeo,0,1.14,-.54,.17,.242,.095,c)
 mesh(body,gemGeo,0,1.14,-.614,.087,.148,.049,'!#fffcda')
 }else if(mode===2){
 ball(body,0,-.17,.08,.491,.293,1.42,c)
 ball(body,0,.062,-.388,.346,.222,.68,dark)
 mesh(body,gemGeo,0,.06,.8,.34,.226,.71,c)
 link(body,[0,.02,.67],[0,.81,.49],.083,trim)
 box(body,0,.81,.49,.83,.076,.087,dark)
 box(body,0,.82,.51,.285,.117,.09,c)
 box(body,0,.84,.455,.192,.064,.026,light)
 }else if(mode===4){
 link(body,[.285,.68,.19],[.17,1.45,.98],.038,c)
 link(body,[.17,1.45,.98],[0,2.24,1.7],.017,trim)
 for(let i=1;i<=6;i++){
 const k=i/6
 ball(body,.285*(1-k),.68+1.56*k,.19+1.51*k,.03,.03,.03,light)
 }
 for(const s of [-1,1])cyl(body,.287+s*.039,.94,.395,.108,.028,.108,c).rotation.z=1.571
 cyl(body,.287,.94,.395,.081,.067,.081,light).rotation.z=1.571
 link(body,[.34,.94,.395],[.399,.883,.405],.015,dark)
 ball(body,.402,.883,.405,.031,.031,.031,ivory)
 }
 return g
}
// Parts-assembly return: carry the keyboard halves back onto the strap before the pack reappears.
function returnRig85(a,t){
 const rig=a.rig84
 if(rig.userData.out==null)rig.userData.out=t
 const u=clamp((t-rig.userData.out)/.42,0,1),k=u*u*(3-2*u)
 rig.visible=true;a.pack.visible=false
 for(const [i,half] of rig.userData.halves.entries()){
  const s=i?1:-1
  half.position.x+=(.092*s-half.position.x)*k
  half.position.y+=(1.075-half.position.y)*k
  half.position.z+=(-.35-half.position.z)*k
  half.rotation.x+=(0-half.rotation.x)*k
  half.rotation.y+=(0-half.rotation.y)*k
  half.rotation.z+=(0-half.rotation.z)*k
  half.scale.setScalar(half.scale.x+(1-half.scale.x)*k)
 }
 if(rig.userData.body)rig.userData.body.scale.setScalar(Math.max(.001,1-k))
 if(u>=1){rig.removeFromParent();a.rig84=null;a.pack.visible=a.pack.userData.equipped}
 return true
}
function rigFrame85(a,mode,t,id,c,light){
 if(a.rig84?.userData.kind!==mode||a.rig84.userData.id!==id){
 a.rig84?.removeFromParent()
 a.rig84=buildRig85(a,mode,id,c,light)
 a.lastMode85=0
 }
 const rig=a.rig84,{body,halves,fire,fins}=rig.userData
 if(a.lastMode85!==mode){a.lastMode85=mode;a.start85=t;rig.userData.out=null}
 const u=clamp((t-a.start85)/.68,0,1),k=u*u*(3-2*u),arc=Math.sin(k*Math.PI)
 a.pack.visible=false
 rig.visible=true
 body.scale.setScalar(Math.max(.001,clamp((k-.2)*1.25,0,1)))
 for(let i=0;i<2;i++){
 const s=i?1:-1,half=halves[i]
 const x=mode===1?s*.308:mode===2?s*.343:mode===5?s*.315:.26+s*.043
 const y=mode===1?1.09:mode===2?.092:mode===5?1.065:1.092
 const z=mode===1?-.563:mode===2?.482:mode===5?-.475:.581
 half.position.set(.092*s*(1-k)+x*k+s*arc*(mode===1?.22:.61),1.075+(y-1.075)*k+arc*.16,-.35+(z+.35)*k)
 half.rotation.set(k*(mode===2?1.571:mode===4?.79:0),s*.48*arc,.45*(1-k)+(mode===1?-.064*s:mode===5?(.12-.04*Math.sin(t*4))*s:mode===4?.128:0)*k)
 if(mode===4)half.scale.setScalar(1-.62*k)
 }
 if(mode===5){
  // Twin paint canisters docked on the back — the same piano-key halves inherit the equipped piano skin.
  a.pack.visible=false;rig.visible=true
  return
 }
 if(mode===1){
 const flying=a===hero?jumpY>.005:a.o.position.y>ramp(a.o.position.x,a.o.position.z)+.025
 const speed=a===hero?(thrust84?.66:.32):.46
 a.float85=(a.float85||0)+((flying?speed:0)-(a.float85||0))*Math.min(1,delta*7)
 if(flying)floatPose(a,t,a.float85)
 for(let i=0;i<2;i++){
 fins[i].rotation.z=(i?1:-1)*k*(.75+a.float85*.6)
 fire[i].visible=flying
 fire[i].scale.y=.52+a.float85+.111*Math.sin(t*31+i)
 }
 }else{
 a.torso.rotation.y=0
 if(mode===2){
 if(a.deck)a.deck.visible=false
 a.o.rotation.y-=1.45
 a.torso.position.y=.78;a.torso.rotation.set(.16,0,0)
 a.legs.forEach(({leg,shin},i)=>{leg.rotation.set(-.82,0,i?.41:-.41);shin.rotation.x=1.26})
 }
 a.arms.forEach(({arm,elbow},i)=>{arm.rotation.set(mode===2?-1.26:-1.02,0,mode===2?0:i?-.18:.64);elbow.rotation.x=-.32})
 }
}
let grabPointer85=null
function wantsGrab85(){
 return ride&&!ski84&&!jet84&&place!==3&&!playing&&!spray48&&!$('modal').open&&$('quickform').hidden&&!!(keysDown.shiftleft||grabPointer85!=null)
}
function grabAir85(a,steer){
 const grabbing=wantsGrab85()&&jumpY>.09&&!slide&&(!a.flip||a.flip.elapsed>=a.flip.duration)&&(a.kick==null||a.kick>=.25)
 const next=clamp((a.grip85||0)+(grabbing?1:-1)*delta*10,0,1)
 a.grip85=next
 if(!grabbing)return false
 a.grabTime85=(a.grabTime85||0)+delta
 a.turn=0;a.spinGoal91=null
 if(Math.abs(steer)>.28)spinY+=delta*13.2*clamp(steer,-1,1)
 return true
}
function grabPose85(a,k){
 const blend=(p,x,y,z)=>{p.x+=(x-p.x)*k;p.y+=(y-p.y)*k;p.z+=(z-p.z)*k}
 a.torso.position.y+=(.49+.66*(a.torso.scale.x-.825)-a.torso.position.y)*k
 blend(a.torso.rotation,.08,-.12,-.99)
 blend(a.face.rotation,-.14,-.25,.55)
 a.arms.forEach(({arm,elbow},i)=>{
 blend(arm.rotation,i?.06:-.4,0,i?1.01:-1.95)
 blend(elbow.rotation,i?-.16:-.46,0,i?-.22:0)
 const {leg,shin,foot}=a.legs[i]
 leg.position.y+=(.476-leg.position.y)*k
 blend(leg.rotation,-.93,0,i?.45:-.49)
 blend(shin.rotation,1.72,0,0)
 foot.quaternion.copy(leg.quaternion).multiply(shin.quaternion).invert();foot.rotateY(i?-.18:.18)
 })
}
function grabUI85(b){
 const el=document.createElement('button')
 el.id='grab85';el.hidden=true;el.title=tr('프리즈 · 공중에서 꾹 [Shift]','Freeze · hold in air [Shift]')
 el.setAttribute('aria-label',el.title)
 el.innerHTML='<svg viewBox="0 0 24 24"><circle cx="15" cy="4" r="2"/><path d="m3 4 5 3 5 1 5 5v4M12 8l-5 6 6-1 2 5M7 14l-2 4M2 18q1 3 5 3h11l4-3"/></svg>'
 el.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();el.setPointerCapture(e.pointerId);grabPointer85=e.pointerId}
 el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{if(grabPointer85===e.pointerId)grabPointer85=null}
 window.addEventListener('blur',()=>{grabPointer85=null;keysDown.shiftleft=false})
 b.append(el)
}
