/* Caché para usar la app sin conexión */
const SHELL="recetario-v1", IMGS="recetario-img-v1";
const FILES=["./","index.html","store.js","manifest.webmanifest","apple-touch-icon.png","icon-192.png","icon-512.png"];
const PHOTOS=[
 "https://d8j0ntlcm91z4.cloudfront.net/user_3LR0QgN9wUcERtZh8p7Gy4IBGgv/hf_20261225_132403_ed2e4fd7-fed3-4bc8-8b45-c19ffd21b6df.66019ae51e50cf61a1d33ccf2648a4411b7acc3bcde57c210562952f21372d35.png",
 "https://d8j0ntlcm91z4.cloudfront.net/user_3LR0QgN9wUcERtZh8p7Gy4IBGgv/hf_20261225_132542_48e2d57c-d1ef-48ad-8b6f-17fcb7f4af63.e06c6d5971d4ce91dda570138cd53825067326a29fcc6a07a13d6d3cb0488a9b.png",
 "https://d8j0ntlcm91z4.cloudfront.net/user_3LR0QgN9wUcERtZh8p7Gy4IBGgv/hf_20261225_132543_ae9ebddf-8ba7-4af8-9690-0f84e67f088a.f96f0a92bf81cfde8b7b3ca9f536b5dd9b671316cd6f31e79e09d64a20c1a2a1.png",
 "https://d8j0ntlcm91z4.cloudfront.net/user_3LR0QgN9wUcERtZh8p7Gy4IBGgv/hf_20261225_132833_4db5eac9-0454-496c-b7ca-106581bb6aa2.7cab8a8c1ce080504373ad00316a5250562780538ed47b02387c541adc7858e4.png",
 "https://d8j0ntlcm91z4.cloudfront.net/user_3LR0QgN9wUcERtZh8p7Gy4IBGgv/hf_20261225_132544_93d729b9-1aaa-4e5b-a4c3-8f4c4427dee7.9fa932dd44d4280e280726252cdd35cd4ab61d4f9cb290a0665770d00f888e1e.png",
 "https://d8j0ntlcm91z4.cloudfront.net/user_3LR0QgN9wUcERtZh8p7Gy4IBGgv/hf_20261225_132545_4c9fd24e-37d7-4ad4-b72c-cd6bcde5c287.680f0de123b97c6fdd29ac54eefb62fd8404006b04552db44bb9d53ed8f036ca.png",
 "https://d8j0ntlcm91z4.cloudfront.net/user_3LR0QgN9wUcERtZh8p7Gy4IBGgv/hf_20261225_132833_ef4f7413-13a5-4510-a4d7-09c36323af32.8190a2d2692ca3e121cf68c54652382444200f1633e2599682ac74878407d3ec.png",
 "https://d8j0ntlcm91z4.cloudfront.net/user_3LR0QgN9wUcERtZh8p7Gy4IBGgv/hf_20261225_132835_8da50dc6-7fdb-4bc2-a112-20259436e9a8.b3d1739aa073c1a127823a4c228817bf6a353037ee2c381c7cb9b292a75d8110.png",
 "https://d8j0ntlcm91z4.cloudfront.net/user_3LR0QgN9wUcERtZh8p7Gy4IBGgv/hf_20261225_132837_328b31ee-5a6a-41aa-a6a1-86d0396a67af.2d5bf217e348fcfc4a82212b24b85b99077aee78bf23be57f9845a4a67324f22.png",
 "https://d8j0ntlcm91z4.cloudfront.net/user_3LR0QgN9wUcERtZh8p7Gy4IBGgv/hf_20261225_133040_b7b4b972-25c4-4416-9268-4a36c0672ee9.331cbfda58ce86e0763f512f79fcf97d93720a661503a9b568567f0afefad21a.png",
 "https://d8j0ntlcm91z4.cloudfront.net/user_3LR0QgN9wUcERtZh8p7Gy4IBGgv/hf_20261225_133043_df09d211-37d5-4c2e-912d-267aac8d306d.e2ebb8eb5e8a27d1017246b1a2855372945d1885abc49558c3d232abb832ab57.png",
 "https://d8j0ntlcm91z4.cloudfront.net/user_3LR0QgN9wUcERtZh8p7Gy4IBGgv/hf_20261225_133043_de0ee344-23b1-45d8-8c6a-8e1be791e698.04836f58c5e564bc0bb78508c55012a42d0adc0ba4d38fcfde3ddb760b3847c6.png"
];
self.addEventListener("install",e=>{
  e.waitUntil((async()=>{
    await (await caches.open(SHELL)).addAll(FILES);
    const c=await caches.open(IMGS);
    await Promise.allSettled(PHOTOS.map(async u=>{ if(!await c.match(u)) await c.put(u,await fetch(u,{mode:"no-cors"})); }));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate",e=>{
  e.waitUntil((async()=>{
    for(const k of await caches.keys()) if(k.startsWith("recetario-")&&k!==SHELL&&k!==IMGS) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener("fetch",e=>{
  const q=e.request; if(q.method!=="GET") return;
  const u=new URL(q.url);
  const photo=PHOTOS.includes(q.url), font=/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if(photo||font){ /* primero la caché */
    e.respondWith((async()=>{
      const c=await caches.open(photo?IMGS:SHELL), hit=await c.match(q.url);
      if(hit) return hit;
      const r=await fetch(q);
      if(r.ok||r.type==="opaque") e.waitUntil(c.put(q.url,r.clone()));
      return r;
    })());
  }else if(u.origin===location.origin){ /* primero la red, para recibir las actualizaciones */
    e.respondWith((async()=>{
      const c=await caches.open(SHELL);
      try{
        const r=await fetch(q);
        if(r.ok) e.waitUntil(c.put(q,r.clone()));
        return r;
      }catch(x){
        const hit=await c.match(q,{ignoreSearch:true})||(q.mode==="navigate"&&await c.match("index.html"));
        if(hit) return hit;
        throw x;
      }
    })());
  }
});
