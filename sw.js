// Offline only for this app's static assets. Workout history stays in browser storage.
const CACHE='training-card-v3.1-20261231';
const FILES=['./','./index.html','./styles.css','./app.js','./core.js','./storage.js','./charts.js','./insights.js','./workouts.js','./program.js','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('training-card-')&&k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
 const allowed=FILES.map(f=>new URL(f,self.registration.scope).href);
 if(event.request.mode==='navigate'&&url.href.startsWith(self.registration.scope)){event.respondWith(caches.open(CACHE).then(c=>c.match('./index.html').then(hit=>hit||fetch(event.request))));return;}
 if(!allowed.includes(url.href))return;
 // All code assets come from the installed version, avoiding mixed code on an update.
 event.respondWith(caches.open(CACHE).then(c=>c.match(event.request).then(hit=>hit||fetch(event.request))));
});
