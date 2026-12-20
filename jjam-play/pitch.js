class PitchAssist extends AudioWorkletProcessor{
 constructor(){super();this.data=new Float32Array(8192);this.write=0;this.ratio=1;this.phase=0;this.target=1;this.port.onmessage=e=>{this.amount=e.data}}
 process(inputs,outputs){
 let a=inputs[0][0],out=outputs[0][0];if(!a)return true
 const z=this.data,len=sampleRate*.03
 for(let i=0;i<a.length;i++){
 let p=this.write++;z[p&8191]=a[i]
 if(!(p%2048)&&this.amount){
 let peak=.82,lag=0,energy=0
 for(let j=0;j<768;j+=3)energy+=z[(p-j)&8191]**2
 if(energy>.003)for(let k=Math.floor(sampleRate/650);k<sampleRate/75;k+=2){
 let dot=0,b=0
 for(let j=0;j<768;j+=3){let v=z[(p-j-k)&8191];dot+=v*z[(p-j)&8191];b+=v*v}
 let r=dot/Math.sqrt(b*energy+1e-10)
 if(r>peak){lag=k;peak=r}
 else if(lag&&r<peak-.025)break
 }
 let note=lag?12*Math.log2(sampleRate/lag/440):0
 this.target=2**((Math.round(note)-note)*this.amount/12)
 }
 if(!this.amount){out[i]=a[i];continue}
 this.ratio+=(this.target-this.ratio)*.002
 this.phase=(this.phase+(1-this.ratio)/len+1)%1
 let v=0
 for(let j=0;j<2;j++){
 let ph=(this.phase+j*.5)%1,at=p-3-ph*len,n=Math.floor(at),mix=at-n
 v+=(z[n&8191]*(1-mix)+z[(n+1)&8191]*mix)*(.5-.5*Math.cos(ph*2*Math.PI))
 }
 out[i]=v
 }
 return true
 }
}
registerProcessor('pitch-assist',PitchAssist)
