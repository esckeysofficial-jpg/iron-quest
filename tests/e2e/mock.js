// Test double for window.claude (db + user) so the app can run locally in Playwright.
// Data is kept in localStorage, so a page reload behaves like reopening the app.
(()=>{const KEY="__mockdb";const load=()=>{try{return JSON.parse(localStorage.getItem(KEY)||"{}")}catch(e){return {}}};
const UID=window.__uid||"u1";let store=load();const persist=()=>localStorage.setItem(KEY,JSON.stringify(store));
const docL={},colL={};const parent=p=>p.slice(0,p.lastIndexOf("/"));
window.__writes=[];window.__denied=[];
// Like the declared rules: everyone reads crew/ and crewacts/, each player writes only their own; data/users/<id> is private.
const own=p=>{const s=p.split("/");const ok=s[0]==="data"?s[2]===UID:s[0]==="crew"||s[0]==="crewacts"?s[1]===UID:true;if(!ok){window.__denied.push(p);throw {code:"invalid_argument"}}};
// other tabs of the same test are other players: their writes arrive through the storage event
window.addEventListener("storage",e=>{if(e.key!==KEY)return;const old=store;store=load();for(const p of new Set([...Object.keys(old),...Object.keys(store)]))if(JSON.stringify(old[p])!==JSON.stringify(store[p]))fire(p)});
const snapDoc=p=>({exists:p in store,data:()=>store[p]&&JSON.parse(JSON.stringify(store[p])),metadata:{fromCache:false},id:p.split("/").pop()});
const snapCol=c=>({docs:Object.keys(store).filter(k=>parent(k)===c).map(k=>({id:k.split("/").pop(),data:()=>JSON.parse(JSON.stringify(store[k]))}))});
const fire=p=>{(docL[p]||[]).forEach(f=>f(snapDoc(p)));(colL[parent(p)]||[]).forEach(f=>f(snapCol(parent(p))))};
const db={doc:p=>({get:async()=>snapDoc(p),set:async d=>{own(p);store=load();store[p]=JSON.parse(JSON.stringify(d));persist();window.__writes.push(p);setTimeout(()=>fire(p),5)},
  delete:async()=>{own(p);store=load();delete store[p];persist();setTimeout(()=>fire(p),5)},onSnapshot:(cb)=>{(docL[p]=docL[p]||[]).push(cb);setTimeout(()=>cb(snapDoc(p)),10);return ()=>{}}}),
  collection:c=>({onSnapshot:(cb)=>{(colL[c]=colL[c]||[]).push(cb);setTimeout(()=>cb(snapCol(c)),10);return ()=>{}}})};
const user={id:async()=>UID,me:async()=>({name:"Tester"}),can:async()=>true};
// live room between tabs, over a BroadcastChannel
const bc=new BroadcastChannel("room"),me=Math.random().toString(36).slice(2),P={[me]:{peer:me,by:UID,isMe:true,sameTab:true,kind:"viewer",guest:false,presence:{},updatedAt:Date.now()}};let pl=[];const tell=()=>pl.forEach(f=>f({peers:Object.values(P)}));const send=()=>bc.postMessage({peer:me,by:UID,presence:P[me].presence});
bc.onmessage=e=>{const m=e.data;if(m.bye)delete P[m.peer];else{const fresh=!P[m.peer];P[m.peer]={peer:m.peer,by:m.by,isMe:m.by===UID,sameTab:false,kind:"viewer",guest:false,presence:m.presence,updatedAt:Date.now()};if(fresh)send()}tell()};addEventListener("pagehide",()=>bc.postMessage({peer:me,bye:1}));
const room={presence:async p=>{const n={...P[me].presence,...p};for(const k in n)if(n[k]===null)delete n[k];P[me]={...P[me],presence:n};send();tell()},onPeers:f=>{pl.push(f);send();setTimeout(tell,5);return ()=>{}}};
window.claude={use:async n=>n==="db"?db:n==="user"?user:n==="room"?room:null,signOut:()=>{}};
window.__roomMe=()=>P[me].presence;
window.__store=()=>store;})();
