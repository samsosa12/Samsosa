const $=s=>document.getElementById(s),say=s=>$('msg').textContent=s,names=['Pillow Rhodes','Milk Piano','Rain Bell','Cassette Keys','Cloud Pad','Velvet Bass','Bamboo Pluck','Underwater','Soft Organ','Glass Drops','Sunday Chords','Tokyo Loop','Dusty Break','Kick','Snare','Hat','Clap','808','Rim','Shaker','Wood','Open Hat','Low Tom','Click','High Tom','Vinyl Scratch','Snap','Cowbell','Crash'];
let ac,master,idx=0,lo=0,hi=1,mode=0,oct=-1,buf=[],custom={},tempo=90,running=false,jamming=false,recording=false,origin=0,step=0,layers=[],take=[],recent=[],taps=[],pads=[],timer,markers=[],voices=new Set()
const notes='C C# D D# E F F# G G# A A# B'.split(' '),sol='도 도♯ 레 레♯ 미 파 파♯ 솔 솔♯ 라 라♯ 시'.split(' '),seq=[0,4,7,11,7,4,0],freq=261.625565,SR=24000,pi=Math.PI*2
function create(i,shift=0){
 if(!shift&&buf[i])return buf[i];if(typeof fishBase15!=='undefined'&&i>=fishBase15&&i<fishBase15+fishCount15)return fishTone15(i,shift);if(i>=133)return extraTone(i,shift);if((i>=13&&i<=28)||i>=113&&i<=124)return percussion(i);if(i>=125)return special(i,shift);if(i>=29)return synth(i,shift)
 let len=i>=10&&i<=12?5.333:i>=13?1.35:3.2,a=new Float32Array(Math.round(len*SR)),seed=i+2,prev=0
 for(let n=0;n<a.length;n++){
 let t=n/SR,u=t,k=i,p=0
 if(i===10||i===11){let j=Math.floor(t*.75);p=[0,-3,-5,-7][j];u=t%1.3333333333333333;k=i===10?0:2}
 if(i===12){let j=Math.floor(t*3);u=t%(1/3);k=[13,15,14,15,13,13,14,15][j%8]}
 let x=pi*freq*u*2**((p+shift)/12),s=Math.sin,e=Math.exp,w=s(x),z=s(2*x),v=0,noise=((seed=seed*16807%2147483647)/1073741824-1),hp=noise-prev;prev=noise
 switch(k){
 case 0:v=s(x+1.3*s(2*x)*e(-7*u))*.7+.14*s(3*x);break
 case 1:v=.5*w+.26*s(x*2.003)+.15*s(x*3.01)+.09*s(4*x);break
 case 2:v=.55*w+.24*s(2.71*x)*e(-2*u)+.14*s(4.2*x);break
 case 3:v=.6*s(x+.45*s(25*u))+.21*s(x*2.01)+noise*.018;break
 case 4:v=(w+s(x*.995)+s(x*1.006))*.32*(1-e(-5*u));break
 case 5:v=.65*s(x/4)+.22*s(x/2);break
 case 6:v=s(x+2*s(x)*e(-12*u))*e(-5*u);break
 case 7:v=.8*s(x+.7*s(6*u))*(.68+.3*s(10*u));break
 case 8:v=.49*w+.25*z+.17*s(x*3)+.08*s(x*4);break
 case 9:v=.59*w+.29*s(x*5.01)*e(-5*u)+.1*s(8*x);break
 case 13:case 17:case 21:case 23:case 24:case 25:v=s(pi*([52,0,0,0,49,0,0,0,105,0,160,740,227][k-13]*u+2.4*(1-e(-55*u))))*e(-(k===17?3:k===23?140:10)*u);break
 case 14:v=(noise*.6+s(1150*u)*.5)*e(-18*u);break
 case 16:v=noise*(u<.038?.75: .48*e(-18*(u-.038)))*(1+.25*s(470*u));break
 case 18:case 20:case 27:v=(s(3230*u)+s(k===27?5300:k===18?9400:2215)*.6)*.5*e(-(k===27?13:46)*u);break
 default:v=hp*.32*e(-({15:57,19:27,22:8,26:4,28:3}[k]||16)*u)*(k===26?.2:1)
 }
 if(i===10)v=.48*v+.21*s(x*1.1892)+.21*s(x*1.4983)
 if(k<13)v*=e(-u*(k===4?.44:k===5?2.1:1.25))*Math.min(1,u*200)
 a[n]=v*Math.min(1,t/.004,(len-t)*32)
 }
 let b=new AudioBuffer({numberOfChannels:1,length:a.length,sampleRate:SR});b.copyToChannel(a,0);if(!shift)buf[i]=b;return b
}
let fx={low:0,high:0,verb:0,echo:0,vol:.72},rack,rate=1,metro=false,barStart=0,barEnd=8,sel=0,writing=-1,baseTime=0,clock=0
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),B=()=>60/tempo,N=()=>4*(barEnd-barStart)
function mixer(ctx){
 let bus=ctx.createGain(),low=ctx.createBiquadFilter(),air=ctx.createBiquadFilter(),hi=ctx.createBiquadFilter(),rev=ctx.createConvolver(),echo=ctx.createDelay(2),v=ctx.createGain(),d=ctx.createGain(),lim=ctx.createDynamicsCompressor(),clip=ctx.createWaveShaper(),meter=ctx.createAnalyser()
 low.type='lowshelf';low.frequency.value=160;hi.type='highshelf';hi.frequency.value=3300
 // Clean tone: pull down the harsh 5-7.5 kHz peak on phone speakers and limit safely
 air.type='peaking';air.frequency.value=6300;air.Q.value=1.05;air.gain.value=-4
 lim.threshold.value=-6;lim.knee.value=12;lim.ratio.value=6;lim.attack.value=.003;lim.release.value=.12
 clip.curve=Float32Array.from({length:2049},(_,i)=>{const x=i/1024-1;return Math.abs(x)<.8?x:Math.sign(x)*(.8+.2*Math.tanh((Math.abs(x)-.8)/.2))})
 meter.fftSize=2048;meter.smoothingTimeConstant=.2
 let imp=ctx.createBuffer(2,Math.floor(ctx.sampleRate*1.35),ctx.sampleRate)
 for(let j=0;j<2;j++){let a=imp.getChannelData(j);for(let n=0;n<a.length;n++)a[n]=(Math.random()*2-1)*(1-n/a.length)**4}
 rev.buffer=imp
 // ---- Master FX presets: sidechain pump, lo-fi/tape, stereo chorus, strong limiter ----
 let mfxIn=ctx.createGain(),mfxOut=ctx.createGain()
 let pumpLfo=ctx.createOscillator(),pumpDepth=ctx.createGain(),pumpGain=ctx.createGain()
 pumpLfo.type='sine';pumpLfo.frequency.value=tempo/60;pumpDepth.gain.value=0;pumpGain.gain.value=1
 pumpLfo.connect(pumpDepth).connect(pumpGain.gain);pumpLfo.start()
 let lofiDry=ctx.createGain(),lofiHP=ctx.createBiquadFilter(),lofiLP=ctx.createBiquadFilter(),lofiShaper=ctx.createWaveShaper(),lofiWet=ctx.createGain(),lofiOut=ctx.createGain()
 lofiHP.type='highpass';lofiHP.frequency.value=95;lofiLP.type='lowpass';lofiLP.frequency.value=3100;lofiLP.Q.value=.6
 lofiShaper.curve=Float32Array.from({length:1025},(_,i)=>{const x=i/512-1;return Math.tanh(x*1.7)/Math.tanh(1.7)})
 lofiDry.gain.value=1;lofiWet.gain.value=0
 let chDry=ctx.createGain(),chWet=ctx.createGain(),chDelay=ctx.createDelay(.1),chLfo=ctx.createOscillator(),chDepth=ctx.createGain(),chOut=ctx.createGain()
 chDelay.delayTime.value=.018;chLfo.frequency.value=.55;chDepth.gain.value=.0035;chLfo.connect(chDepth).connect(chDelay.delayTime);chLfo.start()
 chDry.gain.value=1;chWet.gain.value=0
 const processing=program(ctx,bus,low)
 low.connect(air).connect(hi).connect(mfxIn)
 mfxIn.connect(pumpGain);pumpGain.connect(lofiDry).connect(lofiOut);pumpGain.connect(lofiHP).connect(lofiLP).connect(lofiShaper).connect(lofiWet).connect(lofiOut);lofiOut.connect(chDry).connect(chOut);lofiOut.connect(chDelay).connect(chWet).connect(chOut)
 chOut.connect(mfxOut).connect(lim).connect(clip).connect(monitor74(ctx));clip.connect(meter)
 chOut.connect(rev).connect(v).connect(lim);chOut.connect(echo).connect(d).connect(lim)
 let sync=()=>{
  processing.update(fx.plugins,fx);low.gain.value=fx.low;hi.gain.value=fx.high;v.gain.value=fx.verb;d.gain.value=fx.echo;echo.delayTime.value=B()*.75;bus.gain.value=fx.vol
  const m=fx.master||{},now=ctx.currentTime
  pumpLfo.frequency.value=tempo/60
  const pd=m.pump?.45:0;pumpGain.gain.value=1-pd/2;pumpDepth.gain.value=-pd/2
  lofiDry.gain.value=m.lofi?0:1;lofiWet.gain.value=m.lofi?1:0
  chDry.gain.value=m.chorus?.72:1;chWet.gain.value=m.chorus?.6:0
  lim.threshold.value=m.limiter?-12:-6;lim.knee.value=m.limiter?0:12;lim.ratio.value=m.limiter?20:6;lim.attack.value=m.limiter?.001:.003;lim.release.value=m.limiter?.07:.12
 }
 sync();return {bus,sync,program:processing,meter}
}
function wake(){if(!ac){ac=new AudioContext({latencyHint:'interactive'});rack=mixer(ac);master=rack.bus}if(ac.state==='suspended')ac.resume()}
let levels=[],roots=new Map()
function level(i,b){if(levels[i])return levels[i];let a=b.getChannelData(0),sum=0,pk=.001,n=Math.min(12000,a.length)
 for(let j=0;j<n;j++){sum+=a[j]*a[j];pk=Math.max(pk,Math.abs(a[j]))}
 let dr=kinds[i]===7
 return levels[i]=Math.min(2,.75/pk,(dr?.102:.165)/Math.max(.02,Math.sqrt(sum/n)))*([15,19,22,28,119,120,121,124].includes(i)||i>=newDrums83+18&&i<newDrums83+36?.54:1)}
