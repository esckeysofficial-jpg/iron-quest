// Sessions, logging sets and food, meal templates
import {$,S} from "../core/state.js";
import {clone,dateObj,isoDate,sid,toast,today,wtxt} from "../core/util.js";
import {atGym,gymPlan,planList,restFor} from "./plan.js";
import {bestMetric,foodTotals,mainGym,metric,selGym,setsTxt,work} from "./stats.js";
import {save} from "../core/sync.js";
import {startRest} from "../views/rest-timer.js";
import {celebrate} from "./celebrate.js";
import {render,renderSoft} from "../views/render.js";
import {targetSet} from "./targets.js";

/* ---------- data actions ---------- */
function session(){if(!S.day)return null;return S.workouts[sid(S.date,S.day)]||null}
function sessionOrBlank(){return session()||{date:S.date,day:S.day,exercises:[],notes:""}}
function writeSession(s){const id=sid(s.date,s.day);s.lt=Date.now();S.workouts[id]=s;save("log/workouts/"+id,s)}
function sessionKeys(){const s=sessionOrBlank();const keys=gymPlan(s.day||S.day,s.gym||selGym()).map(p=>p.key);for(const e of s.exercises)if(!keys.includes(e.key))keys.push(e.key);return keys}
/* switching a workout to another gym: drop that day's empty exercises the new gym doesn't do, add the ones it does; logged sets always stay */
function fitSessionToGym(s,g){g=g||s.gym||mainGym();const L=planList(s.day);const out=s.exercises.filter(e=>{const p=L.find(x=>x.key===e.key);return !p||atGym(p,g)||(e.sets&&e.sets.length)});
  for(const p of gymPlan(s.day,g))if(!out.some(e=>e.key===p.key))out.push({key:p.key,sets:[]});s.exercises=out;reorder(s);return s}
function todaysSessions(date){return Object.values(S.workouts).filter(w=>w.date===(date||S.date))}
function startSession(day,useChosenDate){
  if(!(useChosenDate&&S.viewPast))S.date=today();S.day=day;let s=session();
  if(!s){s={date:S.date,day,exercises:gymPlan(day,selGym()).map(p=>({key:p.key,sets:[]})),notes:"",gym:selGym(),started:new Date().toISOString()};
    /* Until saved workouts have loaded, a missing session may only be not-loaded-yet: don't write a blank one over it. */
    if(S.got.workouts)writeSession(s);else S.workouts[sid(s.date,day)]=s}
  else if(s.finished){s=clone(s);delete s.finished;writeSession(s)}
  const keepPast=useChosenDate&&S.viewPast&&S.date!==today();S.active=null;S.showMenu=false;S.viewPast=keepPast;S.tab="train";try{localStorage.setItem("iq_tab","train")}catch(e){}render();return s}
