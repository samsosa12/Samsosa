// JJ:AM service worker · cache version bump forces phones to pick up the new build
const SW_VERSION='jjam95-r7'
self.addEventListener('install',event=>event.waitUntil((async()=>{try{const keys=await caches.keys();await Promise.all(keys.map(k=>caches.delete(k)))}catch{}await self.skipWaiting()})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{try{const keys=await caches.keys();await Promise.all(keys.filter(k=>k!==SW_VERSION).map(k=>caches.delete(k)))}catch{}await self.clients.claim()})()))
const swRoot=new URL('./',self.location).pathname
self.addEventListener('fetch',event=>{
 if(event.request.mode!=='navigate'||new URL(event.request.url).pathname!==swRoot)return
 event.respondWith(fetch(event.request,{cache:'no-store'}).catch(()=>new Response('<meta charset=utf-8><meta name=viewport content="width=device-width"><body style="background:#171921;color:#fff7e3;font:18px system-ui;text-align:center;padding:25vh 10%"><h1 style="color:#ffb569">JJ:AM WORLD</h1>인터넷에 연결한 뒤 다시 열어 줘.<p>Connect to the internet to play.</p><a href="./" style="color:#bde8bf">다시 시도 · Retry</a>',{headers:{'Content-Type':'text/html; charset=utf-8'}})))
})
