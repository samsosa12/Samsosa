const groups=['건반','패드','벨','플럭','베이스','리드','코드','드럼']
const words=['피아노 로즈 따뜻한 몽글','신스 공간 몽환 구름','종소리 유리 맑은','기타 현악기 짧은','저음 서브 808','멜로디 신스','화음 재즈','킥 스네어 하이햇 퍼커션']
const family=['Keys','Pad','Bell','Pluck','Bass','Lead','','']
const variant=['Mellow','Dust','Dawn','Velvet','Glass','Misty','Bubble','Vinyl','Honey','Night','Tape','Bloom']
const chords=['maj7','m7','maj9','m9','6','sus2','sus4','7','add9','m11','dim7','6/9']
const intervals=[[0,4,7,11],[0,3,7,10],[0,4,7,11,14],[0,3,7,10,14],[0,4,7,9],[0,2,7],[0,5,7],[0,4,7,10],[0,4,7,14],[0,3,7,10,14,17],[0,3,6,9],[0,4,7,9,14]]
const kinds=[0,0,2,0,1,4,3,1,0,2,6,6,7,...Array(16).fill(7)]
for(let g=0;g<8;g++)for(let v=0;v<12;v++){
 let n=g===6?'C'+chords[v]:g===7?['808 Kick','Dust Kick','Punch Kick','Tape Snare','Rim Snare','Brush Snare','Silk Hat','Dry Hat','Rain Hat','Clap Stack','Lo Tom','Shaker Duo'][v]:variant[v]+' '+family[g]
 names.push(n);kinds.push(g)
}
names.push('Subway Dust','Neon Drops','Bamboo Rain','Tide Harp','Aurora Choir','Orbit Pulse','Steppe Wind','Han River Tape')
kinds.push(0,2,3,3,1,5,1,0)
// More instruments below
function synth(i,shift=0){
 const hz=freq*2**(shift/12)
 let v=(i-29)%12,g=kinds[i],r=v/11,dur=[3,4,3,1.6,2.4,2.3,3.3,1][g],a=new Float32Array(Math.round(SR*dur)),seed=43*i,last=0
 let s=Math.sin,e=Math.exp,decay=[1.8,.43,1.6,6,1.6,1.5,1,12][g]*(.7+(v%4)*.24),atk=g===1?.09+.39*r:.005,ratios=intervals[v].map(n=>2**(n/12)),tune=[1,1.5,2,3,4,1.01,2.01,1.25,3.5,5,7,2.5][v]
 for(let j=0;j<a.length;j++){
 let t=j/SR,x=pi*t*hz+.16*r*s(t*(18+v)),z=0,n=(seed=seed*16807%2147483647)/1073741824-1
 switch(g){
 case 0:z=.56*s(x+(.2+1.6*r)*s(tune*x)*e(-6*t))+.18*s(x*2.001)+.12*s(3*x)*e(-3*t);break
 case 1:z=.27*(s(x)+s(x*(1.002+.01*r))+s(x*(.998-.008*r)))+.1*s(x*tune);break
 case 2:z=.47*s(x)+.26*s(x*(2.3+4*r))*e(-2*t)+.17*s(x*7.1)*e(-6*t);break
 case 3:z=.7*s(x+(1+3*r)*s(tune*x)*e(-17*t))+.14*n*e(-90*t);break
 case 4:z=.63*Math.tanh((1+3*r)*s(x/4+.23*s(x*tune/2)*e(-5*t)))+.15*s(x/2);break
 case 5:z=.52*s(x+(.2+2*r)*s(tune*x))+.16*s(2*x)+.17*s(x*1.006);break
 case 6:for(let h of ratios)z+=.83*s(h*x+.27*s(2*h*x)*e(-4*t))/ratios.length;break
 case 7:if(v<3)z=s(pi*((43+v*9)*t+3*(1-e(-50*t))))*e(-t*(5+v*4))
 else if(v<6)z=(.38*s(t*(930+v*104))+.59*n)*e(-t*(10+v*2))
 else if(v<9)z=(n-last)*.38*e(-t*(20+(v-6)*26))
 else if(v===9)z=n*.68*e(-Math.max(0,t-.04)*22)*(.64+.35*s(370*t))
 else if(v===10)z=.88*s(pi*88*t-3*e(-12*t))*e(-9*t)
 else z=.4*(n-last)*(e(-36*t)+.56*e(-45*Math.abs(t-.13)))
 }
 last=n;a[j]=z*Math.min(1,(dur-t)*12)*(g===7?Math.min(1,t/.004):Math.min(1,t/atk)*e(-decay*t))
 }
 let b=new AudioBuffer({length:a.length,sampleRate:SR,numberOfChannels:1});b.copyToChannel(a,0);if(!shift)buf[i]=b;return b
}
function special(i,shift=0){
 const hz=freq*2**(shift/12)
 let a=new Float32Array(SR*4),sin=Math.sin,e=Math.exp,seed=2,last=0
 for(let j=0;j<a.length;j++){
 let t=j/SR,x=pi*hz*t,n=(seed=seed*16807%2147483647)/1073741824-1,z=0;last=.88*last+.12*n
 switch(i-125){
 case 0:z=(.63*sin(x+.68*sin(2*x)*e(-5*t)+.29*sin(t*27))+.13*sin(3*x)+.06*last)*e(-1.8*t);break
 case 1:z=.48*sin(x)*e(-1.6*t)+.22*sin(x*2.71)*e(-5*t)+.18*sin(x*2)*e(-4*Math.abs(t-.36));break
 case 2:z=(.63*sin(x+1.7*e(-29*t)*sin(3*x))+.21*sin(2*x)+.24*last*e(-36*t))*e(-3.4*t)+.12*sin(x*2)*e(-12*Math.abs(t-.245));break
 case 3:z=.61*sin(x+.3*sin(t*14))*e(-2*t)+.2*sin(x*1.5)*e(-9*Math.abs(t-.19))+.19*sin(x*2)*e(-8*Math.abs(t-.39));break
 case 4:z=(sin(x)+sin(x*1.004)+sin(x*.998)+.55*sin(x*2+.5*sin(t*9)))*.23*(1-e(-5*t))*e(-.6*t);break
 case 5:z=(.48*sin(x+sin(x*2)*sin(t*5))+.24*sin(x*.5))*(.67+.33*sin(t*29))*e(-1.1*t);break
 case 6:z=(.56*sin(x+.3*sin(32*t))+.18*sin(2*x)+.13*last)*e(-1.06*t)*(1-e(-10*t));break
 case 7:z=(.47*sin(x+.32*sin(31*t))+.21*sin(2.002*x)+.23*sin(x*.997))*(.85+.15*sin(18*t))*e(-1.34*t)
 }
 a[j]=z*Math.min(1,t*240,(4-t)*6)
 }
 let b=new AudioBuffer({length:a.length,sampleRate:SR,numberOfChannels:1});b.copyToChannel(a,0);if(!shift)buf[i]=b;return b
}
const extras=['Nylon','Strat Clean','Jazz Hollow','Koto','Sitar','Mandolin','Ukulele','Plucked Oud','Silk Violin','Soft Viola','Dark Cello','String Choir','Brass Ensemble','Velour Horn','Muted Trumpet','Tape Strings','Air Flute','Bamboo Flute','Clarinet','Harmonica','Reed Organ','Mellow Sax','Pan Flute','Ocarina','Kalimba','Marimba','Vibraphone','Gamelan','Celesta','Steel Pan','Music Box','Glass Harp']
names.push(...extras,...['Pearl','Clay','Velvet','Short','Glide','Warehouse','Soft Clip','Dust','Drill','Sub Zero','Honey','Tail'].map(n=>'808 '+n))
kinds.push(...extras.map((_,i)=>8+(i>>3)),...Array(12).fill(12));
// Append only: archived projects, NPC parts and players share the same numeric IDs.
const newBank83=names.length
const bank83=[
 [0,'Felt Upright|Canal Rhodes|Spinet No. 5|Wax Wurli|Cinema Piano|Night Organ|Bell Tines|Broken Tape'],
 [1,'Polar Silk|Snow Blanket|Night Ferry|Cashmere|Vapor Choir|Signal Bloom|Sky Garden|Quiet Aurora'],
 [3,'Rain Nylon|Air Harp|Muted Wire|Cellophane|Ribbon Koto|Bridge Pick|Hollow Body|Sun Ukulele'],
 [4,'Round Upright|Short Moog|Pocket Bass|Fretless|Muted Thumb|Rubber Sub|Midnight Reese|Rubber FM'],
 [5,'Soft Whistle|Snow Lead|Amber Mono|Neon Flute|Slow Brass|Silk Reed|After Dark|Thin Air'],
 [11,'Frost Vibes|Toy Celesta|Water Bell|Orchid Bar|Tin Kalimba|Cedar Mallet|Porcelain|Metro Chime']
]
for(const [kind,list] of bank83){const items=list.split('|');names.push(...items);kinds.push(...items.map(()=>kind))}
const newDrums83=names.length
const drumGroups83=[
 ['킥','Kick',[13,17,113,114,115],'Subway Kick|Warehouse Kick|Soft Thud|Felt Kick|Boom Kick|Garage Kick'],
 ['스네어','Snare',[14,116,117,118],'Oak Snare|Tight Snare|Paper Snare|Brush Snare 2|Steel Snare|Air Snare'],
 ['클랩','Clap',[16,26,122],'Duo Clap|Palm Clap|Street Clap|Tape Clap|Choir Clap|Hall Clap'],
 ['닫힌 햇','Closed hat',[15,119,120,121],'Pepper Hat|Micro Hat|Silk Tip|Chick Hat|Edge Hat|Velour Hat'],
 ['열린 햇','Open hat',[21],'Open 606|Open Jazz|Open Sand|Open Sizzle|Open Deep|Open Loose'],
 ['심벌','Cymbal',[28],'Bowed Ride|Crash Thin|Splash|Copper Ride|Crash Wash|Ride Bell'],
 ['탐','Tom',[22,24,123],'Floor Tom|Cedar Tom|Rack Tom|Steel Tom|Pitch Tom|Disco Tom'],
 ['퍼커션','Percussion',[18,19,20,23,25,27,124],'Low Conga|High Bongo|Bamboo Rim|Finger Tap|Soft Claves|Glass Block'],
 ['루프','Loop',[12],'']
]
for(const [,,ids,list] of drumGroups83)if(list)for(const name of list.split('|')){ids.push(names.length);names.push(name);kinds.push(7)}
// Stage 3 · Tape Fish bonus samples. Locked until the matching Pattaya fish is caught (15).
const fishBase15=names.length,fishCount15=12
const fishNames15=['Tape Fish · Anchovy Bleep','Tape Fish · Goby Bass','Tape Fish · Herring Keys','Tape Fish · Mackerel Pluck','Tape Fish · Reef Pad','Tape Fish · Filefish Lead','Tape Fish · Lion Stab','Tape Fish · Stone Keys','Tape Fish · Barracuda Bass','Tape Fish · Jack Pluck','Tape Fish · Gold Bell','Tape Fish · Grouper Sub']
const fishKinds15=[2,4,0,3,1,5,2,0,4,3,2,4]
for(let i=0;i<fishCount15;i++){names.push(fishNames15[i]);kinds.push(fishKinds15[i])}
const builtins=names.length
function newTone83(i,shift){
 const percussion=i>=newDrums83,index=i-(percussion?newDrums83:newBank83)
 const family=Math.floor(index/(percussion?6:8)),v=index%(percussion?6:8)
 const {sin:s,exp:e,tanh}=Math
 const hz=freq*2**(shift/12)/(family===3?4:1)
 const dur=percussion?[1.3,.9,.85,.28,.8,2,1.2,.64][family]:[3.2,4,2.1,2.4,2.6,2.8][family]
 const a=new Float32Array(SR*dur)
 const ratio=[1,2,3,1.5,2.006,4,5,2.5][v],detune=[.002,-.003,.0007,.006,-.005,.0028,.009,.0019][v]
 const attack=percussion?.004:[Math.max(.004,.002+v*.0009),.055+v*.045,.004,.004,.009+.012*v,.004][family]
 const pitch=[115,189,414,278,671,922][v]
 let seed=127*i,last=0,lp=0
 for(let j=0;j<a.length;j++){
 const t=j/SR,noise=(seed=seed*16807%2147483647)/1073741824-1
 const hp=(noise-last)*.5;last=noise;lp+=(noise-lp)*(.17+v*.047)
 let z=0
 if(percussion){
 const x=t*pi
 switch(family){
 case 0:{
 const wave=s(x*(39+5*v)+(9+v*1.5)*(1-e(-(44+v*7)*t)))
 z=tanh(wave*(1+.33*v))*e(-(4+v*2)*t)+(.24-.024*v)*hp*e(-t*240);break}
 case 1:z=(.34*s(x*(149+19*v)+1.5*(1-e(-54*t)))+.13*s(x*(272+24*v)))*e(-(18+4*v)*t)+(.45*lp+.18*noise+.08*hp)*e(-(10+4*(v%3))*t);break
 case 2:{
 const d=.008+.001*v,count=2+v%3
 z=(.86*lp+.15*hp)*(t<d*count?e(-166*(t%d)):.45*e(-(t-d*count)*(29-3*v)));break}
 case 3:case 4:case 5:{
 const rate=family===3?39+v*11:family===4?6+v*1.7:2.3+v%3
 const ring=s(x*(4103+371*v))*s(x*1053)+s(x*(6427+226*v))*s(x*1439)
 z=(.28*hp+.056*ring+(family===5?.16*s(x*(1820+317*v))*e(-t*4):0))*e(-rate*t);break}
 case 6:z=(.75*s(x*(67+21*v)+(2+v*1.6)*(1-e(-t*29)))+.19*s(x*(97+31*v)))*e(-(7+v)*t)+.13*noise*e(-t*92);break
 case 7:z=(.68*s(x*pitch+3*(1-e(-65*t)))+.28*s(x*pitch*1.59)) *e(-(13+v*8)*t)+.23*lp*e(-164*t);break
 }
 }else{
 const x=pi*hz*t,m=s(x*ratio),vib=s(t*(24+v))*.08
 switch(family){
 case 0:z=(.61*s(x+(.25+.22*v)*m*e(-4*t))+.17*s(2*x)+.2*s(x*(1+detune))+.06*lp*e(-64*t))*e(-t*(.9+.37*(v%4)));break
 case 1:z=(.36*s(x+.6*vib)+.32*s(x*(1+detune))+.18*s(x*(1-detune))+.105*m*(1+s(2.1*t)))*e(-.35*t);break
 case 2:z=(.68*s(x+1.7*m*e(-14*t))+.2*s(x*(2+detune))+.17*noise*e(-90*t))*e(-(2+.48*v)*t);break
 case 3:z=tanh((1+.42*v)*s(x+.43*m*e(-8*t))+.19*s(2*x))*e(-(1+(v%3)*.8)*t);break
 case 4:z=(.64*s(x+vib+(.25+.16*v)*m)+.15*s(x*(2+detune)+vib))*e(-.97*t);break
 case 5:z=.61*s(x)*e(-(1.65+v%3)*t)+.28*s(x*(2.4+v*.74))*e(-t*6)+.17*m*e(-13*t);break
 }
 }
 a[j]=z*Math.min(1,t/attack,(dur-t)*28)
 }
 const b=new AudioBuffer({numberOfChannels:1,length:a.length,sampleRate:SR})
 b.copyToChannel(a,0);if(!shift)buf[i]=b
 return b
}

