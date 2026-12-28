importScripts("./offline-assets.js");
const root = self.registration.scope;
const prefix = "technolog-shell:"+root+":";
const store = prefix+revision;
const urls = new Map(Object.entries(assets).map(([path,hash])=>[new URL(path,root).href,hash]));
const index = new URL("index.html",root).href;
const requestFor = url => new Request(url,{cache:"reload",integrity:urls.get(url)});

// One atomic batch. Never replace the worker underneath an open editor.
self.addEventListener("install", event=>event.waitUntil((async()=>{
  const cache=await caches.open(store);
  await cache.addAll([...urls.keys()].map(requestFor));
})()));

self.addEventListener("activate", event=>event.waitUntil((async()=>{
  const keys=(await caches.keys()).filter(k=>k.startsWith(prefix) && k!==store);
  // Keep the most recent complete predecessor. Ignore abandoned failed installs.
  let previous=false;
  for (const key of keys.reverse()) {
    if (!previous && await (await caches.open(key)).match(index)) previous=true;
    else await caches.delete(key);
  }
  await self.clients.claim();
})()));

self.addEventListener("fetch", event=>{
  const req=event.request;
  if(req.method!=="GET")return;
  const url=new URL(req.url);
  const page=req.mode==="navigate" && [root,index].includes(url.origin+url.pathname);
  const key=page?index:url.href;
  if(!urls.has(key))return;
  event.respondWith((async()=>{
    const cache=await caches.open(store);
    const cached=await cache.match(key);
    if(cached)return cached;
    // Evicted item. Only restore bytes from the same release.
    const response=await fetch(requestFor(key));
    if(response.ok) {
      try {await cache.put(key,response.clone())} catch { /* online use still works */ }
    }
    return response;
  })());
});