function sound(ev,t=ac.currentTime,ctx=ac,bus=master,vol=1,duration=0,external=false){
 let [i,p=0,l=0,h=1]=ev,b=create(i)
 let sp=ev[6]||1,src=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter(),tone=ctx.createBiquadFilter()
 let amp=vol*level(i,b)*Math.min(1,2**(-(p-7)/28))*(ev[12]??1)
 if(p)b=pitchOnly(b,p)
 let len=(h-l)*b.duration/sp,d=duration||Math.min(12,len)
 if(duration&&duration>len&&(kinds[i]!==7||ev[13])){src.loop=true;src.loopStart=l*b.duration;src.loopEnd=h*b.duration}else d=Math.min(len,d)
 src.buffer=b;src.playbackRate.value=sp
 // Clean playback path: gentle low-pass, a -4.5 dB dip near 6.3 kHz, and a >= 5 ms attack
 filter.type='lowpass';filter.frequency.value=kinds[i]===7?9000:Math.max(3600,Math.min(9000,8200-150*Math.abs(p)));filter.Q.value=.35
 tone.type='peaking';tone.frequency.value=6300;tone.Q.value=1.05;tone.gain.value=-4.5
 src.connect(filter).connect(tone).connect(gain).connect(bus)
 const atk=Math.min(.005,d*.25),fin=Math.max(0,Math.min(d*.45,(ev[10]||0)*B())),fout=Math.max(0,Math.min(d*.48,(ev[11]||0)*B()))
 const rise=Math.max(atk,fin),fall=Math.max(Math.min(.055,d*.18),fout)
 gain.gain.setValueAtTime(0,t)
 if(rise+fall<d){gain.gain.linearRampToValueAtTime(amp,t+rise);gain.gain.setValueAtTime(amp,t+d-fall);gain.gain.linearRampToValueAtTime(0,t+d)}
 else{gain.gain.linearRampToValueAtTime(amp,t+Math.min(rise,d*.5));gain.gain.linearRampToValueAtTime(0,t+d)}
 src.start(t,b.duration*l);src.stop(t+d+.001)
 if(ctx===ac&&!external){voices.add(src);src.onended=()=>voices.delete(src)}
 src.release=()=>{let now=ctx.currentTime;gain.gain.cancelScheduledValues(now);gain.gain.setTargetAtTime(0,now+.045,.047);src.stop(now+.29)};return src
}
function silence(){for(let v of voices)v.stop();voices.clear()}
const genres=['Trap','Boom bap','Jazz','House','R&B','Bossa','Garage','Lo-fi']
const patterns=[
 [[0,7,10,16,19,26],[8,24],[0,2,4,6,8,10,12,13,14,15],113,122,120,.02],
 [[0,6,10,16,19,24,26],[4,12,20,28],[0,2,4,6,8,10,12,14],114,14,15,.19],
 [[0,10,16,23,26],[4,12,20,28],[0,4,6,8,12,14],13,118,121,.57],
 [[0,4,8,12,16,20,24,28],[4,12,20,28],[2,6,10,14],115,16,21,0],
 [[0,3,9,14,16,22,25],[4,12,20,28],[0,2,6,7,10,14],114,116,119,.22],
 [[0,7,10,16,22,27],[4,12,20,28],[0,2,6,8,10,14],13,18,19,.08],
 [[0,6,11,16,19,26],[4,12,20,28],[2,5,6,10,13,14],115,117,119,.24],
 [[0,10,18,22,26],[4,12,20,28],[0,2,4,6,8,10,12],114,18,124,.29]]
