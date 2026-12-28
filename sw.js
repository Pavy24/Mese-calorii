// Network first, so updates arrive; cached copy when offline.
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open('meals').then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request)))});
self.addEventListener('install',e=>e.waitUntil(caches.open('meals').then(c=>c.addAll(['./','index.html','style.css','app.js','data.js','label.js','share.js','manifest.json','icon.png']))));
