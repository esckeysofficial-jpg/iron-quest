// The public website's stand-in for window.claude: the same db and user objects, backed by Firebase.
// The app in js/ doesn't know the difference. Bundled by web/build.mjs into platform.js, loaded before js/main.js.
import {initializeApp} from "firebase/app";
import {getAuth,onAuthStateChanged,signOut,connectAuthEmulator} from "firebase/auth";
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,connectFirestoreEmulator,collection,deleteDoc,doc,documentId,getDoc,getDocs,limit,onSnapshot,orderBy,query,serverTimestamp,setDoc,updateDoc,where} from "firebase/firestore";
import {getDatabase,connectDatabaseEmulator,onDisconnect,onValue,ref,remove,serverTimestamp as rtNow,set as rtSet} from "firebase/database";
import {MAX_LOADED,batches,decode,encode,isShared} from "./paths.js";
import {accountScreens} from "./account.js";

const PRIVATE_DOCS=["profile","plan","memory","shop","social","supps","recipes","templates","account"];
const PRIVATE_LOGS=["workouts","meals","body","briefings","chats"];
const ACK_MS=8000;

const later=()=>{let ok;const p=new Promise(r=>ok=r);p.ok=ok;return p};
const signedIn=later();

/* Firebase Hosting serves the project's own settings here, so no keys are kept in the repository */
const ready=(async()=>{
  const cfg=await (await fetch("/__/firebase/init.json")).json(),emu=cfg.emulators;
  const app=initializeApp(cfg),auth=getAuth(app);
  const fs=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
  const rt=cfg.databaseURL?getDatabase(app):null;
  if(emu){connectAuthEmulator(auth,`http://127.0.0.1:${emu.auth}`,{disableWarnings:true});connectFirestoreEmulator(fs,"127.0.0.1",emu.firestore);if(rt)connectDatabaseEmulator(rt,"127.0.0.1",emu.database)}
  return {auth,fs,rt}})();
ready.catch(()=>{document.getElementById("sync").textContent="Can't connect. Reload to try again."});

const uid=()=>signedIn.then(u=>u.uid);
const snap=d=>{const raw=d.exists()?d.data():null;return {id:d.id,exists:!!raw,data:()=>raw?decode(raw):undefined,metadata:{fromCache:d.metadata.fromCache}}};
const fail=e=>{throw {code:e.code==="permission-denied"||e.code==="invalid-argument"?"invalid_argument":e.code||"unavailable",message:e.message}};
/* A write is stored on the device at once and sent when there is a connection (common in gym basements), so a slow answer is not a failure */
const settle=p=>Promise.race([p,new Promise(r=>setTimeout(r,navigator.onLine?ACK_MS:300))]);

function docRef(fs,path){return {
  get:async()=>snap(await getDoc(doc(fs,path)).catch(fail)),
  set:async data=>{const shared=isShared(path),body={...encode(path,data),at:serverTimestamp()};
    if(path.startsWith("crew/"))world.gyms(body.g);
    try{await settle(setDoc(doc(fs,path),body))}catch(e){if(shared&&e.code==="permission-denied"){notice("Your player card couldn't be shared. Your training is still saved.");return}fail(e)}},
  delete:async()=>{await settle(deleteDoc(doc(fs,path))).catch(fail)},
  onSnapshot:(cb,err)=>onSnapshot(doc(fs,path),{includeMetadataChanges:false},d=>cb(snap(d)),e=>err&&err(e))}}

/* ---------- the shared world ----------
   The app asks for "everyone". Here that becomes a few capped queries merged into one list: the players active most recently,
   everyone at my gyms, whoever did something towards me, and the people behind those actions. */
const world={fs:null,me:null,mine:"",wanted:null,subs:{crew:null,crewacts:null},
  gyms(g){const k=JSON.stringify(g||[]);if(k!==this.mine){this.mine=k;if(this.subs.crew)this.subs.crew.regym()}}};