let rhythm=1
function beatEvents(g,s){let a=patterns[g],j=s%32,out=[]
 for(let k=0;k<3;k++)if(a[k].includes(k===2?j%16:j))out.push([a[k+3],0,0,1,s/4+(j%4===2?a[6]/4:0),.9,1])
 if(g===0&&j===30)out.push([120,0,0,1,s/4+.125,.3,1])
 return out}
function blank(i=idx){return {i,a:[],mute:false,solo:false,vol:1}}
function enabled(l){return !l.mute&&(!layers.some(a=>a.solo)||l.solo)}
function clickBeat(t,strong,countIn=false){let o=ac.createOscillator(),g=ac.createGain();o.frequency.value=strong?1320:880;g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.00001,t+.054);o.connect(g).connect(master);o.start(t);o.stop(t+.06);voices.add(o);if(!countIn)metroClicks.add(o);o.onended=()=>{voices.delete(o);metroClicks.delete(o)}}
function stepAudio(ctx,bus,s,t){
 let playEvent=(e,...args)=>{if(ctx===ac&&playing)emitNote(e,args[0]);sound(e,...args)}
 let beat=barStart*4+s/4
 if(jamming)for(let e of beatEvents(rhythm,s))playEvent(e,t+(e[4]-s/4)*B(),ctx,bus)
 for(let l of layers)if(enabled(l)&&!(ctx===ac&&(recording&&l===layers[writing]||recorder&&l===recordLane)))for(let e of l.a)if(!e[8]&&e[4]>=beat&&e[4]<beat+.25)playEvent(e,t+(e[4]-beat)*B(),ctx,trackBus(l,ctx,bus),l.vol*(e[7]??1),Math.min(e[5],barEnd*4-e[4])*B())
}
function pump(){if(!running)return;let now=ac.currentTime,d=B()/4
 while(origin+step*d<now+.13){let t=origin+step*d,s=step%(N()*4)
 if(t>=now-.03){
 if(step%4===0&&(step<0||metro))clickBeat(t,step%16===0,step<0)
 if(step>=0&&(loopOn||step<N()*4))stepAudio(ac,master,s,t)}
 step++}
 let b=(now-origin)/B()
 if(recording&&takeMode)advanceTake(b)
 if(!loopOn&&b>=N()){if(recorder?.state==="recording")recorder.stop();finish();return}
 if(recording&&!takeMode&&b>=N()){closeBlock(layers[writing],barEnd*4);recording=false;writing=-1;if($('roll'))roll();persistSong();say(tr('녹음 완료','Take recorded'));sync()}
 $('counter').textContent=b<0?'● '+Math.ceil(-b):(barStart+1+Math.floor(b%N()/4))+'.'+(Math.floor(b)%4+1)
 if($('deskCount'))$('deskCount').textContent=$('counter').textContent
 if($('cursor'))$('deskBody').style.setProperty('--play84',((Math.max(0,b)%N()+4*barStart)*view84)+'px');if($('cursor'))$('deskBody')?.style.setProperty('--progress74',100*(Math.max(0,b)%N())/N()+'%');if($('cursor'))$('cursor').style.left=(Math.max(0,b)%N()+4*barStart)*beatWidth+'px'
}
function start(rec=false,offset=0){if(!rec&&layers.some(l=>l.a.length))goal("audition");wake();finish();if(rec){snapshot();if(armed<0||!layers[armed]){layers.push(blank());sel=layers.length-1}else sel=armed;writing=sel;armed=-1;passIndex=0;beginBlock();if(takeMode)stashPass(layers[writing])}
 running=true;recording=rec;step=rec?-16:Math.round(offset*4);origin=ac.currentTime-offset*B()+(linked?barWait():.085)+(rec?4*B():0);timer=setInterval(pump,20);pump();sync()}
