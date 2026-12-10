// Set metrics, gyms, exercise history, food totals, trends, schedule
import {S} from "../core/state.js";
import {clone,dateObj,esc,fmtDate,isoDate,sid,today,wtxt} from "../core/util.js";
import {lastTrained,muscleOf} from "./plan.js";
import {savePlan,todaysSessions,writeSession} from "./log.js";
import {logPlanChange} from "./targets.js";
import {workWeightMatch} from "./target-parse.js";

/* ---------- metrics ---------- */
function work(sets){return (sets||[]).filter(s=>!s.wu)}
function e1rm(s){return s.w>0?s.w*(1+s.r/30):0}
function metric(sets){const ws=work(sets);if(!ws.length)return null;if(ws.every(s=>!s.w))return {kind:"reps",v:Math.max(...ws.map(s=>s.r))};return {kind:"e1rm",v:Math.max(...ws.map(e1rm))}}
function setsTxt(sets){const out=[];let cur=null;
  for(const s of sets){const w=wtxt(s.w)+(s.wu?" wu":"");if(cur&&cur.w===w){cur.r.push(s.r)}else{cur={w,r:[s.r]};out.push(cur)}}
  return out.map(g=>g.w+(g.w==="BW"?" × ":" kg × ")+g.r.join("/")).join(", ")}
/* ---------- gyms: free weights share one history; machines have their own weights per gym ---------- */
/* default gyms for anyone who hasn't edited the list; the user's own list and main gym live in the plan (plan.gyms, plan.mainGym) */
const GYMS=["Lemon Skanstes","Lemon Imanta","KGR gym"];const DEFAULT_MAIN_GYM="Lemon Skanstes";
function gymList(){return (S.plan&&Array.isArray(S.plan.gyms)&&S.plan.gyms.length?S.plan.gyms:GYMS)}
/* main gym: its machine weights are the exercise's plain target, and old sessions saved without a gym belong to it */
function mainGym(){const p=S.plan||{};if(p.mainGym)return p.mainGym;const L=gymList();return L.includes(DEFAULT_MAIN_GYM)?DEFAULT_MAIN_GYM:(L[0]||DEFAULT_MAIN_GYM)}
function selGym(){return S.gym&&gymList().includes(S.gym)?S.gym:mainGym()}
function gymName(v){return String(v||"").replace(/\s+/g," ").trim().slice(0,40)}
function gymSetup(){S.plan=S.plan||{days:{}};const p=S.plan;const m=mainGym();p.gyms=[...gymList()];if(!p.gyms.includes(m))p.gyms.unshift(m);p.mainGym=m;return p}
function addGym(v){const n=gymName(v);if(!n)return "Type a gym name";if(gymList().some(g=>g.toLowerCase()===n.toLowerCase()))return n+" is already in your list";
  const p=gymSetup();p.gyms.push(n);logPlanChange("Gym added: "+n);savePlan();return ""}
/* rename everywhere the name is stored: the list, past and current sessions, and per-gym machine weights */
function renameGym(from,v){const n=gymName(v);if(!n)return "Type a gym name";if(n===from)return "";if(gymList().some(g=>g!==from&&g.toLowerCase()===n.toLowerCase()))return n+" is already in your list";
  const p=gymSetup();p.gyms=p.gyms.map(g=>g===from?n:g);if(p.mainGym===from)p.mainGym=n;
  for(const d of Object.keys(p.days||{}))for(const ex of (p.days[d]||[])){const gt=ex&&ex.gymTargets;if(gt&&Object.prototype.hasOwnProperty.call(gt,from)){if(!gt[n])gt[n]=gt[from];delete gt[from]}}
  for(const w of Object.values(S.workouts||{}))if(w&&w.gym===from){const c=clone(w);c.gym=n;writeSession(c)}
  if(S.gym===from){S.gym=n;try{localStorage.setItem("iq_gym",n)}catch(_){}}
  logPlanChange(`Gym renamed: ${from} → ${n}`);savePlan();return ""}
/* removing only hides the gym from the pickers; its sessions and machine weights are kept, so adding the name again restores them */
function removeGym(g){if(g===mainGym())return "Your main gym can't be removed. Rename it instead";const p=gymSetup();if(!p.gyms.includes(g))return "";
  p.gyms=p.gyms.filter(x=>x!==g);if(S.gym===g){S.gym=p.mainGym;try{localStorage.setItem("iq_gym",S.gym)}catch(_){}}
  logPlanChange("Gym removed: "+g);savePlan();return ""}
