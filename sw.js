// Offline cache. Bump VERSION whenever you change any file so phones pick up the update.
const VERSION='pickups-v2';
const FILES=['./','index.html','parse.js','manifest.webmanifest','pdf.min.js','pdf.worker.min.js',
 'archivo-latin-400-normal.woff2','archivo-latin-600-normal.woff2','archivo-latin-800-normal.woff2',
 'icon-192.png','icon-512.png','apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// network first (so updates show up), cache when offline
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(VERSION).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
