const C='hifz-v4';
const F=['./','index.html','mushaf.html','mushaf.css','mushaf.js','manifest.json','icon-192.png','icon-512.png'];

self.addEventListener('install',event=>{
  event.waitUntil(
    caches.open(C).then(cache=>cache.addAll(F)).then(()=>self.skipWaiting())
  );
});

self.addEventListener('activate',event=>{
  event.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(key=>key.startsWith('hifz-')&&key!==C).map(key=>caches.delete(key))))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||event.request.url.endsWith('.mp3'))return;
  event.respondWith(
    fetch(event.request).then(response=>{
      if(response.ok){
        const copy=response.clone();
        caches.open(C).then(cache=>cache.put(event.request,copy));
      }
      return response;
    }).catch(()=>caches.open(C).then(cache=>cache.match(event.request)))
  );
});
