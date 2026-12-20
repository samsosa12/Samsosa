const cuts={
 0:[-18,'BK CUTS','Brooklyn','#b73547','#e5ae61'],
 1:[18,'KAZE HAIR','Shibuya','#253556','#e28b97'],
 2:[-30,'PING STUDIO','Ping River','#318571','#d59957'],
 4:[-18,'SEOUL  /  CUT','Seoul','#674ee5','#65eaf4'],
 6:[18,'SURF CUTS','Bondi','#d46638','#63c6cd']
}
const districts=[0,1,2,4,6]
for(let i of districts){
 let [x,shop,name,c,d]=cuts[i]
 clothing.push(c,d)
 newClothes.shirt.push(name+' 01',name+' 02')
 newClothes.pants.push(name+' Cargo',name+' Wide')
 newClothes.shoe.push(name+' Low',name+' High')
}
function localRack(i){if(i===14)return localRack(0);return cuts[i]?[30+districts.indexOf(i)*2,31+districts.indexOf(i)*2]:[]}
function localPatch(top,p){
 if(p.shirt<30)return
 const n=p.shirt-30,area=Math.floor(n/2),c=n%2?dark:ivory
 if(area===0){for(let d of [-1,1])box(top,d*.07,.37,.264,.081,.145,.019,c)}
 if(area===1){ball(top,0,.381,.262,.11,.11,.012,'#f14c4a');box(top,0,.375,.28,.33,.021,.014,ivory)}
 if(area===2){for(let j=-2;j<3;j++)mesh(top,cone,j*.056,.35,.263,.061,.18-.036*Math.abs(j),.012,c)}
 if(area===3){for(let j=-2;j<=2;j++)box(top,j*.066,.37+.038*Math.sin(2*j),.266,.037,.075+.055*Math.cos(j),.016,'!'+(n%2?'#6732ae':'#65eaf4'))}
 if(area===4){for(let j=-3;j<=3;j++)box(top,j*.045,.361+.044*Math.sin(j),.264,.054,.043,.012,c)}
}
function salonFacade(i){
 let [x,name,city,c,d]=cuts[i]
 if(i===2||i===6)building(x,15,11.75,4.6,x,false)
 if(i===6){building(6,15,11.75,4.6,6,false);sign(6,2.2,12.14,'BONDI   /   STYLE',6,.93,false)}
 box(base,x,1.55,12.27,8,3.1,.2,c)
 sign(x,2.64,11.93,'HAIR   /   '+name,7.4,.91,false)
 box(base,x,.99,12.1,1.35,1.98,.16,dark)
 for(let s of [-1,1]){
 box(base,x+2.2*s,1.06,12.1,2.38,1.8,.18,'!#ffe4b2')
 box(base,x+2.2*s,.6,11.95,.77,.67,.17,dark)
 for(let j=0;j<12;j++)cyl(base,x+3.66*s,.47+j*.137,11.92,.113,.142,.113,['!#ff5454',ivory,'!#63bbfb',ivory][j%4])
 ball(base,x+3.66*s,2.16,11.92,.175,.175,.175,'!#ffe7bf')
 }
}
function salonSpot(){
 const [x,name]=cuts[place]
 roomSpot(x,11.42,'✂ '+tr('헤어샵','Hair')+' · '+name,()=>hairStudio(false))
}
function toSalon(){if(place===14)return doorRoute(spots.find(s=>s.n==='DUSK CUTS'))
 if(!cuts[place])return popup(tr('헤어샵','Hair salons'),'<p>'+tr('뉴욕 · 서울 · 도쿄 · 치앙마이 · 호주에서 지도 위 ✂ 표시를 찾아봐.','Find ✂ on the map in New York, Seoul, Tokyo, Chiang Mai or Australia.')+'</p><button onclick="myInfo()">←</button>')
 const [x,name]=cuts[place]
 if(Math.hypot(px-x,pz-(place===14?50:11.42))<3.4)return hairStudio(false)
 navigate(x,10.67,'✂ '+name);path.shop=true;path.via=Math.abs(px-x)>5;path.startYaw=yaw;path.startPitch=pitch
}
function validDye(c){return typeof c==='string'&&/^#[a-f0-9]{6}$/i.test(c)}
function hairColor(p){return validDye(p.tint)?p.tint:hairDyes[p.dye]||dark}
const hairLabels=()=>tr('숏컷 가르마 컬 긴생머리 버즈컷 더블번 똑단발 하이포니 레이어드컷 올림머리 롱웨이브 컬펌 브레이드 트윈브레이드 양갈래 대머리 스킨헤드 모히칸 도깨비뿔 아프로 포마드 안테나 콘로우 성게머리 꽃비녀','Short Part Curls Long Buzz Buns Bob Ponytail Layers Topknot Waves Perm Braids Twin-braids Pigtails Bald Shaved Mohawk Twin-horns Afro Pompadour Antenna Cornrows Spikes Lotus-pin').split(' ')
function hairStudio(first){
 const source=first?styled:me
 if(first?!editing:!cuts[place]||Math.hypot(px-cuts[place][0],pz-(place===14?50:11.42))>3.4)return
 const original={hair:source.hair,dye:source.dye,tint:source.tint||null}
 let choice={...original},angle=-.28,headwear=false
 const names=hairLabels()
 popup('',`<div class="closet hairRoom"><section><div class=row><button id=cutBack>←</button><b class=space>${first?'JJ:AM':cuts[place][1]}</b></div>
 <canvas id=fittingView></canvas><b id=cutLabel></b><small>↔ ${tr('밀어 회전','Rotate')}</small>
 <div class=row><button id=cutReset>↶</button><button id=cutDone class="accent space">${tr('적용','Apply')}</button></div>
 ${source.hat||source.phones?'<button id=cutHat>'+tr('모자 · 헤드폰 보기','Check headwear')+'</button>':''}
 </section><section>
 <b>${tr('머리색 · 자유 염색','Custom hair color')}</b>
 <div class=row><input id=cutColor type=color aria-label="Hair color"><input id=cutHex maxlength=7 spellcheck=false aria-label="HEX"></div>
 <div id=cutSwatches></div>
 <b>${tr('헤어스타일','Styles')} · ${names.length}</b><div id=fitStock></div></section></div>`,'ward')
 let v=$('fittingView'),down
 function data(){return {skin:source.skin,build83:source.build83,face:source.face,sex:source.sex,fit:source.fit,shirt:source.shirt,pants:source.pants,shoe:source.shoe,case:0,hat:headwear?source.hat:0,phones:headwear?source.phones:0,eyes:headwear?source.eyes:0,...choice}}
 function draw(){portrait(v,{...data(),angle},'cutView')}
 function update(){
 draw();$('cutLabel').textContent=names[choice.hair]
 $('cutColor').value=hairColor(choice);$('cutHex').value=hairColor(choice)
 for(let b of $('fitStock').children)b.classList.toggle('selected',+b.dataset.n===choice.hair)
 for(let b of $('cutSwatches').children)b.classList.toggle('chosen',b.title===hairColor(choice))
 }
 v.onpointerdown=e=>{v.setPointerCapture(e.pointerId);down=[e.clientX,angle]}
 v.onpointermove=e=>{if(v.hasPointerCapture(e.pointerId)){angle=down[1]+(e.clientX-down[0])*.025;draw()}}
 $('cutColor').oninput=e=>{choice.tint=e.target.value;update()}
 $('cutHex').oninput=e=>{let c=e.target.value.trim();if(!c.startsWith('#'))c='#'+c;if(validDye(c)){choice.tint=c;update()}}
 $('cutHex').onblur=update
 hairDyes.forEach((c,i)=>{let b=document.createElement('button');b.style.background=c;b.title=c;b.setAttribute('aria-label',c);b.onclick=()=>{choice.tint=null;choice.dye=i;update()};$('cutSwatches').append(b)})
 names.forEach((name,i)=>{
 let b=document.createElement('button'),c=document.createElement('canvas');b.dataset.n=i;b.textContent=name;b.prepend(c);$('fitStock').append(b)
 portrait(c,{...data(),hair:i,angle:-.42},'cutCard');b.onclick=()=>{choice.hair=i;update()}
 })
 $('cutReset').onclick=()=>{choice={...original};angle=-.28;update()}
 if($('cutHat'))$('cutHat').onclick=()=>{headwear=!headwear;$('cutHat').classList.toggle('on',headwear);draw()}
 $('cutBack').onclick=()=>first?customize(true):closeBox()
 $('cutDone').onclick=()=>{
 Object.assign(source,choice)
 if(first)return customize(true)
 keep();replaceHero();closeBox();toast('✂ '+names[choice.hair]+' · '+hairColor(choice))
 }
 update()
}
let vanity
function salonRoom(){
 if(vanity)return vanity
 let root=new T.Group(),oak='#915838',brass='#cd985e',light='!#ffe3ab'
 box(root,0,1.7,-1.7,10,5,.14,'#3f2525')
 for(let i=-28;i<29;i++)box(root,.15*i,1.74,-1.61,.125,3,.065,i%3?'#6e4134':'#764537')
 for(let d of [-1,1]){
 const x=d*.68
 box(root,x,1.84,-1.46,.81,1.23,.11,brass)
 box(root,x,1.84,-1.39,.74,1.17,.04,'#466068')
 box(root,x,1.87,-1.36,.65,1.12,.017,'#59747b')
 for(let j=-1;j<=1;j++)box(root,x+j*.16,1.87,-1.34,.036,1.13,.011,'#748c90').rotation.z=-.21
 for(let k of [-1,1])for(let n=0;n<7;n++)ball(root,x+k*.391,1.32+n*.173,-1.36,.036,.036,.036,light)
 box(root,x,2.54,-1.35,.73,.049,.058,light)
 box(root,x,1.2,-1.18,1.01,.074,.47,oak)
 box(root,x,.96,-1.35,.91,.43,.24,'#442326')
 for(let j=-2;j<=2;j++){
 let y=.143+((j+2)%3)*.062,u=x+j*.128
 cyl(root,u,1.235+y/2,-1.12,.046,y,.046,['#386962','#e5c386','#202230','#99693d','#d48574'][j+2])
 cyl(root,u,1.24+y,-1.12,.029,.066,.029,dark)
 cyl(root,u,1.225+y*.57,-1.12,.047,.044,.047,ivory)
 }
 for(let y of [1.32,1.77,2.22]){
 box(root,d*1.61,y,-1.31,.82,.05,.31,oak)
 for(let j=0;j<6;j++){
 let h=.19+.036*(j%3),u=d*(1.29+j*.125)
 cyl(root,u,y+h/2+.03,-1.25,.05,h,.05,[ivory,'#34837a',dark,'#bd5547'][j%4])
 cyl(root,u,y+h+.043,-1.25,.028,.041,.028,brass)}
 }
 for(let j=0;j<10;j++)cyl(root,d*1.109,1.49+j*.064,-1.02,.059,.067,.059,['!#d45649',ivory,'!#5485d3',ivory][j%4])
 box(root,d*.93,.976,-.71,.57,.37,.16,'#401c26')
 box(root,d*.93,1.18,-.7,.34,.15,.13,'#321620')
 }
 box(root,0,1.2,-.31,.79,.37,.11,'#2e1722')
 vanity=root;return root
}