/* picker options: the list, plus the session's own gym if it was removed from the list since */
function gymOpts(sel){const L=[...gymList()];if(sel&&!L.includes(sel))L.push(sel);return L.map(g=>`<option ${g===sel?"selected":""}>${esc(g)}</option>`).join("")}
function gymManager(){const m=mainGym();return `<details class="small" id="gym-mgr" ${S.gymMgrOpen?"open":""}><summary class="muted" style="cursor:pointer">Manage gyms</summary>
  <div style="margin-top:8px;display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:6px;align-items:center;text-align:left">${gymList().map((g,i)=>`<input type="text" maxlength="40" value="${esc(g)}" data-gym-name="${i}" aria-label="Gym name" style="width:100%;min-width:0;box-sizing:border-box">
    <button class="btn small alt" data-gym-rename="${i}">RENAME</button>${g===m?`<span class="small muted" style="text-align:center">MAIN</span>`:`<button class="btn small alt" data-gym-remove="${i}">REMOVE</button>`}`).join("")}
  <input type="text" maxlength="40" id="gym-new" placeholder="New gym name" aria-label="New gym name" style="width:100%;min-width:0;box-sizing:border-box"><button class="btn small" id="gym-add" style="grid-column:span 2">ADD</button>
  <span class="small muted" style="grid-column:1/-1">Machines keep their own weight per gym. Renaming updates past workouts too; removing a gym keeps its history.</span></div></details>`}
function curGym(){if(S._gymFor&&S._gymFor.gym)return S._gymFor.gym;if(S._inCurGym)return selGym();S._inCurGym=true;try{const s=S.workouts&&S.day?S.workouts[sid(S.date,S.day)]:null;if(s&&s.gym)return s.gym}catch(_){}finally{S._inCurGym=false}return selGym()}
function isMachine(k){return !/barbell|bench press|squat|deadlift|romanian|\bdb\b|dumbbell|\(kg each\)|pull-?up|chin-?up|\bdips?\b|bodyweight|treadmill|walk/i.test(String(k||""))}
function gymT(p,k,g,raw){k=k||p.key;g=g||curGym();const r0=gymTraw(p,k,g);return raw||!r0||!isMachine(k)||/^First time/.test(r0)?r0:gymAdj(r0,k,g)}
function gymTraw(p,k,g){if(!isMachine(k)||g===mainGym())return p.target||"";const gt=p.gymTargets&&p.gymTargets[g];if(gt)return gt;
  return p.target?`First time at ${g}: find your working weight on set 1 (about 2 reps in reserve), then do the planned sets. It is saved as this gym's weight.`:""}
function setT(p,k,g,val){if(!isMachine(k)||g===mainGym()){p.target=val;return}p.gymTargets=p.gymTargets||{};p.gymTargets[g]=val}
/* coming back to a gym: scale its machine weight by how much stronger he got on that exercise at his other gyms since he was last here */
function gymAdj(raw,k,g){try{const mine=history(k,g);if(!mine.length)return raw;const lastHere=mine[mine.length-1].date;let best=1,from="";
  for(const og of gymList()){if(og===g)continue;const h=history(k,og);const after=h.filter(r=>r.date>lastHere);if(!after.length)continue;const before=h.filter(r=>r.date<=lastHere);const ref=before.length?before[before.length-1]:after[0];
    const m0=metric(ref.sets),m1=metric(after[after.length-1].sets);if(!m0||!m1||m0.kind!=="e1rm"||m1.kind!=="e1rm"||!(m0.v>0))continue;const r=m1.v/m0.v;if(r>best){best=r;from=og}}
  if(best<1.025)return raw;const m=workWeightMatch(raw);if(!m)return raw;const w0=m.w;const w1=Math.round(w0*best/2.5)*2.5;if(!(w1>w0))return raw;
  return String(raw).slice(0,m.index)+wtxt(w1)+" kg"+String(raw).slice(m.index+m.length)+` (adjusted from ${wtxt(w0)} kg: about ${Math.round((best-1)*100)}% stronger on it at ${from} since you were here on ${fmtDate(lastHere)})`}catch(_){return raw}}
function bumpT(t,inc){t=String(t);const m=workWeightMatch(t);return m?t.slice(0,m.index)+wtxt(Math.round((m.w+inc)*100)/100)+" kg"+t.slice(m.index+m.length):t}
function history(key,gym){const g=gym||(isMachine(key)?curGym():null);const rows=[];for(const w of Object.values(S.workouts)){if(g&&(w.gym||mainGym())!==g)continue;const ex=(w.exercises||[]).find(e=>e.key===key);if(ex&&ex.sets&&ex.sets.length)rows.push({date:w.date,day:w.day,sets:ex.sets,note:ex.note})}
  rows.sort((a,b)=>a.date<b.date?-1:1);return rows}
