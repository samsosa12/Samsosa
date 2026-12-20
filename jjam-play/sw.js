self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
const swRoot=new URL('./',self.location).pathname
self.addEventListener('fetch',event=>{
 if(event.request.mode!=='navigate'||new URL(event.request.url).pathname!==swRoot)return
 event.respondWith(fetch(event.request).catch(()=>new Response('<meta charset=utf-8><meta name=viewport content="width=device-width"><body style="background:#171921;color:#fff7e3;font:18px system-ui;text-align:center;padding:25vh 10%"><h1 style="color:#ffb569">JJ:AM</h1>인터넷에 연결한 뒤 다시 열어 줘.<p>Connect to the internet to play.</p><a href="./" style="color:#bde8bf">다시 시도 · Retry</a>',{headers:{'Content-Type':'text/html; charset=utf-8'}})))
})