function finish(){if(running&&!linked&&metro){idleAt=ac.currentTime+B();idleIndex=0;idleTempo=tempo}clearInterval(timer);silence();if(recording){
 closeBlock(layers[writing],barStart*4+Math.max(0,(ac.currentTime-origin)/B()-passIndex*N()))
 persistSong();recording=false;if($('roll')&&layers[sel])roll()
 }recording=running=false;writing=-1;$('counter').textContent='—';sync()}
function toggle(){running?finish():start()}
function drums(){wake();jamming=!jamming;if(jamming&&!running)start();else if(!jamming&&!recording&&!layers.some(l=>l.a.length))finish();sync()}
function sync(){document.querySelectorAll('[data-met]').forEach(el=>el.classList.toggle('on',metro));if($('deskRec'))$('deskRec').textContent=recording||recorder?'■ STOP':'● REC';$('metro').textContent=tr('♩ 메트로','♩ MET')+(metro?' ✓':'');for(let [k,b] of [['jam',jamming],['rec',recording],['metro',metro],['play',running]])$(k)?.classList.toggle('on',b)
 $('play').textContent=running?'■':'▶';$('bpm').value=tempo;$('genre').value=rhythm;document.querySelectorAll('#aud,#audPane').forEach(a=>a.textContent=running?'■':'▶')}
