const C='hifz-v14';
const F=[
  './',
  'index.html',
  'style.css?v=29',
  'script.js?v=41',
  'poetry-data.js?v=30',
  'mushaf-pages.js?v=7',
  'mushaf.html',
  'voice-following.html',
  'mushaf.css',
  'mushaf.js',
  'manifest.json?v=3',
  'icon.svg?v=2',
  'icon-192.png',
  'icon-512.png'
];
const MUSHAF_HOST='cdn.quran.ws';
const QURAN_API_HOST='api.alquran.cloud';
const MUSHAF_PATH='/svg/pages/v2.0.0/hafs-kfqc-1441/';

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(C).then(cache=>cache.addAll(F)).then(()=>self.skipWaiting()));
});

self.addEventListener('activate',event=>{
  event.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(key=>key.startsWith('hifz-')&&key!==C).map(key=>caches.delete(key))))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET') return;

  const url=new URL(request.url);
  if(url.hostname===MUSHAF_HOST && url.pathname.startsWith(MUSHAF_PATH) && url.pathname.endsWith('.svg')){
    event.respondWith((async()=>{
      const cache=await caches.open(C);
      const cached=await cache.match(request);
      if(cached) return cached;
      try{
        const response=await fetch(request);
        if(response.ok || response.type==='opaque') await cache.put(request,response.clone());
        return response;
      }catch(error){
        return new Response('هذه الصفحة غير متاحة دون اتصال. افتحها مرة واحدة أثناء الاتصال بالإنترنت.',{
          status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}
        });
      }
    })());
    return;
  }

  if(url.hostname===QURAN_API_HOST && url.pathname.startsWith('/v1/')){
    event.respondWith((async()=>{
      const cache=await caches.open(C);
      try{
        const response=await fetch(request);
        if(response.ok) await cache.put(request,response.clone());
        return response;
      }catch(error){
        const cached=await cache.match(request);
        if(cached) return cached;
        return new Response(JSON.stringify({
          code:503,
          status:'OFFLINE',
          message:'هذه البيانات لم تُحمّل من قبل. اتصل بالإنترنت مرة واحدة لتحميلها.'
        }),{status:503,headers:{'Content-Type':'application/json; charset=utf-8'}});
      }
    })());
    return;
  }

  if(url.origin!==self.location.origin || request.destination==='audio') return;
  event.respondWith(
    fetch(request).then(response=>{
      if(response.ok){
        const copy=response.clone();
        caches.open(C).then(cache=>cache.put(request,copy));
      }
      return response;
    }).catch(()=>caches.open(C).then(cache=>cache.match(request)))
  );
});