/* strict matcher for program edits: exact name (ignoring case/punctuation) or a unique prefix; never fuzzy, so a gym-specific variant can't overwrite the main exercise */
function strictEx(name,pool){const nz=x=>String(x||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();const n=nz(name);if(!n)return null;
  const ex=pool.find(x=>nz(x)===n);if(ex)return ex;const pre=pool.filter(x=>nz(x).startsWith(n));return pre.length===1&&n.length>=6?pre[0]:null}
function matchEx(name,pool){
  name=String(name||"").trim();if(!name)return null;pool=pool||sessionKeys();const n=name.toLowerCase();
  let k=pool.find(x=>x===name)||pool.find(x=>x.toLowerCase()===n)||pool.find(x=>x.toLowerCase().includes(n))||pool.find(x=>n.includes(x.toLowerCase()));if(k)return k;
  const words=n.split(/[^a-z0-9]+/).filter(w=>w.length>2);let best=null,score=0;
  for(const x of pool){const xl=x.toLowerCase();const sc=words.filter(w=>xl.includes(w)).length;if(sc>score){score=sc;best=x}}return score>=Math.min(2,words.length)?best:null}
function logSet(key,w,r,rir,wu){
  const before=bestMetric(key,S.date);
  const s=clone(sessionOrBlank());let e=s.exercises.find(x=>x.key===key);if(!e){e={key,sets:[]};s.exercises.push(e)}
  const set={w:+w||0,r:+r};if(rir!=null&&rir!==""&&!isNaN(+rir))set.rir=+rir;if(wu)set.wu=true;e.sets.push(set);
  if(!s.started)s.started=new Date().toISOString();
  reorder(s);writeSession(s);S.active=key;
  const t=targetSet(key,work(e.sets).length);const keepW=wu&&S.draft[key]?S.draft[key].w:set.w;
  S.draft[key]={w:wu?keepW:set.w,r:wu?(S.draft[key]?S.draft[key].r:set.r):(t&&Math.abs(t.w-set.w)<0.01?t.r:set.r),rir:"",wu:false};
  const after=metric(e.sets);const pr=!wu&&before&&after&&after.kind===before.kind&&after.v>before.v+0.05;
  if(pr&&!logSet._pr[key+S.date]){logSet._pr[key+S.date]=1;const u=after.kind==="reps"?" reps":" kg";celebrate({type:"pr",what:key,set:`${wtxt(set.w)}${set.w?" kg":""} × ${set.r}`,detail:after.kind==="reps"?`Best set: ${before.v} → ${after.v} reps`:`Estimated max: ${before.v.toFixed(1)} → ${after.v.toFixed(1)} kg`,xp:50})}else{const n=e.sets.filter(x=>!x.wu).length;const pl=(planList(s.day).find(x=>x.key===key)||{}).sets;
    toast(wu?`✔ WARM-UP ${wtxt(set.w)} × ${set.r} · +2 XP`:`✔ SET ${n}${pl?"/"+pl:""} LOGGED · ${wtxt(set.w)} × ${set.r} · +10 XP`+(pl&&n===pl?" · DONE!":""))}
  S.justLogged={key,i:e.sets.indexOf(set),at:Date.now()};try{navigator.vibrate&&navigator.vibrate(30)}catch(_){}
  startRest(restFor(key,wu));clearTimeout(logSet._t);logSet._t=setTimeout(()=>{const b=$("log-set");if(b&&b.classList.contains("logged")){b.classList.remove("logged");b.textContent="⚔ LOG SET +10 XP"}},1500);
  /* redraw the card even when the weight/reps box still has focus: iPhone keeps it focused after tapping LOG SET, and renderSoft would skip the redraw, so the set looked like it was never logged */
  const a=document.activeElement;if(a&&/^in-(w|r|rir|wu)$/.test(a.id||"")){a.blur();render()}else renderSoft();return {key,sets:e.sets,pr}}
logSet._pr={};
function reorder(s){const order=planList(s.day).map(p=>p.key);s.exercises.sort((a,b)=>{const ia=order.indexOf(a.key),ib=order.indexOf(b.key);return (ia<0?99:ia)-(ib<0?99:ib)})}
function addFood(date,it){const m=clone(S.meals[date]||{date,items:[]});m.items.push({...it,at:it.at||new Date().toISOString()});m.lt=Date.now();S.meals[date]=m;save("log/meals/"+date,m);renderSoft();return foodTotals(m)}
/* ---------- meal templates ("standard breakfast") ---------- */
function tplTotals(t){return foodTotals({items:t.items||[]})}
function saveTemplates(){save("templates",{list:S.templates})}
function findTemplate(name){const n=String(name||"").toLowerCase().trim();if(!n)return null;const L=S.templates;
  return L.find(t=>t.name.toLowerCase()===n)||L.find(t=>t.name.toLowerCase().includes(n))||L.find(t=>n.includes(t.name.toLowerCase()))||null}
function upsertTemplate(name,items){name=String(name).trim().slice(0,40);const clean=(items||[]).filter(i=>i&&i.name).map(i=>{const o={name:String(i.name).slice(0,160),kcal:+i.kcal||0,protein:+i.protein||0};if(i.sf!=null)o.sf=+i.sf;else if(i.sat_fat!=null)o.sf=+i.sat_fat;if(i.plant)o.plant=true;if(i.est)o.est=true;return o});
  if(!name||!clean.length)return null;const ex=S.templates.find(t=>t.name.toLowerCase()===name.toLowerCase());
  if(ex){ex.items=clean;ex.updated=today()}else S.templates=[...S.templates,{id:Date.now().toString(36),name,items:clean,created:today()}];saveTemplates();renderSoft();return findTemplate(name)}
function hhmm(iso){try{return new Date(iso).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"})}catch(e){return ""}}
function foodLogText(date){const m=S.meals[date];if(!m||!(m.items||[]).length)return `${date}: nothing logged`;const t=foodTotals(m);
  return `${date} (${Math.round(t.kcal)} kcal, ${Math.round(t.prot)} g counted protein), in the order logged:\n`+m.items.map((i,n)=>`${n+1}. ${i.at?hhmm(i.at)+" ":""}${i.name} · ${Math.round(i.kcal||0)} kcal · ${i.protein||0} g${i.plant?" plant":""}${i.sf!=null?" · sat fat "+i.sf+" g":""}${i.tpl?` [saved meal: ${i.tpl}]`:""}`).join("\n")}
function workoutText(w){return `${w.date} ${w.day}${w.finished?"":" (unfinished)"}: `+(w.exercises||[]).filter(e=>e.sets&&e.sets.length).map(e=>`${e.key} ${setsTxt(e.sets)}`).join("; ")+(w.notes?` | notes: ${w.notes}`:"")}
function isoShift(d,days){const x=dateObj(d);x.setDate(x.getDate()+days);return isoDate(x)}
function logTemplate(t,date){date=date||S.foodDate||today();const m=clone(S.meals[date]||{date,items:[]});const at=new Date().toISOString();for(const i of t.items)m.items.push({...i,tpl:t.name,at});m.lt=Date.now();S.meals[date]=m;save("log/meals/"+date,m);renderSoft();return foodTotals(m)}
function savePlan(){if(!S.plan)S.plan={days:{}};save("plan",S.plan)}

export {addFood,findTemplate,fitSessionToGym,foodLogText,isoShift,logSet,logTemplate,matchEx,savePlan,saveTemplates,session,sessionKeys,sessionOrBlank,startSession,strictEx,todaysSessions,tplTotals,upsertTemplate,workoutText,writeSession};
