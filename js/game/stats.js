// Set metrics, gyms, exercise history, food totals, trends, schedule
import {S} from "../core/state.js";
import {dateObj,fmtDate,isoDate,sid,today,wtxt} from "../core/util.js";
import {lastTrained,muscleOf} from "./plan.js";
import {todaysSessions} from "./log.js";

/* ---------- metrics ---------- */
function work(sets){return (sets||[]).filter(s=>!s.wu)}
function e1rm(s){return s.w>0?s.w*(1+s.r/30):0}
function metric(sets){const ws=work(sets);if(!ws.length)return null;if(ws.every(s=>!s.w))return {kind:"reps",v:Math.max(...ws.map(s=>s.r))};return {kind:"e1rm",v:Math.max(...ws.map(e1rm))}}
function setsTxt(sets){const out=[];let cur=null;
  for(const s of sets){const w=wtxt(s.w)+(s.wu?" wu":"");if(cur&&cur.w===w){cur.r.push(s.r)}else{cur={w,r:[s.r]};out.push(cur)}}
  return out.map(g=>g.w+(g.w==="BW"?" × ":" kg × ")+g.r.join("/")).join(", ")}
/* ---------- gyms: free weights share one history; machines have their own weights per gym ---------- */
const GYMS=["Lemon Skanstes","Lemon Imanta","KGR gym"];const BASE_GYM="Lemon Skanstes";
function gymList(){return (S.plan&&Array.isArray(S.plan.gyms)&&S.plan.gyms.length?S.plan.gyms:GYMS)}
function curGym(){if(S._gymFor&&S._gymFor.gym)return S._gymFor.gym;if(S._inCurGym)return S.gym||BASE_GYM;S._inCurGym=true;try{const s=S.workouts&&S.day?S.workouts[sid(S.date,S.day)]:null;if(s&&s.gym)return s.gym}catch(_){}finally{S._inCurGym=false}return S.gym||BASE_GYM}
function isMachine(k){return !/barbell|bench press|squat|deadlift|romanian|\bdb\b|dumbbell|\(kg each\)|pull-?up|chin-?up|\bdips?\b|bodyweight|treadmill|walk/i.test(String(k||""))}
function gymT(p,k,g,raw){k=k||p.key;g=g||curGym();const r0=gymTraw(p,k,g);return raw||!r0||!isMachine(k)||/^First time/.test(r0)?r0:gymAdj(r0,k,g)}
function gymTraw(p,k,g){if(!isMachine(k)||g===BASE_GYM)return p.target||"";const gt=p.gymTargets&&p.gymTargets[g];if(gt)return gt;
  return p.target?`First time at ${g}: find your working weight on set 1 (about 2 reps in reserve), then do the planned sets. It is saved as this gym's weight.`:""}
function setT(p,k,g,val){if(!isMachine(k)||g===BASE_GYM){p.target=val;return}p.gymTargets=p.gymTargets||{};p.gymTargets[g]=val}
/* coming back to a gym: scale its machine weight by how much stronger he got on that exercise at his other gyms since he was last here */
function gymAdj(raw,k,g){try{const mine=history(k,g);if(!mine.length)return raw;const lastHere=mine[mine.length-1].date;let best=1,from="";
  for(const og of gymList()){if(og===g)continue;const h=history(k,og);const after=h.filter(r=>r.date>lastHere);if(!after.length)continue;const before=h.filter(r=>r.date<=lastHere);const ref=before.length?before[before.length-1]:after[0];
    const m0=metric(ref.sets),m1=metric(after[after.length-1].sets);if(!m0||!m1||m0.kind!=="e1rm"||m1.kind!=="e1rm"||!(m0.v>0))continue;const r=m1.v/m0.v;if(r>best){best=r;from=og}}
  if(best<1.025)return raw;const m=String(raw).match(/(\d+(?:[.,]\d+)?)\s*kg/i);if(!m)return raw;const w0=+m[1].replace(",",".");const w1=Math.round(w0*best/2.5)*2.5;if(!(w1>w0))return raw;
  return String(raw).replace(m[0],wtxt(w1)+" kg")+` (adjusted from ${wtxt(w0)} kg: about ${Math.round((best-1)*100)}% stronger on it at ${from} since you were here on ${fmtDate(lastHere)})`}catch(_){return raw}}
function bumpT(t,inc){return String(t).replace(/(\d+(?:[.,]\d+)?)(\s*kg)/i,(m,n,u)=>wtxt(Math.round((+String(n).replace(",",".")+inc)*100)/100)+u)}
function history(key,gym){const g=gym||(isMachine(key)?curGym():null);const rows=[];for(const w of Object.values(S.workouts)){if(g&&(w.gym||BASE_GYM)!==g)continue;const ex=(w.exercises||[]).find(e=>e.key===key);if(ex&&ex.sets&&ex.sets.length)rows.push({date:w.date,day:w.day,sets:ex.sets,note:ex.note})}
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

export {BASE_GYM,WD,allKeys,badgeFor,bestMetric,cmp,countPlant,curGym,e1rm,foodTotals,gymList,gymT,history,isMachine,lastBefore,metric,perWeek,schedLabel,setT,setsTxt,streak,todayPlan,trend,weekVolume,work};
