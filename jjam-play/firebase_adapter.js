/* JJ:AM — Firebase Realtime Database adapter (1:1 migration of /session API).
   Mounted under the open /plaza path because RTDB rules allow public read/write there. */
(()=>{
'use strict';
const FB='https://nebula-protocol-rank-default-rtdb.firebaseio.com/plaza/jjam_world';
const ONLAND=new Set([0,1,2,4,5,6,7,10]), BIG=new Set([14,15,16]);
const BOARDS=new Set(['wall','chat','cave']);
const qs=p=>p.split('/').map(encodeURIComponent).join('/');
const tmo=()=>{try{return AbortSignal.timeout?AbortSignal.timeout(15000):undefined}catch{return undefined}};
function fail(status,body){const e=new Error('status '+status);e.status=status;e.body=body;return e}
async function jget(path){
 const r=await fetch(FB+'/'+qs(path)+'.json',{cache:'no-store',signal:tmo()});
 if(!r.ok)throw fail(r.status);
 const t=await r.text();
 return t?JSON.parse(t):null;
}
async function jput(path,val){
 const r=await fetch(FB+'/'+qs(path)+'.json?print=silent',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(val===undefined?null:val),signal:tmo()});
 if(!r.ok)throw fail(r.status);
 return true;
}
async function jpatch(path,val){
 const r=await fetch(FB+'/'+qs(path)+'.json?print=silent',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(val),signal:tmo()});
 if(!r.ok)throw fail(r.status);
 return true;
}
async function jdelete(path){
 const r=await fetch(FB+'/'+qs(path)+'.json',{method:'DELETE',signal:tmo()});
 if(!r.ok)throw fail(r.status);
 return true;
}
async function jpost(path,val){
 const r=await fetch(FB+'/'+qs(path)+'.json?print=silent',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(val),signal:tmo()});
 if(!r.ok)throw fail(r.status);
 return true;
}
async function jseq(name){
 const url=FB+'/seq/'+encodeURIComponent(name)+'.json';
 for(let i=0;i<8;i++){
  const r=await fetch(url,{headers:{'X-Firebase-ETag':'true'},cache:'no-store',signal:tmo()});
  if(!r.ok)throw fail(r.status);
  const etag=r.headers.get('ETag'),cur=await r.json();
  const next=(Number(cur)||0)+1;
  const h={'Content-Type':'application/json'};
  if(etag&&etag!=='null_etag')h['If-Match']=etag;
  const w=await fetch(url,{method:'PUT',headers:h,body:JSON.stringify(next),signal:tmo()});
  if(w.ok){try{await w.text()}catch{}return next}
  if(w.status===412)continue;
  throw fail(w.status);
 }
 return Date.now();
}
function nameKey(name){return encodeURIComponent(String(name||'').trim()).replace(/\./g,'%2E')}
// 21/29 · lightweight anti-spam guard + visit stats helpers
const rate4=new Map();
function allow4(tag,k,o){const now=Date.now(),key=tag+'|'+k;let st=rate4.get(key);if(!st){st={times:[],lastBody:'',lastBodyAt:0};rate4.set(key,st)}st.times=st.times.filter(t=>now-t<(o.window||20000));if(st.times.length>=(o.max||5))return false;if(o.body!=null&&o.body===st.lastBody&&now-st.lastBodyAt<(o.dup||10000))return false;st.times.push(now);if(o.body!=null){st.lastBody=o.body;st.lastBodyAt=now}return true}
function visitStats4(user,now){const day=Math.floor((now+9*3600000)/86400000),visits=(user.visits||0)+1;let streak=user.streak||0;if(user.lastVisitDay===day)streak=Math.max(1,streak);else if(user.lastVisitDay===day-1)streak=Math.max(1,streak+1);else streak=1;const bestStreak=Math.max(user.bestStreak||0,streak);return {day,visits,streak,bestStreak,lastSeen:now}}
function hex64(k){return typeof k==='string'&&/^[a-f0-9]{64}$/.test(k)}
function prof(u){try{return JSON.parse(u.profile||'{}')||{}}catch{return {}}}
async function getUser(k){if(!hex64(k))return null;try{return await jget('users/'+k)}catch(e){if(e.status===401)throw e;return null}}
async function reqUser(k,login,mode){
 const u=await getUser(k);
 if(!u)throw fail(403,{error:'claim'});
 if(u.login!==login){
  if(mode==='meet')throw fail(409,{error:'switched'});
  throw fail(403,{});
 }
 return u;
}
function validCoords(district,x,z){
 if(!Number.isFinite(x)||!Number.isFinite(z))return false;
 if(ONLAND.has(district))return Math.abs(x)<=44&&Math.abs(z)<=20;
 if(BIG.has(district))return Math.abs(x)<=100&&Math.abs(z)<=92;
 return false;
}
function inkedDistrict(d){return ONLAND.has(d)||d===14||d===15||d===16}
function bboxOfMarks(marks){
 let mnx=1e9,mxx=-1e9,mnz=1e9,mxz=-1e9,n=0;
 for(const m of marks){const x=+m[3],z=+m[5];if(!Number.isFinite(x)||!Number.isFinite(z))continue;n++;if(x<mnx)mnx=x;if(x>mxx)mxx=x;if(z<mnz)mnz=z;if(z>mxz)mxz=z}
 return n?[mnx,mxx,mnz,mxz]:[0,0,0,0];
}
function encodeDots(dots){
 const map=new Map();
 for(const m of dots||[]){
  if(!Array.isArray(m)||m.length<6)continue;
  const attrs=m.slice(0,3).concat(m.slice(6));
  const key=JSON.stringify(attrs);
  let g=map.get(key);
  if(!g){g={attrs,xyz:[]};map.set(key,g)}
  g.xyz.push(+m[3],+m[4],+m[5]);
 }
 return {groups:[...map.values()].map(g=>[g.attrs,g.xyz])};
}
function uuid(){
 try{if(crypto.randomUUID)return crypto.randomUUID()}catch{}
 const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;
 const h=[...b].map(x=>x.toString(16).padStart(2,'0')).join('');
 return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);
}
function hex(n){return [...crypto.getRandomValues(new Uint8Array(n))].map(x=>x.toString(16).padStart(2,'0')).join('')}

