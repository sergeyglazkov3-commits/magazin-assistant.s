const root = self.registration.scope;
const cacheName = 'parts-helper-v3:' + root;
const page = new URL('index.html',root).href;
const files = ['index.html','catalog.json','assistant-blonde.webp','manifest.webmanifest']
 .map(path=>new URL(path,root).href);

self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  await cache.addAll(files.slice(0,2).map(url=>new Request(url,{cache:'reload'})));
  await Promise.all(files.slice(2).map(url=>cache.add(url).catch(()=>{})));
  await self.skipWaiting();
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  await self.clients.claim();
  // Retire only this shop's entries in the old shared cache.
  if(await caches.has('parts-helper-v2')){
   const old=await caches.open('parts-helper-v2');
   const keys=await old.keys();
   await Promise.all(keys.filter(req=>req.url.startsWith(root)).map(req=>old.delete(req)));
  }
 })());
});
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||!req.url.startsWith(root)) return;
 const url=new URL(req.url);
 url.hash=url.search='';
 const key=url.href===root?page:url.href;
 if(!files.includes(key)) return;
 // Revalidate online and use a local copy only when the network fails.
 const fresh=fetch(req,{cache:'no-cache'}).then(response=>{
  if(!response.ok) throw new Error('HTTP '+response.status);
  return response;
 });
 event.waitUntil(fresh.then(response=>{
  const copy=response.clone();
  return caches.open(cacheName).then(cache=>cache.put(key,copy));
 }).catch(()=>{}));
 event.respondWith(fresh.catch(async()=>{
  const cached=await (await caches.open(cacheName)).match(key);
  return cached||Response.error();
 }));
});