function setTempo(v){let go=running;finish();tempo=clamp(Math.round(+v||tempo),50,210);localStorage[slot+'jamTempo']=tempo;rack?.sync();if(go)start();sync()}
function estimate(manual=false){wake();let t=ac.currentTime;if(t-taps.at(-1)>1.3)taps=[];if(t-taps.at(-1)<.17)return;taps.push(t);taps=taps.slice(-6);if(taps.length<4)return;let d=(t-taps[0])/(taps.length-1),n=Math.round(60/d)
 if(n<=210&&n>=50&&taps.slice(1).every((x,i)=>Math.abs(x-taps[i]-d)<d*.22)){if(manual)setTempo(n);else $('hintBpm').innerHTML='<button onclick="setTempo('+n+');this.remove()">≈ '+n+' BPM ✓</button>'}}
const pitchCache=new Map()
function pitchOnly(buffer,p){
 if(!p)return buffer
 const i=buf.indexOf(buffer),k=i+'/'+p
 if(i>=0&&i<builtins&&kinds[i]!==7){if(!roots.has(k)){roots.set(k,create(i,p));if(roots.size>48)roots.delete(roots.keys().next().value)}return roots.get(k)}
 if(pitchCache.has(k))return pitchCache.get(k)
 const ratio=2**(p/12),len=buffer.length,size=Math.min(len,Math.round(buffer.sampleRate*.064)),hop=Math.max(1,Math.floor(size/4))
 const result=new AudioBuffer({length:len,numberOfChannels:buffer.numberOfChannels,sampleRate:buffer.sampleRate})
 for(let ch=0;ch<buffer.numberOfChannels;ch++){
 const a=buffer.getChannelData(ch),out=result.getChannelData(ch)
 const window=Float32Array.from({length:size},(_,i)=>.25-.25*Math.cos(2*Math.PI*i/size))
 for(let at=-hop*3;at<len;at+=hop){
 let start=Math.max(0,Math.min(len-1-size*ratio,at+(1-ratio)*size*.5))
 for(let j=Math.max(0,-at);j<size&&at+j<len;j++){
 let f=(start+j*ratio)%len,n=Math.floor(f)
 out[at+j]+=(a[n]+((a[n+1]??a[n])-a[n])*(f-n))*window[j]
 }
 }}
 if(len<buffer.sampleRate*10){pitchCache.set(k,result);if(pitchCache.size>18)pitchCache.delete(pitchCache.keys().next().value)}
 return result
}