function shared(name,cb,err){const {fs,me}=world,col=collection(fs,name),parts=new Map(),stops=new Map();let timer=null,dead=false;
  const emit=()=>{if(dead||!parts.has("recent")||!parts.has("me"))return;clearTimeout(timer);timer=setTimeout(()=>{const all=new Map();let cached=false;for(const p of parts.values()){cached=cached||p.cached;for(const [id,d] of p.docs)all.set(id,d)}
      cb({docs:[...all].map(([id,d])=>({id,data:()=>decode(d)})),metadata:{fromCache:cached}});
      if(name==="crewacts"){const ids=new Set(),my=all.has(me)?decode(all.get(me)):{},lead=String((my.raid||{}).k||"").split("|")[0];
        /* everyone linked to me, and everyone in my raid group, gets loaded even if they were last here long ago */
        for(const [id,d] of all){const to=d.to||[];if(id===me||id===lead)to.forEach(x=>ids.add(x));if(to.includes(me)||(lead&&(id===lead||to.includes(lead))))ids.add(id)}
        party(lead);if(world.subs.crew)world.subs.crew.need(ids);else world.wanted=ids}},60)};
  const watch=(key,q)=>{const stop=stops.get(key);if(stop)stop();
    stops.set(key,onSnapshot(q,s=>{parts.set(key,{cached:s.metadata.fromCache,docs:s.docs.map(d=>[d.id,d.data({serverTimestamps:"estimate"})])});emit()},e=>err&&err(e)))};
  const drop=key=>{if(stops.has(key)){stops.get(key)();stops.delete(key);parts.delete(key)}};
  const newest=[orderBy("at","desc"),limit(MAX_LOADED)];
  watch("recent",query(col,...newest));
  watch("me",query(col,where(documentId(),"==",me),limit(1)));
  if(name==="crewacts")watch("tome",query(col,where("to","array-contains",me),...newest));
  let led="";const party=lead=>{if(lead===led)return;led=lead;if(lead&&lead!==me){watch("lead",query(col,where(documentId(),"==",lead),limit(1)));watch("party",query(col,where("to","array-contains",lead),...newest))}else{drop("lead");drop("party")}};
  let needed="";
  const self={regym(){const g=JSON.parse(world.mine||"[]");if(g.length)watch("gyms",query(col,where("g","array-contains-any",g),...newest));else{drop("gyms");emit()}},
    need(ids){const list=[...ids].filter(x=>x!==me&&/^[\w-]{1,128}$/.test(x)).sort().slice(0,3*30),k=list.join();if(k===needed)return;needed=k;const b=batches(list);
      for(let i=0;i<3;i++)b[i]?watch("need"+i,query(col,where(documentId(),"in",b[i]),limit(30))):drop("need"+i)}};
  world.subs[name]=self;if(name==="crew"){if(world.mine)self.regym();if(world.wanted)self.need(world.wanted)}
  return ()=>{dead=true;clearTimeout(timer);for(const s of stops.values())s();world.subs[name]=null}}

/* ---------- the live room: who has the app open, where they walk, their emotes ----------
   A small separate channel (Realtime Database). Each open tab has its own entry, which the server removes when the tab closes or loses its connection. */
