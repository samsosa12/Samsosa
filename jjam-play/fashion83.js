// Winter street collection. Preserve all pre-existing garment indices.
const bands83=['#fff0dd','#211f33','#eb5c52','#00bba7','#7197ff','#ffa9d3','#b1e555','#a078fa']
const faceLabels83=()=>tr(['기본','아몬드형','둥근 눈','수염','주근깨','각진 턱','좁은 눈매','긴 얼굴'],['Classic','Almond','Round eyes','Beard','Freckles','Square jaw','Narrow eyes','Oval'])
// JJ:AM Remaster art spec · 70 charcoal/navy · 20 cream/silver · 10 neon purple/cyan
const ART83={ink:'#1b2033',charcoal:'#242736',navy:'#1e2b48',slate:'#343a4a',cream:'#eadfca',silver:'#c4cad6',purple:'#8b66f0',cyan:'#43d9d6',plum:'#4a3566'}
const premium83=[
 ['#232a3a','#4de4de','Night Shift Puffer','Night Shift Cargo','Moss Hiker'],
 ['#d9d5c8','#27324e','Polar Crew','Polar Parachute','Ice Slip-on'],
 ['#2b2e3e','#efe3c9','Velvet Varsity','Velvet Track','Carmine High'],
 ['#6f4bb5','#d7d2c4','Iris Rugby','Iris Bootcut','Iris Suede'],
 ['#22324d','#e9ddc4','Field Shell','Field Utility','Thicket Boot'],
 ['#3b2a4a','#a57cff','Burnt Fleece','Clay Stacks','Ember Runner'],
 ['#1b2033','#5de6e0','Phantom Anorak','Phantom Cargo','Phantom Tech'],
 ['#e8dfcc','#253355','Cream Moto','Canvas Carpenter','Cream Court']
]
for(const [color,trim,shirt,pants,shoe] of premium83){
 clothing.push(color)
 newClothes.shirt.push(shirt)
 newClothes.pants.push(pants)
 newClothes.shoe.push(shoe)
}
function topCut83(i){
 // 0 tee, 1 varsity, 2 hoodie, 3 outerwear, 4 track, 5 long-sleeve, 6 puffer.
 if(i>=48)return [0,5,1,4,0,5,2,0,0,5,0,1][i-48]||0
 if(i>=40)return [6,5,1,5,3,5,2,4][i-40]
 if(i>=12&&i<17)return 0
 if(i===4||i===18||i===20||i===28||i===33||i===36)return 5
 if(i===11)return 4
 return i%4
}
function renFit83(i){return [12,3,1,3,3,1,3][topCut83(i)]}
function accent83(index,fallback){return premium83[index-40]?.[1]||fallback}
function hairShape83(face,p,c){
 const i=p.hair
 if(i<17)return
 const darken='#'+new T.Color(c).multiplyScalar(.62).getHexString()
 // Crown pieces are omitted underneath hats. Low ties and side locks remain visible.
 if(p.hat){
 if(i===19)ball(face,0,.012,-.155,.308,.207,.203,c)
 if(i===22||i===24)for(const d of [-1,1])ball(face,d*.141,-.105,-.231,.059,.21,.067,c)
 return
 }
 if(i===17){
 for(let j=-2;j<=2;j++){
 const tuft=mesh(face,cone,0,.338-.027*j*j,j*.118-.027,.092,.304-.025*j*j,.12,c)
 tuft.rotation.x=j*.32
 }
 }else if(i===18){
 for(const d of [-1,1]){
 cyl(face,d*.193,.267,-.038,.092,.082,.096,gold).rotation.z=-d*.38
 mesh(face,cone,d*.247,.37,-.037,.108,.279,.107,c).rotation.z=-d*.54
 ball(face,d*.178,.153,.14,.137,.088,.099,c).rotation.z=d*.42
 }
 }else if(i===19){
 ball(face,0,.199,-.067,.424,.322,.36,c)
 for(let j=0;j<11;j++){
 const t=j*2*Math.PI/11
 ball(face,.354*Math.cos(t),.189+.249*Math.sin(t),-.027,.115,.109,.143,j%3?c:darken)
 }
 for(const d of [-1,1])ball(face,d*.126,.219,.189,.15,.112,.104,c)
 }else if(i===20){
 ball(face,0,.296,.053,.266,.139,.298,c).rotation.x=-.31
 ball(face,0,.313,.201,.239,.142,.196,c).rotation.z=-.2
 for(let j=-1;j<=1;j++)ball(face,j*.084,.339,.243,.047,.086,.154,darken).rotation.x=-.25
 }else if(i===21){
 for(const d of [-1,1]){
 link(face,[d*.099,.266,0],[d*.203,.443,-.021],.023,c)
 ball(face,d*.218,.479,-.021,.077,.067,.072,c)
 ball(face,d*.218,.461,.022,.046,.016,.04,gold)
 }
 }else if(i===22){
 for(let j=-2;j<=2;j++){
 const h=.274-.023*j*j
 ball(face,j*.097,h,.003,.053,.088,.251,c).rotation.x=.04
 ball(face,j*.092,h-.155,-.206,.05,.192,.089,c).rotation.x=.26
 }
 for(const d of [-1,1]){
 link(face,[d*.149,.109,-.21],[d*.184,-.283,-.258],.052,c)
 cyl(face,d*.18,-.217,-.256,.054,.029,.054,gold)
 }
 }else if(i===23){
 for(let j=0;j<9;j++){
 const a=j*Math.PI*2/9,spike=mesh(face,cone,.248*Math.cos(a),.217,.221*Math.sin(a)-.043,.097,.303,.1,c)
 spike.quaternion.setFromUnitVectors(new v3(0,1,0),new v3(Math.cos(a),.78,Math.sin(a)).normalize())
 }
 mesh(face,cone,0,.361,0,.114,.263,.146,c)
 }else if(i===24){
 cyl(face,0,.305,-.078,.122,.074,.124,'#c65041')
 for(let j=0;j<5;j++){
 const a=2*Math.PI*j/5
 ball(face,.091*Math.cos(a),.397,.09*Math.sin(a)-.078,.1,.11,.112,c)
 }
 link(face,[-.23,.328,-.096],[.216,.462,-.076],.012,gold)
 ball(face,.216,.462,-.076,.033,.033,.033,'#f7624e')
 }
}
function features83(face,p,hc){
 const i=p.face||0
 const [width,height,spacing,eyeW,eyeH,tilt]=[
 [1,.858,.1,.038,.052,0],[.975,.876,.099,.055,.031,.12],[1.044,.84,.107,.052,.059,0],[1.01,.87,.098,.038,.052,0],
 [1.03,.855,.107,.04,.045,.06],[1.063,.837,.097,.043,.041,0],[.96,.871,.101,.06,.023,.1],[.934,.937,.094,.043,.051,0]
 ][i]||[1,.858,.1,.038,.052,0]
 face.scale.set(width,height,.949)
 
 if(p.eyes&&p.eyes!==2)return
 for(const d of [-1,1]){
 box(face,d*spacing,.012,.23,eyeW,eyeH,.04,dark).rotation.z=d*tilt
 ball(face,d*spacing-.004,.012+eyeH*.17,.251,.007,.008,.005,ivory)
 if(!p.eyes){
 box(face,d*spacing,.078,.219,i===6?.095:.077,i===5?.021:.014,.017,hc).rotation.z=d*tilt
 if(i===4)for(let k=0;k<3;k++){
 const x=.092+k*.024
 ball(face,d*x,-.032-(k%2)*.022,.225-.013*k,.008,.008,.012,'#85563d')
 }
 }
 }
}
function top83(top,p,w,fit,col,trim,bottom,custom){
 const accent=accent83(p.shirt,trim)
 if(fit===6){
 // Baffled insulation with a stand collar and zipped center.
 for(let j=0;j<4;j++){
 const step=(.58-bottom)/4
 cyl(top,0,bottom+step*(j+.5),0,w+.058,step-.006,.258,col)
 }
 cyl(top,0,.608,0,.224,.127,.203,col)
 for(const d of [-1,1])box(top,d*.193,bottom+.112,.216,.024,.15,.023,accent).rotation.z=-d*.39
 }
 if(fit===1||fit===3||fit===4||fit===6){
 const z=fit===6?.264:.242
 box(top,0,(bottom+.603)/2,z,.019,.603-bottom,.016,fit===4?dark:trim)
 box(top,0,.508,z+.012,.034,.055,.014,gold)
 if(fit===1)for(const d of [-1,1])ball(top,d*.104,.596,.133,.098,.047,.092,accent).rotation.z=-d*.37
 if(fit===3||fit===4)for(const d of [-1,1]){
 box(top,d*.104,.508,.218,.083,.19,.036,col).rotation.z=d*-.66
 box(top,d*.178,bottom+.122,.193,.024,.128,.033,accent).rotation.z=-d*.4
 }
 }
 if(custom)return
 if(p.shirt===41||p.shirt===43||p.shirt===45){
 for(let i=0;i<(p.shirt===43?3:1);i++)cyl(top,0,.439-i*.088,0,w+.029,.053,.222,accent)
 }
 if(p.shirt===46||p.shirt===47)for(const d of [-1,1])link(top,[d*.256,.452,.159],[d*.021,.323,.24],.017,accent)
}
function denim83(p,d,leg,shin,cut,ankle,pc,shorts){
 if(p.pants>=40){
 const accent=accent83(p.pants,ivory),cargo=[40,44,46].includes(p.pants)
 if(cargo){
 box(leg,d*.143,-.219,.014,.077,.156,.218,pc)
 box(leg,d*.164,-.161,.014,.053,.036,.217,accent)
 box(leg,d*.184,-.237,.029,.008,.058,.023,accent)
 }else if(p.pants===42){
 for(const z of [-.04,.04])box(leg,d*.15,-.172,z,.016,.35,.019,accent)
 }else if(p.pants===47)box(leg,d*.143,-.162,.017,.05,.055,.208,accent)
 }
 if(!shorts&&(p.low83||p.pants===45||p.pants===41)){
 for(let j=0;j<3;j++){
 const extent=ankle+.012+.009*j
 cyl(shin,0,-cut+.06-j*.043,0,extent,.052,extent*1.1,pc).rotation.z=d*(j===1?.112:-.089)
 }
 }
}
function sneaker83(p,d,root,sx,boot){
 const i=p.shoe,c=accent83(i,ivory)
 if(i<40)return
 if(boot){
 box(root,0,-.277,.111,.19,.052,.116,c)
 box(root,0,-.254,-.099,.044,.137,.032,c)
 }
 if(i===41||i===43)ball(root,0,-.33,.145,sx*.91,.051,.112,c)
 if(i===40||i===44||i===45||i===46){
 for(let k=0;k<4;k++)box(root,0,-.465,-.08+.1*k,sx*1.69,.026,.064,dark)
 }
 box(root,0,-.372,-.134,sx*1.24,.048,.048,c)
 box(root,d*sx,-.38,.024,.017,.04,.162,c).rotation.x=i%2?.28:-.33
}

