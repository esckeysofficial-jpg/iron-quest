// Boot: connect window.claude, subscribe to data, hot reload
import "./game/plan.js";
import "./game/stats.js";
import "./game/xp.js";
import "./game/sprites.js";
import "./core/sync.js";
import "./game/log.js";
import "./views/rest-timer.js";
import "./game/plan-builder.js";
import "./game/celebrate.js";
import "./views/checkin.js";
import "./views/register.js";
import "./game/bosses.js";
import "./views/backup.js";
import "./views/hero.js";
import "./views/train.js";
import "./views/progress.js";
import "./views/food.js";
import "./views/recipes.js";
import "./views/gym-ask.js";
import "./views/bind.js";
import "./coach/prompt.js";
import {$,AI,S} from "./core/state.js";
import {P,clone,sid,today} from "./core/util.js";
import {render,renderSoft} from "./views/render.js";
import {queueCatchUp} from "./game/targets.js";
import {publishSoon,subscribe,useRoom} from "./social/crew.js";
import "./views/crew.js";
import {applyCoachMode,coachChrome,renderMsgs} from "./coach/chat.js";

/* ---------- boot ---------- */
async function boot(){
  render();
  const c=window.claude;
  if(!c||!c.use){S.loaded=true;$("sync").textContent="Offline";AI.state="off";render();return}
  c.use("sample").then(async fn=>{if(!fn){AI.state="off";coachChrome();return}
    AI.fn=fn;AI.state="on";applyCoachMode();try{const l=await fn.limits();AI.images=!!l.images;AI.maxImages=(l.images&&+l.images.maxCount)||5;AI.tools=l.tools?l.tools.maxCount:0}catch(e){}
    if(S.profile===null||S.editing)render();else coachChrome();renderMsgs()});
  const [db,user]=await Promise.all([c.use("db"),c.use("user")]);
  const uid=user?await user.id():null;
  S.loaded=true;
  if(!db||!uid){$("sync").textContent=db?"Not signed in":"Offline";render();return}
  S.db=db;S.uid=uid;$("sync").textContent="Synced";render();
  try{const me=await user.me();S.who=(me&&me.name)||"";}catch(e){}
  try{S.owner=await user.isOwner()}catch(e){}
  try{const cw=await user.can("data.write");if(cw===false)S.writeDenied=true}catch(e){}
  // Ask the server first, so a new phone/browser never mistakes "not loaded yet" for "no player"
  let first=null;for(let i=0;i<3&&!first;i++){try{first=await db.doc(P("profile")).get()}catch(e){await new Promise(r=>setTimeout(r,800))}}
  if(first){S.profile=first.exists?clone(first.data()):null;applyCoachMode();render()}
  db.doc(P("profile")).onSnapshot(d=>{if(!d.exists&&(d.metadata&&d.metadata.fromCache))return;if(!d.exists&&S.profile&&!first)return;S.profile=d.exists?clone(d.data()):null;applyCoachMode();renderSoft();renderMsgs()},()=>{});
  db.doc(P("plan")).onSnapshot(d=>{if(d.exists)S.plan=clone(d.data());S.got.plan=true;publishSoon();queueCatchUp();renderSoft()},()=>{});
  /* A snapshot can arrive with an older copy of a doc we just changed (its write is still in flight). Keep our newer local copy for 2 min, or a set logged in between gets lost. */
  const coll=name=>db.collection(P("log/"+name)).onSnapshot(snap=>{const o={};const prev=S[name]||{};const now=Date.now();const fresh=L=>L&&L.lt&&now-L.lt<120000;snap.docs.forEach(d=>{const inc=clone(d.data());const L=prev[d.id];o[d.id]=L&&L.lt&&L.lt>(inc.lt||0)?L:inc});for(const id of Object.keys(prev))if(!(id in o)&&fresh(prev[id]))o[id]=prev[id];S[name]=o;S.got[name]=true;publishSoon();if(name==="workouts")queueCatchUp();if(name==="briefings")try{renderMsgs()}catch(_){};renderSoft()},()=>{});
  coll("workouts");coll("meals");coll("body");coll("briefings");
  db.doc(P("memory")).onSnapshot(d=>{S.memory=d.exists?String(d.data().text||""):"";},()=>{});
  db.doc(P("shop")).onSnapshot(d=>{S.shop=d.exists?clone(d.data()):null;S.got.shop=true;publishSoon();renderSoft()},()=>{});
  c.use("room").then(useRoom).catch(()=>{});
  db.doc(P("social")).onSnapshot(d=>{if(!d.exists&&d.metadata&&d.metadata.fromCache)return;S.social=d.exists?clone(d.data()):null;S.got.social=true;subscribe();renderSoft()},()=>{});
  db.doc(P("supps")).onSnapshot(d=>{S.supps=d.exists&&Array.isArray(d.data().list)?clone(d.data().list):[];renderSoft()},()=>{});
  db.doc(P("recipes")).onSnapshot(d=>{S.recipes=d.exists&&Array.isArray(d.data().list)?clone(d.data().list):[];renderSoft()},()=>{});
  db.doc(P("templates")).onSnapshot(d=>{S.templates=d.exists&&Array.isArray(d.data().list)?clone(d.data().list):[];renderSoft()},()=>{});
  db.doc(P("log/chats/"+today())).onSnapshot(d=>{if(AI.busy)return;const m=d.exists?(d.data().msgs||[]):[];if(m.length>=S.chat.filter(x=>!x.live&&!x.local).length){S.chat=m.map(x=>({r:x.r,t:x.t}));renderMsgs()}},()=>{});
}
/* keep my place when the app updates itself in the background */
const HOT_KEYS=["tab","date","day","active","draft","draftSid","today0","foodDate","progKey","showMenu","attrEdit","shopSlot","shopPick","foodView","recOpen","recK","crewView","crewGym","crewBoard","crewScope","crewOpen","crewDraft","crewPlan"];
try{window.claude?.hot?.snapshot?.(()=>{const o={};for(const k of HOT_KEYS)o[k]=S[k];return {S:o,report:S.report?{id:S.report.id}:null}})}catch(e){}
/* the app left open overnight (or restored by a code update) moves to the new day, unless a workout from the old day is still open or an older date was picked on purpose */
function rollDay(){const t=today(),old=S.today0||t;S.today0=t;if(old===t)return false;let ch=false;
  const open=S.day&&S.workouts[sid(S.date,S.day)]&&!S.workouts[sid(S.date,S.day)].finished;
  if(S.date===old&&!open){S.date=t;S.day=null;S.active=null;S.viewPast=false;ch=true}
  if(S.foodDate===old){S.foodDate=t;ch=true}return ch}
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&rollDay())render()});setInterval(()=>{if(rollDay())render()},60000);
function start(data){try{if(data&&data.S)for(const k of HOT_KEYS)if(k in data.S)S[k]=data.S[k];if(data&&data.report)S.report={id:data.report.id,ai:null,running:false}}catch(e){}rollDay();boot()}
if(window.claude?.hot?.ready)window.claude.hot.ready(start);else start(window.claude?.hot?.data??{});
