// Test double for window.claude (db + user) so the app can run locally in Playwright.
// Data is kept in localStorage, so a page reload behaves like reopening the app.
(()=>{const KEY="__mockdb";const load=()=>{try{return JSON.parse(localStorage.getItem(KEY)||"{}")}catch(e){return {}}};
let store=load();const persist=()=>localStorage.setItem(KEY,JSON.stringify(store));
const docL={},colL={};const parent=p=>p.slice(0,p.lastIndexOf("/"));
window.__writes=[];
const snapDoc=p=>({exists:p in store,data:()=>store[p]&&JSON.parse(JSON.stringify(store[p])),metadata:{fromCache:false},id:p.split("/").pop()});
const snapCol=c=>({docs:Object.keys(store).filter(k=>parent(k)===c).map(k=>({id:k.split("/").pop(),data:()=>JSON.parse(JSON.stringify(store[k]))}))});
const fire=p=>{(docL[p]||[]).forEach(f=>f(snapDoc(p)));(colL[parent(p)]||[]).forEach(f=>f(snapCol(parent(p))))};
const db={doc:p=>({get:async()=>snapDoc(p),set:async d=>{store[p]=JSON.parse(JSON.stringify(d));persist();window.__writes.push(p);setTimeout(()=>fire(p),5)},
  delete:async()=>{delete store[p];persist();setTimeout(()=>fire(p),5)},onSnapshot:(cb)=>{(docL[p]=docL[p]||[]).push(cb);setTimeout(()=>cb(snapDoc(p)),10);return ()=>{}}}),
  collection:c=>({onSnapshot:(cb)=>{(colL[c]=colL[c]||[]).push(cb);setTimeout(()=>cb(snapCol(c)),10);return ()=>{}}})};
const user={id:async()=>"u1",me:async()=>({name:"Tester"}),can:async()=>true};
window.claude={use:async n=>n==="db"?db:n==="user"?user:null,signOut:()=>{}};
window.__store=()=>store;})();
