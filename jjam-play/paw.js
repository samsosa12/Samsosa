const pawParts=()=>tr(['액세서리','상의','신발','모자'],['Accessories','Tops','Shoes','Hats'])
const pawStyles=[
 ['','Cherry Bow','Ocean Bandana','Lime Tag','Cuban Mini','Pearl Club','Star Candy'],
 ['','Berry Tee','Surf Club','Forest Hoodie','Varsity 08','Midnight Tux','Aurora Puff'],
 ['','Ruby Low','Pool Slides','Trail Boots','Honey High','Noir Club','Lilac Ice'],
 ['','Apple Beret','Wave Cap','Frog Bucket','Honey Beanie','Vinyl DJ','Crystal Crown']]
const pawColors=['','#fa515e','#299ce2','#89bc54','#ed9b24','#322641','#ba84fa']
const pawPrice=(k,n)=>n?[0,160,240,420,650,900,1300][n]+[0,110,40,80][k]:0
function pawSet(v){return [0,1,2,3].map(k=>clamp(v?.[k]|0,0,6))}
function pawItem(k,n){return pawStyles[k][n]||tr('없음','None')}
function dressAnimal(o,w){
 let [a,b,s,h]=o.userData.wear=pawSet(w)
 if(b){
 let c=pawColors[b];ball(o,0,.263,-.012,.211,.205,.315,c)
 for(let d of [-1,1]){
  ball(o,d*.169,.274,.118,.071,.082,.082,c)
  box(o,d*.21,.28,-.025,.015,.031,.12,b===5?gold:ivory)
 }
 if(b===3||b===6)ball(o,0,.405,.009,.212,.126,.144,c)
 if(b===4||b===5)for(let d of [-1,1])box(o,d*.052,.46,-.106,.026,.04,.15,ivory)
 if(b===6)for(let n=0;n<3;n++)ball(o,0,.31,-.22+n*.087,.218,.18,.084,n%2?'#81f2dc':'#cc9cff')
 }
 if(a){
 let c=pawColors[a]
 for(let j=0;j<28;j++){const t=j*pi/14;ball(o,.208*Math.sin(t),.354-.114*Math.cos(t),.194+.167*Math.cos(t),.034,.033,.033,c)}
 if(a===1)for(let d of [-1,1])ball(o,d*.07,.247,.379,.08,.055,.034,c).rotation.z=d*.41
 else if(a===2)mesh(o,cone,0,.203,.378,.128,.17,.033,c).rotation.z=Math.PI
 else{
 for(let n=-5;n<=5;n++)ball(o,n*.035,.28-.052*Math.cos(n*.3),.175+.202*Math.cos(n*.2),.024,.025,.024,a===5?ivory:a===4?gold:c)
 mesh(o,gemGeo,0,.188,.383,.044,.056,.027,a===6?'!#9bf8ff':'!#ffcf55')
 }
 }
 if(s)for(let paw of o.userData.paws){
 let shoe=groupForFoot(paw),c=pawColors[s]
 ball(shoe,0,-.083,.025,.072,.029,.093,s===5?gold:ivory)
 ball(shoe,0,-.056,.025,.075,.057,.096,c)
 if(s===3||s===4)cyl(shoe,0,.004,0,.071,.092,.071,c)
 box(shoe,0,-.021,.071,.1,.014,.026,s===6?'!#99faff':ivory)
 }
 if(h){
 let cap=group(o,0,.638,.285),c=pawColors[h]
 for(let ear of o.userData.ears){ear.scale.y*=.68;ear.position.z-=.105;ear.position.x*=1.19}
 if(h===6){
 cyl(cap,0,.034,0,.146,.063,.135,gold)
 for(let j=0;j<5;j++){let f=j*Math.PI*.4;mesh(cap,cone,Math.sin(f)*.118,.106,Math.cos(f)*.107,.046,.128,.04,gold);ball(cap,Math.sin(f)*.118,.169,Math.cos(f)*.107,.021,.026,.021,'!#87fbff')}
 }else if(h===5){
 for(let d of [-1,1]){cyl(cap,d*.222,-.157,-.04,.107,.072,.11,dark).rotation.z=Math.PI/2;link(cap,[d*.224,-.144,-.04],[d*.19,.072,-.04],.022,gold)}
 box(cap,0,.072,-.04,.394,.038,.032,gold)
 }else{
 ball(cap,0,.021,0,.176,h===1?.062:.112,.159,c).rotation.z=h===1?.24:0
 if(h===2)ball(cap,0,-.009,.142,.18,.023,.127,c)
 if(h===3){cyl(cap,0,0,0,.212,.024,.212,c);for(let d of [-1,1]){ball(cap,d*.069,.118,.065,.048,.048,.042,ivory);ball(cap,d*.069,.122,.103,.021,.021,.012,dark)}}
 if(h===4)ball(cap,0,.151,0,.052,.052,.052,ivory)
 if(h===1)ball(cap,0,.09,0,.024,.028,.024,c)
 }
 }
 return o
}
function groupForFoot(paw){let g=group(paw);g.scale.set(1/paw.scale.x,1/paw.scale.y,1/paw.scale.z);return g}
function pawFacade(){
 building(30,15,11.6,4.1,30,false)
 box(base,30,1.4,12.28,8,2.8,.2,'#276159')
 for(let d of [-1,1]){
 box(base,30+d*2.31,1.25,12.1,2.65,1.87,.15,'!#ffe3a7')
 ball(base,30+d*2.31,1.02,11.98,.46,.34,.07,'#ae5338')
 for(let n=-1;n<2;n++)ball(base,30+d*2.31+n*.355,1.63-.115*n*n,11.98,.148,.184,.08,'#ae5338')}
 box(base,30,1.12,12.075,1.5,2.24,.19,'#48323a')
 for(let j=-8;j<=8;j++)box(base,30+j*.5,2.55,11.83,.5,.13,1.31,j%2?ivory:'#d0594a').rotation.x=-.27
 sign(30,3.28,12.22,'PAW CLUB    /    PET SHOP',7.5,1.02,false)
}
function petInfo(){
 if(!me.pet)return '<small>'+tr('치앙마이에서 강물이를 만나 봐.','Meet Gangmul in Chiang Mai.')+'</small>'
 return '<button onclick="me.hidePet=!me.hidePet;keep();refreshPet();myInfo()">'+(me.hidePet?tr('펫 보이기','Show pet'):tr('펫 숨기기','Hide pet'))+'</button> <b>🐾 '+esc(me.pet.name)+'</b>'+(typeof petLevelInfo19==='function'?petLevelInfo19():'')+'<div class=pawOutfit>'+pawSet(me.pet.wear).map((n,k)=>'<span>'+pawParts()[k]+' · '+pawItem(k,n)+'</span>').join('')+'</div>'
}
function pawPanel(shop=false,k=0){
 if(shop&&(place===14?Math.hypot(px-23,pz+50)>3.4:place!==2||Math.hypot(px-30,pz-11.3)>3.4))return
 if(!me.pet&&!shop)return popup(tr('내 반려동물','My companion'),petInfo()+'<p><button onclick="myInfo()">← '+tr('내 정보','Profile')+'</button> <button onclick="eventsPanel()">'+tr('입양 안내','Adoption')+'</button></p>')
 let type=me.pet?.type||0,w=pawSet(me.pet?.wear),n=w[k],owns=i=>!i||me.pet?.items?.includes(k+'-'+i)
 popup('',`<div class="closet paws"><section><div class=row><b class=space>🐾 ${esc(me.pet?.name||'PAW CLUB')}</b><button onclick="${shop?'closeBox()':'myInfo()'}">${shop?'×':'←'}</button></div>
 <canvas id=fittingView></canvas><small>↔ ${tr('밀어 회전','Rotate')}</small><div id=onBody></div></section><section>
 <b>${shop?'PAW CLUB':tr('반려동물 옷장','Pet closet')}　● ${me.coins}</b><div id=fitTabs></div><div id=fitDetails></div>
 <div class=row><button id=pawReset>↶</button><button id=pawEquip class="accent space"></button></div>
 ${me.pet?'':'<small>'+tr('강물이에게 입양한 후 구매할 수 있어.','Meet Gangmul to adopt before buying.')+'</small>'}
 <div id=fitStock></div></section></div>`,'ward')
 let angle=-.62,view=$('fittingView'),down,prev=-1,stamp=0
 const draw=()=>{let wear=w.slice();wear[k]=n;portrait(view,{type,wear,angle},'pawMain')}
 view.onpointerdown=e=>{down=[e.clientX,angle];view.setPointerCapture(e.pointerId)}
 view.onpointermove=e=>{if(view.hasPointerCapture(e.pointerId)){angle=down[1]+.024*(e.clientX-down[0]);draw()}}
 const info=i=>$('fitDetails').textContent=pawItem(k,i)+(owns(i)?'':'　● '+pawPrice(k,i))
 function show(i){
 n=i;draw();info(i)
 const cost=owns(i)?0:pawPrice(k,i),btn=$('pawEquip')
 btn.textContent=cost?tr('구매 후 착용','Buy & wear')+' ● '+cost:i?tr('장착','Equip'):tr('벗기','Remove')
 btn.disabled=!me.pet||w[k]===i||cost>me.coins||(!shop&&!!cost)
 for(let b of $('fitStock').children)b.classList.toggle('selected',b.dataset.n==i)
 }
 $('pawReset').onclick=()=>show(w[k])
 $('pawEquip').onclick=async()=>{
 if(!me.pet||w[k]===n)return
 if(!owns(n)){
 let cost=pawPrice(k,n)
 if(!shop||cost>me.coins||!await ask97(pawItem(k,n)+'　● '+cost+'　'+tr('구매 후 입힐까?','Buy & wear?')))return
 me.coins-=cost;(me.pet.items??=[]).push(k+'-'+n)
 }
 if(n)goal("petwear");w[k]=n;me.pet.wear=w.slice();keep();refreshPet();ding();pawPanel(shop,k)
 }
 pawParts().forEach((label,i)=>{
 let tab=document.createElement('button');tab.textContent=label;tab.className=i===k?'on':'';tab.onclick=()=>pawPanel(shop,i);$('fitTabs').append(tab)
 let worn=document.createElement('button');worn.textContent=label+' · '+pawItem(i,w[i]);worn.onclick=()=>i===k?show(0):pawPanel(shop,i);$('onBody').append(worn)
 })
 for(let i=0;i<=6;i++){
 if(shop?!i:!owns(i)||w[k]===i)continue
 let b=document.createElement('button'),c=document.createElement('canvas'),wear=w.slice();wear[k]=i;b.dataset.n=i
 b.textContent=i?pawItem(k,i)+(owns(i)?' ✓':' · '+pawPrice(k,i)):tr('벗기','Remove');b.prepend(c);$('fitStock').append(b)
 const pCost=owns(i)?0:pawPrice(k,i),pBadge=document.createElement('span')
 pBadge.className='priceTag4'+(pCost<=0?' owned':'')
 pBadge.textContent=!i?tr('무료','Free'):owns(i)?tr('보유','Owned'):'● '+pawPrice(k,i)
 b.append(pBadge)
 portrait(c,{type,wear,angle:k===1?-1.13:-.43},'pawCard')
 b.onpointerenter=()=>info(i);b.onpointerleave=()=>info(n)
 b.onclick=()=>{let now=performance.now(),double=i===prev&&now-stamp<500;prev=i;stamp=now;show(i);if(!shop&&double)$('pawEquip').click()}
 }
 if(!$('fitStock').children.length)$('fitStock').textContent=tr('여분 없음 · 치앙마이 지도에서 PAW CLUB을 찾아봐.','No spares. Visit PAW CLUB in Chiang Mai.')
 show(n)
}