const TOUCH_MS=600;
const room=(async()=>{const {fs,rt}=await ready;if(!rt)return null;const me=await uid(),tab=Math.random().toString(36).slice(2,12),mine=ref(rt,`online/${me}/${tab}`);
  let state={},linked=false,timer=null,inside=false;
  const push=()=>{timer=null;if(!linked)return;if(!state.on)return remove(mine);return onDisconnect(mine).remove().then(()=>rtSet(mine,{t:rtNow(),...(state.p?{p:state.p}:{}),...(state.e?{e:state.e}:{})}))};
  /* quick taps are sent as one update */
  const soon=()=>{if(!timer)timer=setTimeout(()=>{const r=push();if(r)r.catch(()=>{})},inside?TOUCH_MS:0)};
  onValue(ref(rt,".info/connected"),s=>{linked=!!s.val();if(linked&&state.on)soon()});
  return {presence:async patch=>{state={...state,...patch};for(const k in state)if(state[k]===null)delete state[k];
      /* entering moves my card to the front of "recently active", so whoever is online gets loaded first */
      if(state.on&&!inside)updateDoc(doc(fs,"crew",me),{at:serverTimestamp()}).catch(()=>{});
      soon();inside=!!state.on;if(!inside){clearTimeout(timer);timer=null;const r=push();if(r)await r}},
    onPeers:(cb,err)=>onValue(ref(rt,"online"),s=>{const peers=[];for(const [by,tabs] of Object.entries(s.val()||{}))for(const [id,v] of Object.entries(tabs||{}))peers.push({peer:id,by,isMe:by===me,sameTab:id===tab,kind:"viewer",guest:false,presence:{on:1,p:v.p||null,e:v.e||null},updatedAt:+v.t||0});cb({peers})},e=>err&&err(e))}})();
room.catch(()=>{});
const leaveRoom=()=>room.then(r=>r&&r.presence({on:null,p:null,e:null})).catch(()=>{});

/* ---------- pieces the app asks for ---------- */
const db=(async()=>{const {fs}=await ready;const me=await uid();world.fs=fs;world.me=me;
  return {doc:p=>docRef(fs,p),collection:p=>({onSnapshot:(cb,err)=>isShared(p)?shared(p,cb,err):onSnapshot(collection(fs,p),s=>cb({docs:s.docs.map(d=>({id:d.id,data:()=>decode(d.data())})),metadata:{fromCache:s.metadata.fromCache}}),e=>err&&err(e))})}})();
const user={id:uid,me:async()=>({name:""}),can:async()=>true};
const downloads={save:async({filename,data})=>{const a=document.createElement("a");a.href=URL.createObjectURL(data);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)}};
/* a report goes to a list only the site owner can open */
async function report(target,why){const {fs}=await ready;const me=await uid();await setDoc(doc(fs,"reports",me+"_"+target),{by:me,about:target,why:String(why).slice(0,300),at:serverTimestamp()}).catch(fail)}

async function wipe(fs,me){const base="data/users/"+me+"/";await leaveRoom();
  await Promise.all([deleteDoc(doc(fs,"crew",me)),deleteDoc(doc(fs,"crewacts",me))]);
  for(const c of PRIVATE_LOGS){const all=await getDocs(collection(fs,base+"log/"+c));await Promise.all(all.docs.map(d=>deleteDoc(d.ref)))}
  await Promise.all(PRIVATE_DOCS.map(d=>deleteDoc(doc(fs,base+d))))}

function notice(t){let el=document.getElementById("site-note");if(!el){el=document.createElement("div");el.id="site-note";el.className="banner";el.setAttribute("role","status");document.querySelector("main").prepend(el)}el.textContent=t}

const screens=ready.then(({auth,fs})=>accountScreens({auth,
  account:{get:async id=>(await getDoc(doc(fs,"data/users/"+id+"/account"))).exists(),accept:id=>setDoc(doc(fs,"data/users/"+id+"/account"),{j:JSON.stringify({age16:true,terms:"2026-12",date:new Date().toISOString()}),at:serverTimestamp()})},
  wipe:id=>wipe(fs,id),done:u=>signedIn.ok(u)}));
ready.then(async({auth})=>{const s=await screens;let first=true;onAuthStateChanged(auth,u=>{if(first||!u){if(!first&&!u){location.reload();return}first=false;s.start(u)}})}).catch(()=>{});

window.claude={use:async n=>({db:()=>db,user:()=>user,room:()=>room,downloads:()=>downloads}[n]||(()=>null))(),
  signOut:async()=>{await leaveRoom();const {auth}=await ready;await signOut(auth)}};
window.iqSite={report,deleteAccount:async()=>(await screens).deleteAccount()};