async function boardRows(board,u){
 const all=await jget('boards/'+board)||{};
 const me=u?u.name:null;
 return Object.values(all).filter(Boolean).sort((a,b)=>a.id-b.id).map(p=>({id:p.id,author:p.author,body:p.body,parent:p.parent||0,mine:(me&&p.author===me)?1:0}));
}
async function artRows(list,u,k){
 return list.map(v=>({id:v.id,artist:v.artist,picture:v.picture,mine:((v.byKey&&v.byKey===k)||(u&&v.artist===u.name))?1:0,likes:v.likes||0,liked:(v.likedBy&&v.likedBy[k])?1:0}));
}
async function lpRecord(r,u,k){
 return {id:r.id,artist:r.artist,title:r.title,color:r.color,seconds:r.seconds,bpm:r.bpm,reusable:r.reusable?1:0,credits:r.credits||'[]',mine:((r.byKey&&r.byKey===k)||(u&&r.artist===u.name))?1:0};
}

const ops={
 async claim(d,k,login){
  const name=String(d.name??'').trim().slice(0,16);
  if(!name||!hex64(k))return {error:'invalid'};
  const nk=nameKey(name);
  const [existing,user]=await Promise.all([jget('names/'+nk),getUser(k)]);
  if(user){
   const stored=user.name||name;
   if(existing&&existing!==k)return {error:'taken',capacity:30};
   const now=Date.now(),st=visitStats4(user,now);
   await jpatch('users/'+k,{login,updatedAt:now,lastSeen:st.lastSeen,visits:st.visits,streak:st.streak,bestStreak:st.bestStreak,lastVisitDay:st.day});
   if(!existing)await jput('names/'+nameKey(stored),k);
   const p=prof(user);
   const latest=user.profile?JSON.stringify({...p,season:6}):null;
   return {label:stored,latest,returnReady:!p.returnBonus,linkedSave:!!user.backup,gift:{claimed:p.welcomeReceived||0,balance:p.coins||0},stats:{visits:st.visits,streak:st.streak,bestStreak:st.bestStreak,lastSeen:st.lastSeen}};
  }
  if(existing)return {error:'taken',capacity:30};
  const all=await jget('users')||{};
  if(Object.keys(all).length>=30)return {error:'full',capacity:30};
  const person={...(d.data||{}),name,season:6},now=Date.now();
  const st=visitStats4({},now);
  await jput('users/'+k,{name,login,authorId:hex(8),profile:JSON.stringify(person),createdAt:now,updatedAt:now,lastSeen:now,visits:1,streak:1,bestStreak:1,lastVisitDay:st.day});
  await jput('names/'+nk,k);
  return {label:name,latest:null,returnReady:false,linkedSave:false,gift:{claimed:0,balance:0},stats:{visits:1,streak:1,bestStreak:1,lastSeen:now}};
 },
 async save(d,k,login){
  const u=await reqUser(k,login);
  const me={...(d.data||{}),season:6};
  const now=Date.now();
  await jpatch('users/'+k,{profile:JSON.stringify(me),updatedAt:now,lastSeen:now});
  return {ok:true,stamp:now};
 },
 async load(d,k){
  const u=await getUser(k);
  if(!u||!u.profile)return {};
  return {data:u.profile};
 },
 async backup(d,k,login){
  await reqUser(k,login);
  if(!d.lookup||!d.sealed)throw fail(400);
  await jput('backups/'+d.lookup,{sealed:d.sealed,key:k,createdAt:Date.now()});
  await jpatch('users/'+k,{backup:d.lookup});
  return {ok:true};
 },
 async unseal(d,k){
  const b=await jget('backups/'+k);
  return b&&b.sealed?{sealed:b.sealed}:{};
 },
 async welcome(d,k,login){return redeemGift(k,login,'welcomeReceived',null)},
 async returnBonus(d,k,login){return redeemGift(k,login,'returnBonus',null)},
 async fishBonus(d,k,login){return redeemGift(k,login,'fishBonus',p=>Array.isArray(p.secrets)&&p.secrets.includes('fish'))},
 async replyNotice(d,k,login){
  const u=await reqUser(k,login);let best=null;
  for(const b of BOARDS){
   const all=await jget('boards/'+b)||{};const arr=Object.values(all).filter(Boolean);const by=new Map(arr.map(p=>[p.id,p]));
   for(const p of arr){if(!p.parent||p.author===u.name)continue;const q=by.get(p.parent);if(q&&q.author===u.name&&(!best||p.id>best.id))best={id:p.id,author:p.author}}
  }
  return best||{};
 },
 async read(d,k,login){
  const u=await reqUser(k,login);const board=BOARDS.has(d.board)?d.board:'wall';
  return boardRows(board,u);
 },
 async add(d,k,login){
  const u=await reqUser(k,login);const board=BOARDS.has(d.board)?d.board:'wall';
  const body=String(d.body||'').trim().slice(0,240);if(!body)return boardRows(board,u);
  if(!allow4('board',k,{window:15000,max:4,dup:12000,body}))return boardRows(board,u);
  const id=await jseq('board_'+board),parent=Number(d.parent)||0;
  if(parent){const par=await jget('boards/'+board+'/'+parent);if(!par)return boardRows(board,u)}
  await jput('boards/'+board+'/'+id,{id,author:u.name,authorId:u.authorId,body,parent,ts:Date.now()});
  return boardRows(board,u);
 },
 async edit(d,k,login){
  const u=await reqUser(k,login);const board=BOARDS.has(d.board)?d.board:'wall';
  const post=await jget('boards/'+board+'/'+d.id);
  if(post&&post.author===u.name&&d.body)await jpatch('boards/'+board+'/'+d.id,{body:String(d.body).trim().slice(0,240)});
  return boardRows(board,u);
 },
 async delete(d,k,login){
  const u=await reqUser(k,login);const board=BOARDS.has(d.board)?d.board:'wall';
  const post=await jget('boards/'+board+'/'+d.id);
  if(post&&post.author===u.name)await jdelete('boards/'+board+'/'+d.id);
  return boardRows(board,u);
 },
 async meet(d,k,login){
  const u=await reqUser(k,login,'meet');
  const self=u.authorId,payload=d.data||{},now=Date.now();
  await jput('presence/'+self,{district:payload.district??null,data:payload,ts:now});
  const all=await jget('presence')||{};
  let total=0,here=0;const rows=[];
  for(const [id,v] of Object.entries(all)){
   if(!v||!v.data||now-(v.ts||0)>9000)continue;
   total++;
   if(id===self){here++;continue}
   if(v.district===payload.district){here++;rows.push([id,v.data])}
  }
  let signals=[];
  const sig=await jget('signals/'+self);
  if(sig&&typeof sig==='object'){
   signals=Object.values(sig).filter(Boolean).map(x=>[x.from,x.signal]);
   try{await jdelete('signals/'+self)}catch{}
  }
  return {server:now+.5,total,here,self,signals,rows};
 },
 async leave(d,k){
  const u=await getUser(k);
  if(u&&u.authorId){try{await jdelete('presence/'+u.authorId)}catch{}}
  return {ok:true};
 },
 async signal(d,k,login){
  const u=await reqUser(k,login);
  const to=String(d.to||'');
  if(!/^[a-f0-9]{16}$/.test(to))return {ok:false};
  await jpost('signals/'+to,{from:u.authorId,signal:d.signal,ts:Date.now()});
  return {ok:true};
 },
 async lpList(d,k){
  const u=await getUser(k);const items=await jget('lp/items')||{};
  let rows=Object.values(items).filter(Boolean).sort((a,b)=>b.id-a.id);
  if(d.mine)rows=rows.filter(r=>(r.byKey&&r.byKey===k)||(u&&r.artist===u.name));
  if(d.record)rows=rows.filter(r=>r.id<Number(d.record));
  rows=rows.slice(0,24);
  return Promise.all(rows.map(r=>lpRecord(r,u,k)));
 },
 async lpPlay(d,k){
  const record=Number(d.record);
  let r=await jget('lp/items/'+record);
  if(!r||!r.audio)r=await jget('drops/'+record);
  if(!r||!r.audio)throw fail(404);
  return {audio:r.audio};
 },
 async lpSource(d,k,login){
  await reqUser(k,login);
  const r=await jget('lp/items/'+Number(d.record));
  if(!r||!r.audio)throw fail(404);
  return {audio:r.audio};
 },
 async lpPost(d,k,login){
  const u=await reqUser(k,login);
  if(!d.rights||!String(d.title||'').trim()||!d.audio)return {ok:false};
  const items=await jget('lp/items')||{};
  const mine=Object.values(items).filter(r=>r&&((r.byKey&&r.byKey===k)||r.artist===u.name));
  if(mine.length>=3)return {ok:false};
  if(mine.some(r=>Date.now()-(r.createdAt||0)<10000&&(r.createdAt||0)>1797750000000))return {ok:false};
  const audio=d.audio,b64=String(audio).replace(/=+$/,'');
  const seconds=Math.floor(b64.length*3/4)/2/22050;
  const id=await jseq('lp');
  const credits=JSON.stringify((d.sources||[]).map(sid=>{const s=items[sid];return s?{id:s.id,artist:s.artist,title:s.title}:null}).filter(Boolean));
  const rec={id,artist:u.name,title:String(d.title).trim().slice(0,36),color:Number(d.color)||0,seconds,bpm:Number(d.bpm)||90,reusable:d.reuse?1:0,credits,sources:JSON.stringify(d.sources||[]),audio,byKey:k,createdAt:Date.now()};
  await jput('lp/items/'+id,rec);
  return {ok:true,record:{id,artist:rec.artist,title:rec.title,color:rec.color,seconds:rec.seconds,bpm:rec.bpm,reusable:rec.reusable,credits,mine:1}};
 },
 async lpDelete(d,k,login){
  const u=await reqUser(k,login);
  const id=Number(d.record),r=await jget('lp/items/'+id);
  if(r&&((r.byKey&&r.byKey===k)||r.artist===u.name))await jdelete('lp/items/'+id);
  return {ok:true};
 },
 async lpCollect(d,k,login){
  const u=await reqUser(k,login);
  const id=Number(d.record),r=await jget('lp/items/'+id);
  if(!r||!r.reusable)return {ok:false};
  await jput('collections/'+k+'/'+id,{id:r.id,artist:r.artist,title:r.title,color:r.color,bpm:r.bpm,seconds:r.seconds,credits:r.credits||'[]'});
  return {ok:true};
 },
 async lpLibrary(d,k,login){
  await reqUser(k,login);
  const lib=await jget('collections/'+k)||{};
  return Object.values(lib).filter(Boolean).sort((a,b)=>b.id-a.id);
 },
 async pinScan(d,k,login){
  const u=await reqUser(k,login);
  const district=Number(d.district),x=Number(d.x),z=Number(d.z);
  if(!validCoords(district,x,z))throw fail(400);
  const pins=await jget('pins')||{},items=await jget('lp/items')||{};
  const out=[];
  for(const p of Object.values(pins)){
   if(!p||p.district!==district)continue;
   const dist=Math.hypot(p.x-x,p.z-z);if(dist>40.1)continue;
   const r=items[p.record];if(!r)continue;
   out.push({id:r.id,title:r.title,artist:r.artist,color:r.color,bpm:r.bpm,seconds:r.seconds,credits:r.credits||'[]',mine:((p.byKey&&p.byKey===k)||p.ownerName===u.name)?1:0,district:p.district,x:p.x,y:p.y||0,z:p.z,_d:dist});
  }
  // Street-only drops live in their own collection: hiding a track on the street never adds an LP shop entry.
  const drops=await jget('drops')||{};
  for(const r of Object.values(drops)){
   if(!r||r.district!==district)continue;
   const dist=Math.hypot(r.x-x,r.z-z);if(dist>40.1)continue;
   out.push({id:r.id,drop:1,title:r.title,artist:r.artist,color:r.color,bpm:r.bpm,seconds:r.seconds,credits:r.credits||'[]',mine:((r.byKey&&r.byKey===k)||r.ownerName===u.name)?1:0,district:r.district,x:r.x,y:r.y||0,z:r.z,_d:dist});
  }
  out.sort((a,b)=>a._d-b._d);out.forEach(o=>delete o._d);return out;
 },
 async pinMine(d,k,login){
  const u=await reqUser(k,login);
  const items=await jget('lp/items')||{},pins=await jget('pins')||{};
  const by={};for(const p of Object.values(pins))if(p)by[p.record]=p;
  const rows=Object.values(items).filter(r=>r&&((r.byKey&&r.byKey===k)||r.artist===u.name)).sort((a,b)=>b.id-a.id).map(r=>{
   const p=by[r.id];
   return {id:r.id,title:r.title,artist:r.artist,color:r.color,bpm:r.bpm,seconds:r.seconds,credits:r.credits||'[]',mine:1,district:p?p.district:null,x:p?p.x:null,y:p?p.y:null,z:p?p.z:null};
  });
  const drops=await jget('drops')||{};
  for(const r of Object.values(drops))if(r&&((r.byKey&&r.byKey===k)||r.ownerName===u.name))rows.unshift({id:r.id,drop:1,title:r.title,artist:r.artist,color:r.color,bpm:r.bpm,seconds:r.seconds,credits:r.credits||'[]',mine:1,district:r.district,x:r.x,y:r.y||0,z:r.z});
  return rows;
 },
 async pinPlace(d,k,login){
  const u=await reqUser(k,login);
  const record=Number(d.record),district=Number(d.district),x=Number(d.x),z=Number(d.z),y=Number(d.y)||0;
  if(!validCoords(district,x,z))return {ok:false};
  const r=await jget('lp/items/'+record);
  if(!r||!((r.byKey&&r.byKey===k)||r.artist===u.name))return {ok:false};
  await jput('pins/'+record,{record,district,x,y,z,ownerName:u.name,byKey:k,createdAt:Date.now()});
  return {ok:true};
 },
 async pinRemove(d,k,login){
  const u=await reqUser(k,login);
  const record=Number(d.record),p=await jget('pins/'+record);
  if(p&&((p.byKey&&p.byKey===k)||p.ownerName===u.name))await jdelete('pins/'+record);
  const dr=await jget('drops/'+record);
  if(dr&&((dr.byKey&&dr.byKey===k)||dr.ownerName===u.name))await jdelete('drops/'+record);
  return {ok:true};
 },
 async dropPost(d,k,login){
  const u=await reqUser(k,login);
  if(!d.rights||!String(d.title||'').trim()||!d.audio)return {ok:false};
  const district=Number(d.district),x=Number(d.x),z=Number(d.z),y=Number(d.y)||0;
  if(!validCoords(district,x,z))return {ok:false};
  const drops=await jget('drops')||{};
  const mine=Object.values(drops).filter(r=>r&&((r.byKey&&r.byKey===k)||r.ownerName===u.name));
  if(mine.length>=8)return {ok:false,limit:true};
  if(mine.some(r=>Date.now()-(r.createdAt||0)<4000&&(r.createdAt||0)>1797750000000))return {ok:false};
  const b64=String(d.audio).replace(/=+$/,''),seconds=Math.floor(b64.length*3/4)/2/22050;
  const id=100000+await jseq('drop');
  const items=await jget('lp/items')||{};
  const credits=JSON.stringify((d.sources||[]).map(sid=>{const s=items[sid];return s?{id:s.id,artist:s.artist,title:s.title}:null}).filter(Boolean));
  const rec={id,artist:u.name,title:String(d.title).trim().slice(0,36),color:Number(d.color)||0,seconds,bpm:Number(d.bpm)||90,credits,sources:JSON.stringify(d.sources||[]),audio:d.audio,byKey:k,ownerName:u.name,district,x,y,z,createdAt:Date.now()};
  await jput('drops/'+id,rec);
  return {ok:true,record:{id,drop:1,artist:rec.artist,title:rec.title,color:rec.color,seconds:rec.seconds,bpm:rec.bpm,credits,mine:1,district,x,y,z}};
 },
 async dropMove(d,k,login){
  const u=await reqUser(k,login);
  const id=Number(d.record),district=Number(d.district),x=Number(d.x),z=Number(d.z),y=Number(d.y)||0;
  if(!validCoords(district,x,z))return {ok:false};
  const r=await jget('drops/'+id);
  if(!r||!((r.byKey&&r.byKey===k)||r.ownerName===u.name||r.artist===u.name))return {ok:false};
  await jpatch('drops/'+id,{district,x,y,z});
  return {ok:true};
 },
 async exhibit(d,k,login){
  const u=await reqUser(k,login);
  if(typeof d.picture!=='string'||!d.picture.startsWith('data:image/'))throw fail(400);
  const id=await jseq('art');
  await jput('art/items/'+id,{id,artist:u.name,byKey:k,picture:d.picture,likes:0,likedBy:null,createdAt:Date.now()});
  return {ok:true,id};
 },
 async removeArt(d,k,login){
  const u=await reqUser(k,login);
  const id=Number(d.id),a=await jget('art/items/'+id);
  if(a&&((a.byKey&&a.byKey===k)||a.artist===u.name))await jdelete('art/items/'+id);
  return {ok:true};
 },
 async catalog(d,k,login){
  const u=await reqUser(k,login);
  const offset=Number(d.offset)||0;
  const items=await jget('art/items')||{};
  const list=Object.values(items).filter(Boolean).sort((a,b)=>b.id-a.id).slice(offset,offset+8);
  return artRows(list,u,k);
 },
 async exhibition(d,k,login){
  const u=await reqUser(k,login);
  const items=await jget('art/items')||{};
  const list=Object.values(items).filter(r=>r&&(r.likes||0)>=1).sort((a,b)=>(b.likes-a.likes)||(a.id-b.id)).slice(0,20);
  return artRows(list,u,k);
 },
 async artLike(d,k,login){
  const u=await reqUser(k,login);
  const id=Number(d.art),a=await jget('art/items/'+id);
  if(!a)throw fail(404);
  if((a.likedBy&&a.likedBy[k])||((a.byKey&&a.byKey===k)||a.artist===u.name))return {likes:a.likes||0};
  const likes=(a.likes||0)+1;
  await jpatch('art/items/'+id,{likes,['likedBy/'+k]:true});
  return {likes};
 },
 async beginStory(d,k,login){
  const u=await reqUser(k,login);
  const {name}=u;
  const profile={made:false,name,hair:0,dye:0,fit:0,face:0,skin:1,shirt:12,pants:13,shoe:12,hat:0,eyes:0,sex:0,case:0,coins:0,owns:[],pet:null,letters:[],secrets:[],petPass:false,season:6,story:{at:0,accepted:-1,paid:[],gift:false,piano:false,board:false}};
  await jpatch('users/'+k,{profile:JSON.stringify(profile),updatedAt:Date.now()});
  return {profile};
 },
 async winter88(d,k,login){
  const u=await reqUser(k,login);
  const all=await jget('snowmen')||{};
  if(d.x!==undefined&&d.z!==undefined){
   const x=Number(d.x),z=Number(d.z);
   if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>94||Math.abs(z)>85||Math.hypot(x,z)<6)throw fail(400);
   for(const m of Object.values(all))if(m&&Math.hypot(m.x-x,m.z-z)<1.2)throw fail(400);
   const id=await jseq('snow');
   await jput('snowmen/'+id,{id,x,z,byKey:k,ts:Date.now()});
   return [{id,x,z},...Object.values(all).filter(Boolean).sort((a,b)=>a.id-b.id).map(m=>({id:m.id,x:m.x,z:m.z}))];
  }
  return Object.values(all).filter(Boolean).sort((a,b)=>a.id-b.id).map(m=>({id:m.id,x:m.x,z:m.z}));
 },
 async inkRead2(d,k,login){
  await reqUser(k,login);
  const district=Number(d.district),x=Number(d.x),z=Number(d.z),after=d.after||'';
  if(!inkedDistrict(district)||!validCoords(district,x,z))throw fail(400);
  const idx=await jget('ink/idx/'+district)||{};
  const known=new Set(Array.isArray(d.known)?d.known:[]);
  const ids=[];
  for(const [id,b] of Object.entries(idx)){
   if(!b||id<=after)continue;
   const parts=String(b).split(',');
   const a0=+parts[0],a1=+parts[1],a2=+parts[2],a3=+parts[3];
   if(parts[4]&&parts[4]===String(d.device||''))continue;
   if(!(a0<=x+24&&a1>=x-24&&a2<=z+24&&a3>=z-24))continue;
   ids.push(id);
  }
  ids.sort();
  const revisions=[];const fetchIds=[];
  let i=0;
  for(;i<ids.length;i++){
   const id=ids[i];
   revisions.push(id);
   if(!known.has(id))fetchIds.push(id);
   if(fetchIds.length>=6){i++;break}
  }
  const next=i<ids.length?revisions[revisions.length-1]:null;
  const layers=[];
  if(fetchIds.length){
   const loaded=await Promise.all(fetchIds.map(id=>jget('ink/layers/'+id).catch(()=>null)));
   for(const l of loaded)if(l)layers.push([l.id,l.enc,l.author,l.artist]);
  }
  return {revisions,layers,next};
 },
 async inkWrite2(d,k,login){
  const u=await reqUser(k,login);
  const district=Number(d.district),device=String(d.device||''),page=Number(d.page);
  if(!inkedDistrict(district)||!Number.isInteger(page)||page<0||!/^[a-z0-9]{8,64}$/i.test(device)||!Array.isArray(d.dots))throw fail(400);
  if(!d.dots.length)return {ok:true,id:null};
  const enc=encodeDots(d.dots);
  const bb=bboxOfMarks(d.dots);
  const id=uuid();
  const layer={id,district,author:u.authorId,artist:u.name,device,enc,bbox:bb,ts:Date.now()};
  const oldId=await jget('ink/pages/'+district+'/'+device+'/'+page);
  await jput('ink/layers/'+id,layer);
  await jput('ink/idx/'+district+'/'+id,bb.map(v=>Math.round(v*1e4)/1e4).join(',')+','+device);
  await jput('ink/pages/'+district+'/'+device+'/'+page,id);
  if(oldId&&oldId!==id){
   try{await jdelete('ink/layers/'+oldId);await jdelete('ink/idx/'+district+'/'+oldId)}catch{}
  }
  if(d.last){
   const pages=await jget('ink/pages/'+district+'/'+device)||{};
   for(const [p,pid] of Object.entries(pages)){
    if(Number(p)>page&&pid&&pid!==id){
     try{await jdelete('ink/pages/'+district+'/'+device+'/'+p);await jdelete('ink/layers/'+pid);await jdelete('ink/idx/'+district+'/'+pid)}catch{}
    }
   }
  }
  return {ok:true,id};
 },
 async djClaim(d,k,login){
  const u=await reqUser(k,login);
  const now=Date.now(),b=await jget('dj/booth');
  if(b&&b.token&&now-(b.ts||0)<30000&&b.host!==u.authorId)return {away:false};
  const token=hex(12);
  await jput('dj/booth',{token,host:u.authorId,hostName:u.name,ts:now});
  return {token};
 },
 async djRelease(d,k,login){
  await reqUser(k,login);
  const b=await jget('dj/booth');
  if(b&&b.token===d.token){try{await jdelete('dj/booth');await jdelete('dj/req/'+d.token);await jdelete('dj/ans/'+d.token)}catch{}}
  return {ok:true};
 },
 async djPoll(d,k,login){
  await reqUser(k,login);
  const b=await jget('dj/booth');
  const active=b&&b.token&&Date.now()-(b.ts||0)<60000;
  if(d.token){
   if(!active||b.token!==d.token)return {host:false};
   const reqs=await jget('dj/req/'+d.token)||{};
   const requests=Object.values(reqs).filter(Boolean).map(q=>({listener:q.listener,stamp:q.stamp,offer:q.offer}));
   return {host:true,requests};
  }
  if(!active)return {token:null,busy:false};
  const ans=await jget('dj/ans/'+b.token+'/listen');
  return {token:b.token,busy:false,answer:ans&&ans.sdp?ans.sdp:null};
 },
 async djSignal(d,k,login){
  const u=await reqUser(k,login);
  const b=await jget('dj/booth');
  if(!b||b.token!==d.token)return {ok:false};
  const listener=String(d.listener||'listen').slice(0,24),stamp=d.stamp;
  if(b.host===u.authorId)await jput('dj/ans/'+d.token+'/'+listener,{stamp,sdp:d.sdp,ts:Date.now()});
  else await jput('dj/req/'+d.token+'/'+listener,{listener,stamp,offer:d.sdp,ts:Date.now()});
  return {ok:true};
 }
};

async function redeemGift(k,login,field,cond){
 const u=await reqUser(k,login),p=prof(u),now=Date.now();
 if(p[field])return {claimed:p[field],balance:p.coins||0,added:false};
 if(cond&&!cond(p))return {claimed:0,balance:p.coins||0,added:false};
 p[field]=now;p.coins=(p.coins||0)+5000;p.season=6;
 await jpatch('users/'+k,{profile:JSON.stringify(p),updatedAt:now});
 return {claimed:now,balance:p.coins,added:true};
}

async function firebaseApi(op,data={},k=''){
 try{
  const fn=ops[op];
  if(!fn)throw fail(404,{error:'unknown op'});
  return await fn(data||{},k||'',typeof loginId!=='undefined'?loginId:'');
 }catch(e){
  const st=e&&e.status||0;
  if(st===409&&typeof live!=='undefined'&&live&&typeof endDeviceSession==='function')endDeviceSession(false);
  throw Error('status '+st);
 }
}
window.firebaseApi=firebaseApi;
})();