function extraTone(i,shift=0){
 if(i>=newBank83&&i<builtins)return newTone83(i,shift)
 const hz=freq*2**(shift/12)
 let g=kinds[i],r=(i-133)%8,timbre=[2,3,4,2.01,5,1.5,6,3.5][r],a=new Float32Array(SR*3),s=Math.sin,e=Math.exp
 for(let j=0;j<a.length;j++){
 let t=j/SR,x=pi*hz*t,z=0
 if(g===8)z=(s(x+.58*s(x*timbre)*e(-12*t))+.26*s(2.005*x)+.12*s(x*3))*e(-(1.3+r*.31)*t)
 if(g===9){let f=x/(r===2?2:1)+.15*s(t*31);for(let k=1;k<=r+3;k++)z+=(s(k*f)+s(k*f*1.003))*.38/k;z*=Math.min(1,t*6)*e(-.43*t)}
 if(g===10){let f=x+.18*s(t*(26+r));z=(s(f)+(.08+r*.038)*s(timbre*f)+.11*s(3*f))*(1-e(-t*(14+r*5)))*e(-.71*t)}
 if(g===11)z=s(x)*e(-t*(3+r%3))+.44*s((2.53+r*.62)*x)*e(-t*7)+.22*s(x*2)*e(-5*t)
 if(g===12){let h=i-165;z=Math.tanh((1+(h%4)*.64)*s(x/4+(.1+h*.16)*(1-e(-t*(h===4?12:55))))+.19*s(x/2))*e(-t*[1.4,2,1.1,6,1.6,2.1,1.8,3,.95,1.25,2.5,.64][h])}
 a[j]=z*Math.min(1,t*210,(3-t)*12)
 }
 let b=new AudioBuffer({length:a.length,sampleRate:SR,numberOfChannels:1});b.copyToChannel(a,0);if(!shift)buf[i]=b;return b
}
const drumSlots=[13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28]
function percussion(i){
 let a=new Float32Array(SR*1.8),seed=i*111,u=0,y=0,s=Math.sin,e=Math.exp
 for(let j=0;j<a.length;j++){let t=j/SR,n=(seed=seed*16807%2147483647)/1073741824-1,x=pi*t,h=n-u;u=n;y+=.36*(n-y);let v=0
 if([13,113,114,115,17].includes(i)){let k=i===17?0:i===13?2:i-112;v=s(x*(k?42+6*k:49)+(k?11:1.2)*(1-e(-t*61)))*e(-(k?6+2*k:2)*t)+.11*n*e(-300*t)}
 else if([14,116,117,118].includes(i)){let k=i===14?1:i-115;v=(.66*y+.33*n)*e(-t*(11+4*k))+.43*s(x*(143+27*k))*e(-t*26)}
 else if([16,122,26].includes(i)){let h2=i===26?.007:.012;v=(y-.18*n)*((t<3*h2?e(-135*(t%h2)):.36*e(-(t-3*h2)*28)))}
 else if(i===21){let metal=s(6180*x)*s(1427*x)+s(7540*x)*s(933*x)+s(8210*x)*s(2421*x);v=(.32*h+.094*metal)*(.72+.28*e(-65*t))*e(-6.4*t)*clamp((.59-t)*30,0,1)}
 else if(i===22||i===123){let phase=x*(i===22?88:101)+6.2*(1-e(-t*31));v=(.77*s(phase)+.23*s(phase*1.55)*e(-9*t))*e(-7.8*t)+.12*h*e(-90*t)}
 else if([15,119,120,121,28,19,124].includes(i))v=.37*h*e(-t*({15:51,119:39,120:69,121:29,22:7,28:3,19:19,124:34}[i]))*(.76+.24*s(834*t))+(i===124?.19*h*e(-60*Math.abs(t-.117)):0)
 else if(i===25){let time=t<.22?t:t-.22,q=clamp(time/(t<.22?.22:.16),0,1),w=Math.sin(Math.PI*q),p=2*Math.PI*(t<.22?64:47)*(q+.48*w);v=w*(.41*s(p+2.7*s(p*.46))+.19*s(2.4*p)+.18*s(3.7*p)+.045*y)}
 else v=(s(x*({18:610,20:407,21:100,23:900,24:177,27:553,123:83}[i]||250))+.34*s(x*819))*e(-t*({23:168,18:69,20:40,27:13}[i]||11))
 a[j]=v*Math.min(1,t/.0035,(1.8-t)*30)
 }
 let b=new AudioBuffer({length:a.length,sampleRate:SR,numberOfChannels:1});b.copyToChannel(a,0);return buf[i]=b
}
// Stage 2 · curated front row (36 core sounds: piano/EP → bass → 808 → pad → lead/pluck → drums → brass → bell).
// Everything else stays available behind the "+ 더 많은 악기" toggle or search.
const curated83=[1,0,181,177,180,3,178,201,203,5,206,17,165,4,185,189,6,193,194,209,210,89,213,13,14,15,16,225,232,237,243,249,2,217,218,10]
let more83=false
let favorites=JSON.parse(localStorage.jamLikes||'[]'),listened=JSON.parse(localStorage.jamHistory||'[]'),preview,cat=-1,held={}
function listen(i){wake();preview?.stop();preview=sound([i,0,0,Math.min(1,1.6/create(i).duration)])}
let soundTarget83=false,drumFilter83=-1
function library(desk=false){
 soundTarget83=desk
 cat=desk?(kinds[idx]??-4):-1;drumFilter83=-1
 more83=false
 popup(tr('샘플','Library')+' · '+names.length,`<input id=search type=search placeholder="${tr('검색 · 몽글, 기타, 킥, 808','Search sounds')}" oninput="cat=drumFilter83=-1;filterSounds()"><div id=filters class=row></div><div id=drumFilters83 class=row></div><div id=results></div>`,'wide');filterSounds()
}
function switchCat83(k,slot=-1){
 cat=k;drumFilter83=slot;$('search').value='';filterSounds()
}
function useSound83(i){
 if(soundTarget83){
  if(typeof quickTarget84!=='undefined'&&quickTarget84!=null){quickSet84(quickTarget84,i);quickTarget84=null;tracks();return}
  deskPick(i);tracks()
 }
 else{pick(i);closeBox()}
}
function filterSounds(){
 const labels=tr('건반 패드 벨 플럭 베이스 리드 코드 드럼 기타 현악 관악 말렛 808','Keys Pads Bell Pluck Bass Lead Chords Drums Guitars Strings Winds Mallets 808').split(' ')
 $('filters').innerHTML=[tr('전체','All'),'★',tr('최근','Recent'),tr('내 파일','Files'),...labels].map((s,j)=>{let k=j<4?-j-1:j-4;return '<button class="'+(cat===k?'on':'')+'" onclick="switchCat83('+k+')">'+s+'</button>'}).join('')
 const sub=$('drumFilters83')
 sub.hidden=cat!==7
 sub.innerHTML=cat!==7?'':[tr('전체 드럼','All drums'),...drumGroups83.map(([ko,en])=>tr(ko,en))].map((n,j)=>'<button class="'+(drumFilter83===j-1?'on':'')+'" onclick="switchCat83(7,'+(j-1)+')">'+n+'</button>').join('')
 let q=$('search').value.trim().toLowerCase(),r=$('results');r.replaceChildren()
 const groupOf=i=>kinds[i]===7?drumGroups83.findIndex(g=>g[2].includes(i)):-1
 const passes=i=>{
  if(!names[i])return false
  if(typeof lockedFish15==='function'&&lockedFish15(i))return false
  const k=kinds[i],group=groupOf(i)
  if(cat===-2&&!favorites.includes(i)||cat===-4&&(i<builtins||(typeof isFish15==='function'&&isFish15(i)))||cat>=0&&k!==cat||drumFilter83!==-1&&group!==drumFilter83)return false
  const tags=group<0?words[k]||'':drumGroups83[group].slice(0,2).join(' ')+' 드럼 drums'
  return (names[i]+' '+tags+' '+(labels[k]||'')).toLowerCase().includes(q)
 }
 const addRow=i=>{let row=document.createElement('div');row.innerHTML='<button onclick="audition('+i+',this)">▶</button><button class="space '+(i===idx?'on':'')+'" onclick="useSound83('+i+')">'+esc(names[i])+'</button>'+(i>=builtins?'':'<button onclick="star('+i+',this)">'+(favorites.includes(i)?'★':'☆')+'</button>');r.append(row)}
 let order
 if(cat===-3)order=listened.filter(passes)
 else if(cat===-1&&!q){
  const cur=curated83.filter(passes)
  order=more83?[...cur,...[...names.keys()].filter(i=>!cur.includes(i)&&passes(i))]:cur
 }else order=[...names.keys()].filter(passes)
 if(cat===-1&&!q&&more83){const less=document.createElement('button');less.className='more83';less.textContent='− '+tr('접기 · 추천만 보기','Show less');less.onclick=()=>{more83=false;filterSounds()};r.append(less)}
 for(const i of order)addRow(i)
 if(cat===-1&&!q&&!more83){const more=document.createElement('button');more.className='more83';more.textContent='＋ '+tr('더 많은 악기','More instruments')+' ('+(names.length-curated83.length)+')';more.onclick=()=>{more83=true;filterSounds()};r.append(more)}
 if(!r.querySelector('div'))r.textContent=tr('해당 소리가 없어요. 다른 카테고리를 선택해 보세요.','No sounds here. Try another category.')
 r.scrollTop=0
}
function star(i,b){favorites=favorites.includes(i)?favorites.filter(n=>n!==i):[...favorites,i];b.textContent=favorites.includes(i)?'★':'☆';localStorage[slot+'jamLikes']=JSON.stringify(favorites)}
function pick(i,hear=true){if(i!==idx)goal("pick");if(typeof wrapPick15==='function')i=wrapPick15(i);idx=wrap(i,names.length);lo=0;hi=1;rate=1;if(mode===3)mode=0;if(hear){listen(idx);if(idx<builtins){listened=[idx,...listened.filter(n=>n!==idx)].slice(0,24);localStorage[slot+'jamHistory']=JSON.stringify(listened)}}render()}
function render(){
 $('patch').textContent=mode===3?'DRUM KIT':names[idx];$('oct').textContent=(oct>=0?'+':'')+oct;$('pad').textContent=mode?'KEYS':'MPC'
 drawKeyboard()
}
function press(b,id){
 if(!playing||!b?.dataset?.p||held[id]===b)return
 wake();goalKey(+b.dataset.p);lift(id);held[id]=b;b.classList.add('active');let p=+b.dataset.p,d=(hi-lo)/16
 let ev=mode===3?[drumSlots[p],0,0,1]:mode===2?[idx,0,lo+p*d,lo+(p+1)*d]:[idx,p+oct*12,lo,hi]
 let now=ac.currentTime;ev.push(0,kinds[ev[0]]===7?1:.5,mode===3?1:rate)
 let src=sound(ev,ac.currentTime,ac,$('deskKeys')&&$('modal').open&&layers[sel]?trackBus(layers[sel],ac,master):master);activeNotes[id]={ev,now,src};recent.push([ev,now]);recent=recent.filter(a=>now-a[1]<300)
 captureNote(ev,now)
 if(!recording)estimate();played(p,ev)
}
function lift(id){held[id]?.classList.remove('active');delete held[id];let a=activeNotes[id];if(a&&kinds[a.ev[0]]!==7){a.ev[5]=clamp((ac.currentTime-a.now)/B(),.16,512-a.ev[4]);a.src.release?.()}delete activeNotes[id];light84()}
$('keys').onpointerdown=e=>{e.preventDefault();$('keys').setPointerCapture(e.pointerId);press(e.target,e.pointerId)}
$('keys').onpointermove=e=>{if(held[e.pointerId])press(document.elementFromPoint(e.clientX,e.clientY),e.pointerId)}
$('keys').onpointercancel=$('keys').onpointerup=e=>lift(e.pointerId)
$('file').onchange=async e=>{let f=e.target.files[0];if(!f)return;wake();try{if(f.size>15000000)throw 0;let b=await ac.decodeAudioData(await f.arrayBuffer());if(b.duration>120)throw 0;buf[names.length]=b;names.push(f.name.slice(0,40));pick(names.length-1,false);toolsMenu(1)}catch{toast(tr('오디오 2분 · 15MB 이하','Audio up to 2 min / 15MB'))}e.target.value=''}
function toolsMenu(tab=0){
 popup(tr('소리 편집','Sound editor')+' · '+esc(names[idx]),`<div class="row soundTabs4">${[tr('건반','KEYS'),tr('구간 자르기(CHOP)','Chop'),tr('16분할','16 CUTS'),tr('드럼','DRUMS'),tr('속도 (0.5×~1.5×)','Speed'),tr('EQ / FX','EQ / FX')].map((s,j)=>'<button class="'+(tab===j?'on':'')+'" onclick="tool('+j+')">'+s+'</button>').join('')}<button onclick="fileInput()">＋ ${tr('파일 추가','Add file')}</button></div><b>${esc(names[idx])}</b><div id=controls></div>`,'wide')
 let r=$('controls')
 if(tab===1){r.innerHTML='<canvas id=wave width=1000 height=150></canvas><small id=range></small><div class=row><button onclick="testCut()">▶ '+tr('선택 구간 듣기','Preview slice')+'</button><button onclick="lo=0;hi=1;drawWave()">↺ '+tr('원래대로','Reset')+'</button><button onclick="toggleReverse4(idx);drawWave()">⇄ '+tr('뒤집기','Reverse')+'</button></div><div class=row><button class=accent onclick="setMode(0)">'+tr('건반에 적용','Apply to Keys')+'</button><button onclick="setMode(1)">'+tr('패드에 적용','Apply to Pads')+'</button><button onclick="setMode(2)">'+tr('16분할','16 Cuts')+'</button><button onclick="toolsMenu(4)">'+tr('속도 조절','Speed')+'</button></div><small>'+tr('파형을 쓸어 범위를 그리거나 양끝을 끌어 조절해. 건반과 패드는 선택한 부분만 사용해.','Drag to select. Adjust either end. Keys and pads use only this slice.')+'</small>'
 let w=$('wave'),anchor,side
 function pos(e){let b=w.getBoundingClientRect();return clamp((e.clientX-b.left)/b.width,0,1)}
 w.onpointerdown=e=>{w.setPointerCapture(e.pointerId);let v=pos(e);anchor=v;side=Math.min(Math.abs(v-lo),Math.abs(v-hi))<.05?(Math.abs(v-lo)<Math.abs(v-hi)?1:2):0}
 w.onpointermove=e=>{if(!w.hasPointerCapture(e.pointerId))return;let v=pos(e);if(side===1)lo=Math.min(hi-.001,v);else if(side===2)hi=Math.max(lo+.001,v);else if(Math.abs(v-anchor)>.001){lo=Math.min(anchor,v);hi=Math.max(anchor,v)}drawWave()};drawWave()}
 else if(tab===4)r.innerHTML='<h4>'+tr('속도 (0.5× 느리게 ~ 1.5× 빠르게)','Speed (0.5× slow – 1.5× fast)')+'</h4><label class=speedRow4><small>0.5× '+tr('느리게','slow')+'</small><input type=range min=.5 max=1.5 step=.05 value='+clamp(rate,.5,1.5)+' aria-label="'+tr('재생 속도','Playback speed')+'" oninput="rate=+this.value;this.nextSibling.textContent=rate.toFixed(2)+\'×\'"><b>'+rate.toFixed(2)+'×</b><small>1.5× '+tr('빠르게','fast')+'</small></label><div class=row><button class=accent onclick="testCut()">▶ '+tr('속도 들어보기','Preview speed')+'</button><button onclick="rate=1;toolsMenu(4)">↺ '+tr('원래대로','Reset')+'</button><button onclick="toggleReverse4(idx);tool(1)">⇄ '+tr('뒤집기','Reverse')+'</button></div><small>'+tr('빈티지 샘플러 방식으로 음정도 함께 변해요.','Varispeed also changes pitch.')+'</small>'
 else if(tab===5)r.innerHTML=['low','high','verb','echo','vol'].map((k,j)=>'<label>'+['Low','High','Reverb','Delay','Volume'][j]+'<input type=range min="'+(j<2?-12:0)+'" max="'+(j<2?12:1)+'" step="'+(j<2?1:.01)+'" value="'+fx[k]+'" oninput="fx[\''+k+'\']=+this.value;this.nextSibling.textContent=this.value;rack?.sync()"><b>'+fx[k]+'</b></label>').join('')
 else r.textContent=tr('원하는 모드를 눌러 전환하거나 CHOP에서 구간을 지정해.','Choose a mode or select a region in CHOP.')
}
function fileInput(){$('file').click()}
function setMode(n){mode=n;render();closeBox()}
function tool(i){if([0,2,3].includes(i))setMode([0,2,1,3][i]);else toolsMenu(i)}
function testCut(){wake();preview?.stop();preview=sound([idx,0,lo,hi,0,1,rate])}
function drawWave(){let c=$('wave'),g=c.getContext('2d'),b=create(idx),a=b.getChannelData(0);g.clearRect(0,0,1000,150);for(let j=0;j<500;j++){let mx=.015;for(let n=Math.floor(j*a.length/500);n<(j+1)*a.length/500;n+=Math.ceil(a.length/65000))mx=Math.max(mx,Math.abs(a[n]));g.fillStyle=j/500>=lo&&j/500<hi?'#bde8bf':'#45485a';g.fillRect(j*2,75-73*mx,2,146*mx)}
 for(let v of [lo,hi]){g.fillStyle='#ff9558';g.fillRect(v*994,0,6,150)}$('range').textContent=(lo*b.duration).toFixed(3)+' — '+(hi*b.duration).toFixed(3)+' s'}

// Steering · reverse sample toggle for 소리 편집 (reversible per instrument)
const REV4=new Map();
function toggleReverse4(i=idx){
 const k=+i;
 if(REV4.has(k)){buf[k]=REV4.get(k);REV4.delete(k);toast(tr('⇄ 뒤집기 OFF · 원래 소리로','Reverse OFF'));return}
 try{
  const b=create(k),sr=b.sampleRate,len=b.length,ch=b.numberOfChannels,nb=ac.createBuffer(ch,len,sr);
  for(let c=0;c<ch;c++){const src=b.getChannelData(c),dst=nb.getChannelData(c);for(let j=0;j<len;j++)dst[j]=src[len-1-j]}
  REV4.set(k,b);buf[k]=nb;toast(tr('⇄ 뒤집기 ON · 거꾸로 재생','Reverse ON'));
 }catch(e){toast(tr('뒤집기를 적용할 수 없어','Reverse unavailable'))}
}
