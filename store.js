/* Sustituye a window.claude en la versión de GitHub Pages: todo se guarda en este dispositivo (IndexedDB). */
"use strict";
(function(){
let opening=null;
function open(){
  if(!opening) opening=new Promise((res,rej)=>{
    const r=indexedDB.open("recetario",1);
    r.onupgradeneeded=()=>{ r.result.createObjectStore("docs",{keyPath:["path","id"]}); r.result.createObjectStore("assets"); };
    r.onsuccess=()=>{ const d=r.result; d.onclose=()=>{opening=null;}; d.onversionchange=()=>{d.close();opening=null;}; res(d); };
    r.onerror=()=>rej(r.error);
  }).catch(e=>{opening=null;throw e;});
  return opening;
}
function fail(e){
  const quota=e&&e.name==="QuotaExceededError";
  if(!quota) opening=null; /* Safari puede cortar la conexión: se reabre en el reintento */
  const x=new Error((e&&e.message)||"IndexedDB"); x.code=quota?"quota_exceeded":"unavailable"; return x;
}
async function run(name,mode,fn){
  try{
    const d=await open();
    return await new Promise((res,rej)=>{
      const t=d.transaction(name,mode), q=fn(t.objectStore(name));
      t.oncomplete=()=>res(q.result);
      t.onabort=t.onerror=()=>rej(t.error||q.error);
    });
  }catch(e){ throw fail(e); }
}

/* ---------- Base de datos ---------- */
const listeners=new Map(); /* ruta -> funciones */
const channel="BroadcastChannel" in window?new BroadcastChannel("recetario"):null;
const notify=path=>(listeners.get(path)||[]).forEach(f=>f());
if(channel) channel.onmessage=e=>notify(e.data);
const changed=path=>{ notify(path); if(channel) channel.postMessage(path); };
const db={collection:path=>({
  doc:id=>({
    set:async data=>{ await run("docs","readwrite",s=>s.put({path,id,data})); changed(path); },
    delete:async()=>{ await run("docs","readwrite",s=>s.delete([path,id])); changed(path); }
  }),
  onSnapshot(success,error){
    const emit=()=>run("docs","readonly",s=>s.getAll(IDBKeyRange.bound([path,""],[path,"\uffff"])))
      .then(rows=>success({docs:rows.map(r=>({id:r.id,data:()=>r.data})),metadata:{fromCache:false}}),e=>error&&error(e));
    if(!listeners.has(path)) listeners.set(path,[]);
    listeners.get(path).push(emit); emit();
    return ()=>listeners.set(path,listeners.get(path).filter(f=>f!==emit));
  }
})};

/* ---------- Fotos ---------- */
const urls=new Map();
const forget=id=>{ if(urls.has(id)){URL.revokeObjectURL(urls.get(id));urls.delete(id);} };
const read=id=>run("assets","readonly",s=>s.get(id));
async function putPhoto(id,blob){
  const buf=await blob.arrayBuffer();
  await run("assets","readwrite",s=>s.put({buf,type:blob.type||"image/jpeg"},id));
  forget(id);
}
const assets={
  upload:async blob=>{ const id="f"+Date.now().toString(36)+Math.random().toString(36).slice(2,10); await putPhoto(id,blob); return {id}; },
  delete:async id=>{ await run("assets","readwrite",s=>s.delete(id)); forget(id); }
};
window.recetarioStore={
  putPhoto,
  cachedUrl:id=>urls.get(id),
  async url(id){
    if(urls.has(id)) return urls.get(id);
    const a=await read(id); if(!a) return null;
    if(!urls.has(id)) urls.set(id,URL.createObjectURL(new Blob([a.buf],{type:a.type})));
    return urls.get(id);
  },
  async has(id){ return !!(await read(id)); },
  async dataURL(id){
    const a=await read(id); if(!a) return null;
    return new Promise((res,rej)=>{ const f=new FileReader(); f.onload=()=>res(f.result); f.onerror=()=>rej(f.error); f.readAsDataURL(new Blob([a.buf],{type:a.type})); });
  }
};

/* ---------- Descargas ---------- */
const declined=()=>{ const e=new Error("cancelado"); e.code="declined"; return e; };
const mobile=/iPad|iPhone|iPod|Android/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
function anchor(file){
  const a=document.createElement("a"), u=URL.createObjectURL(file);
  a.href=u; a.download=file.name; document.body.append(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(u),60000);
}
/* iOS solo deja compartir justo después de un toque: si la copia tardó, se pide otro */
function tapToShare(file){
  return new Promise((res,rej)=>{
    const box=document.createElement("div"), card=document.createElement("div"), p=document.createElement("p");
    box.id="sharebox"; box.style.cssText="position:fixed;inset:0;z-index:60;background:#0008;display:flex;align-items:center;justify-content:center;padding:18px";
    card.style.cssText="background:var(--solid);border-radius:24px;padding:20px;max-width:420px;width:100%;display:flex;flex-direction:column;gap:10px";
    p.textContent="La copia está lista."; card.append(p);
    const button=(text,cls,fn)=>{ const b=document.createElement("button"); b.type="button"; b.className=cls; b.textContent=text; b.onclick=fn; card.append(b); };
    button("Guardar archivo","pri",()=>navigator.share({files:[file]}).then(()=>{box.remove();res();},e=>{ box.remove(); if(e.name==="AbortError") rej(declined()); else {anchor(file);res();} }));
    button("Cancelar","",()=>{box.remove();rej(declined());});
    box.append(card); document.body.append(box);
  });
}
const downloads={async save({filename,data}){
  const file=new File([data],filename,{type:"application/json"});
  if(mobile&&navigator.canShare&&navigator.canShare({files:[file]})){
    try{ await navigator.share({files:[file]}); return; }
    catch(e){ if(e.name==="AbortError") throw declined(); if(e.name==="NotAllowedError") return tapToShare(file); }
  }
  anchor(file);
}};

const api={db,assets,downloads,user:{id:async()=>"local"}};
window.claude={use:async name=>{ if(name==="db"||name==="assets") await open(); return api[name]||null; }};

if(navigator.storage&&navigator.storage.persist) navigator.storage.persist().catch(()=>{});
if("serviceWorker" in navigator) window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
})();