// ---- JJ:AM Remaster: unified NPC looks, art details & Gangmul's trainer outfit ----
const look83=[
 {shirt:0,pants:13,shoe:12,hat:0,phones:0},
 {shirt:1,pants:2,shoe:41,hat:0,phones:5},
 {shirt:42,pants:40,shoe:46,hat:0,phones:0},
 {shirt:43,pants:41,shoe:43,hat:0,phones:0},
 {shirt:46,pants:13,shoe:12,hat:0,phones:6},
 {shirt:3,pants:1,shoe:2,hat:0,phones:0},
 {shirt:44,pants:3,shoe:44,hat:0,phones:0},
 {shirt:9,pants:2,shoe:5,hat:0,phones:0},
 {shirt:7,pants:6,shoe:46,hat:0,phones:0},
 {shirt:2,pants:9,shoe:41,hat:0,phones:0},
 {shirt:6,pants:3,shoe:6,hat:0,phones:6},
 {shirt:5,pants:0,shoe:46,hat:0,phones:0}
]
function npcLook83(j,place){
 const L=look83[Math.abs(j*7+(place||0)*3)%look83.length]
 const fallback={shirt:(j*5+(place||0)+2)%12,pants:(j+1)%6,shoe:(j+4)%12}
 return {shirt:L?L.shirt:fallback.shirt,pants:L?L.pants:fallback.pants,shoe:L?L.shoe:fallback.shoe,hat:L?L.hat:0,phones:L?L.phones:0}
}
function gangmulLook83(){
 return {shirt:43,pants:40,shoe:41,hat:0,phones:5,skin:2,sex:1,hair:7,dye:8,fit:2,face:2}
}
const shadeCache83=new Map()
function shade83(c,m=.82){const k=c+m;let v=shadeCache83.get(k);if(!v){v='#'+new T.Color(c).multiplyScalar(m).getHexString();shadeCache83.set(k,v)}return v}
function detail83(top,arms,legs,p,w,col,trim,fit,bottom,pc){
 const neon=p.shirt===43||p.shirt===45||p.shirt===4||p.shirt===8?ART83.purple:p.shirt>=40?(p.shirt===46||p.shirt===40?ART83.cyan:accent83(p.shirt,trim)):p.shirt===7?ART83.purple:p.shirt===2||p.shirt===6?ART83.cyan:trim
 // Hood lining & cord tips
 if(fit===2){
  ball(top,0,.622,-.173,.262,.14,.104,'#171b29')
  for(const d of [-1,1])ball(top,d*.056,.392,.25,.021,.035,.018,neon)
 }
 // Crew collar band / varsity rib
 if(fit===0)cyl(top,0,.649,0,.176,.027,.151,trim)
 if(fit===1&&p.shirt<40)for(const d of [-1,1])box(top,d*.094,.61,.141,.114,.036,.06,neon).rotation.z=-d*.4
 // Zipper teeth & pull
 if(fit===1||fit===3||fit===4||fit===6){
  const z=fit===6?.271:.249
  for(let j=0;j<9;j++)box(top,0,bottom+.075+j*((.555-bottom)/9),z,.029,.012,.012,dark)
  box(top,0,.492,z+.007,.05,.021,.016,neon)
 }
 if(fit===5)box(top,0,.566,.236,.013,.128,.016,trim)
 // Neon stitch along hem
 if(p.shirt<48)cyl(top,0,bottom+.036,0,w+.032,.009,.234,neon)
 // Sleeve cuff stitch
 for(let i=0;i<2;i++){const d=i?1:-1;cyl(arms[i].arm,.022*d,-.238,0,.137,.01,.157,neon)}
 // Cargo pocket + flap stitch on non-premium trousers
 if(p.pants<40&&![2,6,9,18].includes(p.pants))for(let i=0;i<2;i++){
  const d=i?1:-1,leg=legs[i].leg
  box(leg,d*.147,-.216,.025,.046,.13,.148,shade83(pc,.8))
  box(leg,d*.15,-.154,.026,.053,.032,.153,neon)
 }
 // Pet-trainer cross strap & treat pouch for headphone wearers
 if(p.phones){
  link(top,[-.196,.585,.19],[.196,.205,.208],.017,neon)
  box(top,.2,.185,.21,.114,.122,.062,ART83.ink)
  box(top,.2,.245,.212,.119,.023,.064,neon)
 }
}
