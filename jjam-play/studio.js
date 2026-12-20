let songKey=0,minorKey=true
function progression(){return (minorKey?[[0,1],[-4,0],[-9,0],[-2,0]]:[[0,0],[-5,0],[-3,1],[-7,0]]).map(([n,m])=>[n+songKey-(songKey>6?12:0),m])}
function chordNotes([r,m]){
 const fifth=r+7,scale=minorKey?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11]
 return [r,r+(m?3:4),fifth,r+(scale.includes(wrap(r+11-songKey,12))?11:10)]
}
function playChord(j){wake();for(let p of chordNotes(progression()[j]))sound([0,p,0,1],ac.currentTime+.01,ac,master,.47,2*B())}
function appendLane(l){finish();snapshot();sel=layers.push(l)-1;ni=0;armed=-1;persistSong();tracks()}
function smartBeat(melody){
 let l=blank(melody?2:0);barStart=Math.min(32,barStart);barEnd=barStart+8
 for(let j=0;j<8;j++){let p=chordNotes(progression()[j%4]);for(let k=0;k<4;k++)l.a.push([l.i,melody?p[[2,1,3,0][k]]+12:p[k],0,1,(barStart+j)*4+(melody?[0,.75,2,3.5][k]:0),melody?.5:3.9,1,.46])}
 if(!melody)goal('chords');appendLane(l)
}
const grooves={'Hip Hop':'048b','Boom Bap':'069b',Trap:'037ae','R&B':'079',House:'048c',Techno:'048ce','UK Garage':'037a',Reggae:'8','Lo-Fi':'05a'}
function grooveTrack(n){
 let l=blank(13);l.dr=n
 for(let j=0;j<N()*4;j++){
 let p=(j%16).toString(16)
 for(let [id,mask] of [[13,grooves[n]],[14,n==='Trap'?'8':n==='Reggae'?'8e':'4c'],[15,n==='Trap'?'024678abcdef':['House','Techno'].includes(n)?'26ae':'02468ace']])if(mask.includes(p))l.a.push([id,0,0,1,barStart*4+j/4,.24,1,id===15?.36:.81])
 }
 jamming=false;appendLane(l)
}
function balanceMix(){snapshot();for(let l of layers)l.vol=(l.vocal?1:l.dr?.85:.71)/Math.sqrt(Math.max(1,layers.length/4));persistSong();tracks()}
function practiceVoice(){
 wake();const sr=24000,b=ac.createBuffer(1,2*sr,sr),x=b.getChannelData(0)
 for(let j=0;j<4;j++){let p=0;for(let n=0;n<sr/2;n++){
 p+=Math.PI*2*([213,251,281,325][j]+3*Math.sin(n/sr*31))/sr
 let a=0;for(let h=1;h<10;h++)a+=Math.sin(p*h)*(h===3||h===5?.09:.21/h)
 x[j*sr/2+n]=a*Math.min(1,n/720,(sr/2-n)/1400)
 }}
 const id=names.push('Practice · Ah')-1;buf[id]=b;let l=blank(id);l.vocal=true;l.a.push([id,0,0,1,barStart*4,Math.min(N(),2/B()),1]);goal('vocal');appendLane(l)
}
// Normalized autocorrelation on a downsampled window. Prefer the first strong peak.
function detectPitch(x,sr,start){
 const skip=Math.max(1,Math.floor(sr/9000)),max=Math.floor(sr/skip/72),size=max*2
 if(start+(size+max)*skip>=x.length)return null
 let e=0;for(let i=0;i<size;i++)e+=x[start+i*skip]**2
 if(e/size<.000035)return null
 let prev=0,last=0
 for(let k=Math.floor(sr/skip/850);k<=max;k++){
 let d=0,b=0
 for(let j=start;j<start+size*skip;j+=skip){let y=x[j+k*skip];d+=x[j]*y;b+=y*y}
 let r=d/Math.sqrt(e*b+1e-15)
 if(last>.8&&last>prev&&last>=r){
 const lag=k-1+.5*(prev-r)/(prev-2*last+r)
 return 69+12*Math.log2(sr/(skip*lag*440))
 }
 prev=last;last=r
 }
 return null
}
function pitchBlocks(b){
 let sr=b.sampleRate,x=b.getChannelData(0),hop=Math.round(sr*.025),out=[]
 for(let j=0;j<x.length;j+=hop){
 let p=detectPitch(x,sr,j);if(p==null)continue
 let a=out.at(-1)
 if(!a||a.end!==j||Math.abs(p-a.mean)>1.18){a={start:j,end:j,mean:p,curve:[],shift:0};out.push(a)}
 a.curve.push(p);a.mean+=(p-a.mean)/a.curve.length;a.end=j+hop
 }
 return out.filter(a=>a.curve.length>=3)
}
function nearestTone(p,key,scale){
 let best=1000
 for(let i=Math.round(p)-6;i<=Math.round(p)+6;i++)if((scale==='Chromatic'||(scale==='Minor'?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11]).includes(wrap(i-key,12)))&&Math.abs(p-i)<Math.abs(p-best))best=i
 return best
}
// Pitch-synchronous overlap-add. Unvoiced spans stay dry.
function tuneBuffer(b,blocks,c){
 let sr=b.sampleRate,out=ac.createBuffer(b.numberOfChannels,b.length,sr)
 for(let ch=0;ch<b.numberOfChannels;ch++){
 let x=b.getChannelData(ch),y=out.getChannelData(ch);y.set(x)
 for(let a of blocks){
 let diff=(nearestTone(a.mean,c.key,c.scale)-a.mean)*c.amount+a.shift
 if(!diff&&!c.flat)continue
 let start=a.start,end=a.end,w=new Float32Array(end-start),v=new Float32Array(w.length)
 let mark=start
 for(let center=start;center<end+sr/60;){
 const pitch=a.curve[clamp(Math.floor((center-start)/(.025*sr)),0,a.curve.length-1)]
 const period=sr/(440*2**((pitch-69)/12)),change=diff+(a.mean-pitch)*c.flat
 while(mark+period*.5<center)mark+=period
 for(let n=-Math.floor(period);n<=period;n++){
 let i=Math.round(center)+n-start,j=Math.round(mark)+n
 if(i<0||i>=w.length||j<0||j>=x.length)continue
 let win=.5+.5*Math.cos(Math.PI*n/period)
 w[i]+=win;v[i]+=win*x[j]
 }
 center+=period*2**(-change/12)
 }
 for(let i=0;i<w.length;i++)if(w[i]>.0001){
 let mix=Math.min(1,i/(sr*c.attack+.001),(w.length-1-i)/(.008*sr))
 y[start+i]+=mix*(v[i]/w[i]-x[start+i])
 }
 }
 if(c.reverse)y.reverse()
 for(let n=0;n<y.length;n++)y[n]*=Math.min(1,n/(sr*c.fade+.001),(y.length-n)/(sr*c.fade+.001))
 }
 return out
}
function vocalEditor(){
 finish();const l=layers[sel],source=l.original??l.i,b=buf[source];if(!b)return
 const blocks=copy(l.pitchData||pitchBlocks(b)),c=copy(l.correction||{key:songKey,scale:minorKey?'Minor':'Major',amount:0,flat:0,attack:.03,fade:0,reverse:false})
 let chosen=0,drag=null,src,history=[],redo=[]
 popup(tr('파형 음정편집','Waveform & pitch'),`<canvas id=pitchMap width=800 height=340 style="width:100%;touch-action:none;border-radius:12px"></canvas>
 <div class=row><button id=raw>▶ A</button><button id=wetVoice>▶ B</button><button id=stopVoice>■</button><button id=tuneApply class=accent>${tr('적용','Apply')}</button><button id=originalVoice>↶ Original</button></div>
 <div class=row id=tuneOptions><select id=toneKey>${notes.map((n,i)=>'<option value="'+i+'">'+n+'</option>').join('')}</select><select id=toneScale><option>Major</option><option>Minor</option><option>Chromatic</option></select></div>
 <div class=row id=blockTools></div><small id=toneInfo></small><div id=tuneSliders></div>
 <div class=row><button id=reverseVoice>Reverse</button><button id=sampleVoice>MPC</button><button id=splitVoice>Split</button><button id=copyVoice>Harmony +3</button></div>`)
 const cv=$('pitchMap'),g=cv.getContext('2d'),low=Math.min(48,...blocks.map(a=>a.mean-6)),high=Math.max(72,...blocks.map(a=>a.mean+6)),Y=p=>250-(p-low)*240/(high-low),X=n=>n*800/b.length
 function draw(){
 g.fillStyle='#0c1722';g.fillRect(0,0,800,340);g.font='14px Arial'
 for(let p=Math.ceil(low);p<high;p++){g.fillStyle=p%12?'#203143':'#416469';g.fillRect(0,Y(p),800,1);if(!(p%12))g.fillText('C'+(p/12-1),4,Y(p)-2)}
 let data=b.getChannelData(0);g.fillStyle='#daa269'
 for(let j=0;j<800;j++){let peak=0;for(let k=0;k<16;k++)peak=Math.max(peak,Math.abs(data[Math.floor((j+k/16)*data.length/800)]||0));g.fillRect(j,296-40*peak,1,peak*80)}
 blocks.forEach((a,j)=>{
 let p=a.mean+a.shift+(nearestTone(a.mean,c.key,c.scale)-a.mean)*c.amount
 g.fillStyle=j===chosen?'#ffc677':'#63c6bc';g.fillRect(X(a.start),Y(p)-5,Math.max(3,X(a.end-a.start)),10)
 g.strokeStyle='#fff';g.beginPath();a.curve.forEach((n,k)=>g.lineTo(X(a.start+(a.end-a.start)*k/a.curve.length),Y(n)));g.stroke()
 })
 $('toneInfo').textContent=blocks.length?(chosen+1)+' / '+blocks.length+'   '+(blocks[chosen].shift*100).toFixed(0)+' ct':tr('뚜렷한 음정 없음 · 파형 편집 가능','No stable pitch')
 }
 const save=()=>{history.push(blocks.map(a=>a.shift));redo=[]}
 cv.onpointerdown=e=>{let r=cv.getBoundingClientRect(),t=(e.clientX-r.left)/r.width*b.length,j=blocks.findIndex(a=>a.start<=t&&t<a.end);if(j<0)return;chosen=j;save();drag=[e.clientY,blocks[j].shift];cv.setPointerCapture(e.pointerId);draw()}
 cv.onpointermove=e=>{if(drag&&cv.hasPointerCapture(e.pointerId)){blocks[chosen].shift=clamp(drag[1]+Math.round((drag[0]-e.clientY)*(high-low)*340/(240*cv.clientHeight)),-12,12);draw()}}
 cv.onpointerup=cv.onpointercancel=()=>drag=null
 function btn(id,name,fn){let z=document.createElement('button');z.textContent=name;z.onclick=()=>{fn();draw()};$(id).append(z)}
 for(let n of [-1,-.1,.1,1])btn('blockTools',(n>0?'+':'')+n,()=>{if(blocks.length){save();blocks[chosen].shift=clamp(blocks[chosen].shift+n,-12,12)}})
 for(let k of [0,1])btn('blockTools',k?'↷':'↶',()=>{let x=k?redo:history;if(x.length){(k?history:redo).push(blocks.map(a=>a.shift));let old=x.pop();blocks.forEach((a,i)=>a.shift=old[i])}})
 $('toneKey').value=c.key;$('toneScale').value=c.scale;$('toneKey').onchange=e=>{c.key=+e.target.value;draw()};$('toneScale').onchange=e=>{c.scale=e.target.value;draw()}
 function controls(){
 $('tuneSliders').replaceChildren()
 for(let [k,title,max] of [['amount','Tune',1],['flat','Flatten',1],['attack','Attack',.18],['fade','Fade',.5]]){
 let a=document.createElement('input'),label=document.createElement('label');label.textContent=title;a.type='range';a.max=max;a.step=.01;a.value=c[k];a.oninput=()=>{c[k]=+a.value;draw()};label.append(a);$('tuneSliders').append(label)
 }}
 const auto=document.createElement('button')
 auto.id='correctPitch';auto.textContent=tr('자동 보정','Auto-correct')
 auto.onclick=()=>{c.amount=.78;c.flat=.08;c.attack=.055;controls();draw()}
 $('tuneOptions').prepend(auto)
 $('blockTools').children[3].id='raisePitch'
 const renderVoice=()=>tuneBuffer(b,blocks,c)
 function play(x){src?.stop();src=ac.createBufferSource();src.buffer=x;src.connect(master);src.start();voices.add(src);let node=src;node.onended=()=>voices.delete(node)}
 $('raw').onclick=()=>play(b);$('wetVoice').onclick=()=>play(renderVoice());$('stopVoice').onclick=()=>src?.stop()
 $('reverseVoice').onclick=e=>{c.reverse=!c.reverse;e.target.classList.toggle('on',c.reverse)}
 $('sampleVoice').onclick=()=>{src?.stop();pick(l.i,false);mode=2;closeBox();render()}
 $('splitVoice').onclick=()=>{let e=l.a[ni]||l.a[0];if(!e)return;snapshot();let n=e.slice(),mid=(e[2]+e[3])/2;n[2]=mid;e[3]=mid;e[5]/=2;n[5]=e[5];n[4]+=e[5];l.a.push(n);tracks()}
 $('copyVoice').onclick=()=>{let h=copy(l);h.a.forEach(e=>e[1]+=3);h.vol=.48;appendLane(h)}
 function apply(reset){
 src?.stop();let id=source
 if(!reset){id=names.push('Tune · '+names[source])-1;buf[id]=renderVoice()}
 snapshot();l.original=source;l.i=id;l.a.forEach(e=>e[0]=id)
 if(reset){delete l.pitchData;delete l.correction}else{l.pitchData=blocks;l.correction=c;if(blocks.length&&c.amount)goal('tune');if(blocks.some(a=>a.shift))goal('manual')}
 tracks()
 }
 $('originalVoice').onclick=()=>apply(true);$('tuneApply').onclick=()=>apply(false)
 controls();draw()
}
function duplicateNotes(){
 const a=targets();if(!a.length)return
 const d=Math.max(...a.map(e=>e[4]+e[5]))-Math.min(...a.map(e=>e[4]))
 if(a.some(e=>e[4]+d>=512))return
 snapshot()
 for(let e of a){let v=e.slice();v[4]+=d;layers[sel].a.push(v);barEnd=Math.min(128,Math.max(barEnd,Math.ceil((v[4]+v[5])/4)))}
 tracks()
}
