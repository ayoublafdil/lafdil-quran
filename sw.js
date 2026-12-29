const C='hifz-v4',F=['./','index.html','manifest.json','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('hifz-')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||e.request.url.endsWith('.mp3'))return;
e.respondWith(fetch(e.request).then(n=>{const copy=n.clone();caches.open(C).then(c=>c.put(e.request,copy));return n}).catch(()=>caches.match(e.request)))});