function allKeys(){const m={};for(const w of Object.values(S.workouts))for(const e of (w.exercises||[]))if(e.sets&&e.sets.length){if(!m[e.key]||m[e.key]<w.date)m[e.key]=w.date}return m}
function lastBefore(key,date){const h=history(key).filter(r=>r.date<date);return h[h.length-1]||null}
function bestMetric(key,before){let b=null;for(const r of history(key)){if(before&&r.date>=before)continue;const m=metric(r.sets);if(m&&(!b||m.v>b.v))b=m}return b}
function cmp(a,b){if(!a||!b||a.kind!==b.kind)return null;const d=a.v-b.v;return {d,dir:Math.abs(d)<0.05?"flat":d>0?"up":"down"}}
function badgeFor(c,kind){if(!c)return "";return `<span class="badge b-${c.dir}">${c.dir==="up"?"▲":c.dir==="down"?"▼":"="}${c.dir==="flat"?"":" "+(c.d>0?"+":"")+(kind==="reps"?c.d:c.d.toFixed(1))}</span>`}
function countPlant(){return !!(S.profile&&S.profile.countPlant)}
function foodTotals(m){const items=(m&&m.items)||[];const cp=countPlant();
  return {sf:items.reduce((a,i)=>a+(+i.sf||0),0),sfMissing:items.filter(i=>i.sf==null&&(+i.kcal||0)>0).length,kcal:items.reduce((a,i)=>a+(+i.kcal||0),0),prot:items.filter(i=>cp||!i.plant).reduce((a,i)=>a+(+i.protein||0),0),plant:cp?0:items.filter(i=>i.plant).reduce((a,i)=>a+(+i.protein||0),0)}}
function weekStart(d){const x=dateObj(d);const wd=(x.getDay()+6)%7;x.setDate(x.getDate()-wd);return isoDate(x)}
function weekVolume(){const ws=weekStart(today());const v={};
  for(const w of Object.values(S.workouts)){if(w.date<ws||w.date>today())continue;for(const e of (w.exercises||[])){const n=work(e.sets).length;if(!n)continue;const m=muscleOf(e.key);v[m]=(v[m]||0)+n}}return v}
function trend(){const rows=Object.values(S.body).filter(b=>b.weight).sort((a,b)=>a.date<b.date?-1:1);if(!rows.length)return null;
  let t=+rows[0].weight,prev=rows[0].date;const series=[{date:prev,t}];
  for(const r of rows.slice(1)){const g=Math.max(1,(dateObj(r.date)-dateObj(prev))/864e5);const a=1-Math.pow(0.9,g);t+=a*(+r.weight-t);prev=r.date;series.push({date:r.date,t})}
  const now=series[series.length-1];const wk=series.filter(s=>(dateObj(now.date)-dateObj(s.date))/864e5>=6).pop();
  return {t:now.t,series,rate:wk?(now.t-wk.t)/((dateObj(now.date)-dateObj(wk.date))/864e5)*7:null,last:+rows[rows.length-1].weight}}
function streak(){const target=(S.profile&&S.profile.daysPerWeek)||3;const byWeek={};
  for(const w of Object.values(S.workouts))if((w.exercises||[]).some(e=>work(e.sets).length)){const k=weekStart(w.date);byWeek[k]=(byWeek[k]||0)+1}
  const cur=weekStart(today());let n=0;const d=dateObj(cur);d.setDate(d.getDate()-7);
  while((byWeek[isoDate(d)]||0)>=target){n++;d.setDate(d.getDate()-7)}
  const thisWeek=byWeek[cur]||0;if(thisWeek>=target)n++;return {weeks:n,thisWeek,target}}

/* ---------- schedule ---------- */
const WD=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
function perWeek(sc){if(!sc)return 4;return sc.type==="weekly"?Math.max(1,(sc.days||[]).length):Math.max(1,Math.round(7*sc.on/(sc.on+sc.off)))}
function schedLabel(sc){if(!sc)return "not set";return sc.type==="weekly"?(sc.days||[]).slice().sort().map(i=>WD[i]).join(", "):`${sc.on} on / ${sc.off} off`}
function todayPlan(){const sc=S.profile&&S.profile.schedule;const t=today();
  if(todaysSessions(t).some(w=>(w.exercises||[]).some(e=>e.sets&&e.sets.length)))return {rest:false,done:true};
  if(!sc)return {rest:false};
  if(sc.type==="weekly"){const wd=(dateObj(t).getDay()+6)%7;return {rest:!(sc.days||[]).includes(wd)}}
  const last=lastTrained();if(!last)return {rest:false};
  const d=Math.round((dateObj(t)-dateObj(last.date))/864e5);
  const dates=new Set(Object.values(S.workouts).filter(w=>(w.exercises||[]).some(e=>e.sets&&e.sets.length)).map(w=>w.date));
  let k=0;const x=dateObj(last.date);while(dates.has(isoDate(x))){k++;x.setDate(x.getDate()-1)}
  if(k>=sc.on&&d<=sc.off)return {rest:true};return {rest:false}}

export {WD,addGym,allKeys,badgeFor,bestMetric,cmp,countPlant,curGym,e1rm,foodTotals,gymList,gymManager,gymName,gymOpts,gymT,history,isMachine,lastBefore,mainGym,metric,perWeek,removeGym,renameGym,schedLabel,selGym,setT,setsTxt,streak,todayPlan,trend,weekVolume,work};
