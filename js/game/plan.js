// Plan days, muscle groups, rest times, plates
import {S} from "../core/state.js";
import {session} from "./log.js";

/* ---------- plan / days ---------- */
function dayList(){const p=S.plan||{};return (p.dayOrder&&p.dayOrder.length?p.dayOrder:Object.keys(p.days||{}))}
function planList(day){return (S.plan&&S.plan.days&&S.plan.days[day||S.day])||[]}
/* each gym has its own exercise list: an entry with gyms:[...] is done only at those gyms; no gyms field = every gym */
function atGym(p,g){return !p||!Array.isArray(p.gyms)||!p.gyms.length||!g||p.gyms.includes(g)}
function gymPlan(day,g){return planList(day).filter(p=>atGym(p,g))}
function normDay(s){
  s=String(s||"").toLowerCase().replace(/\b(start|day|workout|training)\b/g,"").replace(/\s+/g," ").trim();if(!s)return null;
  const L=dayList();const ex=L.find(d=>d.toLowerCase()===s);if(ex)return ex;
  const c=L.filter(d=>{const dl=d.toLowerCase();return dl.startsWith(s)||(s.length>=3&&s.startsWith(dl))||(dl.endsWith("s")&&dl.slice(0,-1)===s)});
  if(!c.length)return null;const nd=nextDay();return c.includes(nd)?nd:c[0]}
function lastTrained(){return Object.values(S.workouts).filter(w=>(w.exercises||[]).some(e=>e.sets&&e.sets.length)).sort((a,b)=>a.date<b.date?1:-1)[0]||null}
function nextDay(){const L=dayList();if(!L.length)return null;const p=S.plan||{};const last=lastTrained();
  // A manual "next day" only counts until a workout is logged after it, and never points at the day just trained.
  if(p.nextDay&&L.includes(p.nextDay)&&(!last||(p.nextDayAt&&p.nextDayAt>=last.date&&p.nextDay!==last.day)))return p.nextDay;
  if(!last)return L[0];let i=L.indexOf(last.day);
  if(i<0){const base=String(last.day).toLowerCase();const m=L.filter(d=>d.toLowerCase().startsWith(base));if(m.length)i=L.indexOf(m[0])}
  return L[(i+1)%L.length]||L[0]}
const MUSCLES=[["hamstrings",/leg curl|romanian|\brdl\b|deadlift|hamstring|good morning/i],["calves",/calf|calves/i],["quads",/squat|leg press|leg extension|lunge|hack|step-?up/i],["glutes",/hip thrust|glute|abduct/i],
  ["shoulders",/reverse|rear|lateral|shoulder|overhead press|military|delt|face pull|upright|arnold/i],["triceps",/tricep|pushdown|skull|close-grip|extension|dip/i],["biceps",/curl/i],
  ["back",/row|pull|\blat\b|lats|pulldown|chin|straight-arm|shrug/i],["chest",/bench|chest|fly|pec|press|push-?up/i],["core",/plank|crunch|\babs?\b|leg raise|core/i]];
function muscleOf(key){for(const d of dayList()){const p=planList(d).find(x=>x.key===key);if(p&&p.muscle)return p.muscle}for(const [m,rx] of MUSCLES)if(rx.test(key))return m;return "other"}
function isCompound(key){return /bench|squat|deadlift|row|pull-?up|chin|leg press|overhead press|shoulder press|incline.*press|dip/i.test(key)}
function sessEx(key){try{const s=session();return s&&(s.exercises||[]).find(x=>x.key===key)||null}catch(_){return null}}
function restFor(key,wu){if(wu)return 60;{const se=sessEx(key);if(se&&se.rest)return se.rest}for(const d of dayList()){const p=planList(d).find(x=>x.key===key);if(p&&p.rest)return p.rest}
  return /squat|deadlift|bench press/i.test(key)?180:isCompound(key)?150:90}
function isBarbell(key){return /barbell|bench press|back squat|front squat|deadlift|overhead press|romanian/i.test(key)&&!/\bdb\b|dumbbell|machine|smith/i.test(key)}
function plates(w){const per=(w-20)/2;if(per<=0)return "empty bar (20 kg)";const out=[];let left=per;for(const p of [25,20,15,10,5,2.5,1.25]){while(left>=p-1e-9){out.push(p);left-=p}}return out.join(" + ")+(left>0.01?" (+"+left.toFixed(2)+")":"")}

export {atGym,dayList,gymPlan,isBarbell,lastTrained,muscleOf,nextDay,normDay,planList,plates,restFor,sessEx};
