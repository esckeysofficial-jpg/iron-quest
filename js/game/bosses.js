// Bosses and final bosses
import {S} from "../core/state.js";
import {dateObj,esc,fmtDate,today,wtxt} from "../core/util.js";
import {dayList,isBarbell,muscleOf,planList} from "./plan.js";
import {bestMetric,e1rm,foodTotals,history,perWeek,trend,work} from "./stats.js";
import {savePlan} from "./log.js";

/* ---------- bosses: short 2–4 week goals; beat one, pick the next from 3 ---------- */
const BOSS_NAMES={chest:"Bench Brute",back:"Row Reaper",shoulders:"Delt Demon",biceps:"Curl Kraken",triceps:"Tricep Troll",quads:"Iron Golem",hamstrings:"Hinge Hydra",glutes:"Glute Gargoyle",calves:"Calf Cyclops",core:"Core Kraken",other:"Gym Goblin"};
function bestRecent(key){const h=history(key).slice(-2);let b=null;for(const r of h)for(const x of work(r.sets)){if(!b)b=x;else if(!x.w&&!b.w){if(x.r>b.r)b=x}else if(e1rm(x)>e1rm(b))b=x}return b}
function makeBoss(spec,art){
  if(spec.kind==="weight"){const tr=trend();if(!tr)return null;const lose=S.game?S.game.lose:true;return {kind:"weight",key:"Bodyweight",name:lose?"Scale Slime":"Mass Titan",start:tr.last,goal:Math.round((tr.last+(lose?-1.5:1))*10)/10,created:today(),art:3}}
  const b=bestRecent(spec.key);if(!b)return null;let w=+b.w||0,r=b.r;
  if(!w)r=b.r+2;else if(r<10)r=r+2;else{w=w+(isBarbell(spec.key)?2.5:2);r=Math.max(6,r-2)}
  const m=muscleOf(spec.key);return {kind:"lift",key:spec.key,name:BOSS_NAMES[m]||BOSS_NAMES.other,start:{w:+b.w||0,r:b.r},goal:{w,r},created:today(),art:art??Math.abs([...spec.key].reduce((a,c)=>a+c.charCodeAt(0),0))%3}}
const COUNT_BOSS={sessions:["Lazy Lich","Grind Titan"],protein:["Hunger Wraith","Feast Behemoth"],weighins:["Scale Sprite","Mirror Warden"]};
function makeCount(metric,n,art,long){return {kind:"count",metric,key:metric,name:COUNT_BOSS[metric][long?1:0],start:0,goal:n,created:today(),art,...(long?{long:true}:{})}}
function countText(b){return b.metric==="sessions"?`Complete ${b.goal} workouts`:b.metric==="protein"?`Hit your protein target on ${b.goal} days`:`Log ${b.goal} morning weigh-ins`}
function countDates(b){const since=b.created||"0000";const pMin=(S.plan&&S.plan.proteinMin)||150;
  if(b.metric==="sessions")return Object.values(S.workouts).filter(w=>w.date>=since&&(w.exercises||[]).some(e=>work(e.sets).length)).map(w=>w.date).sort();
  if(b.metric==="protein")return Object.values(S.meals).filter(m=>m.date>=since&&foodTotals(m).prot>=pMin).map(m=>m.date).sort();
  return Object.values(S.body).filter(x=>x.weight&&x.date>=since).map(x=>x.date).sort()}
function startTxt(b,st){return b.kind==="count"?`${st.cur} done`:`started ${b.kind==="weight"?b.start+" kg":wtxt(b.start.w)+(b.start.w?" kg":"")+" × "+b.start.r} · now ${st.cur}`}
function bossGoalText(b){if(b.kind==="count")return countText(b);return b.kind==="weight"?`Reach ${b.goal} kg bodyweight`:`${b.key}: ${wtxt(b.goal.w)}${b.goal.w?" kg":""} × ${b.goal.r}`}
function bossState(b){
  if(b.kind==="count"){const d=countDates(b);return {frac:Math.min(1,d.length/b.goal),done:d.length>=b.goal?d[b.goal-1]:null,cur:`${Math.min(d.length,b.goal)} / ${b.goal}`}}
  if(b.kind==="weight"){const tr=trend();const cur=tr?tr.last:b.start;const lose=b.goal<b.start;const frac=(lose?b.start-cur:cur-b.start)/Math.abs(b.start-b.goal);
    const hit=Object.values(S.body).filter(x=>x.weight&&x.date>=b.created&&(lose?x.weight<=b.goal:x.weight>=b.goal)).map(x=>x.date).sort()[0];return {frac:Math.max(0,Math.min(1,frac)),done:hit||null,cur:cur+" kg"}}
  const hist=history(b.key).filter(r=>r.date>=b.created);let best=null,done=null;
  for(const r of hist)for(const x of work(r.sets)){const hit=b.e1?(b.goal.w?e1rm(x)>=e1rm(b.goal)-0.01:x.r>=b.goal.r):((+x.w||0)>=b.goal.w&&x.r>=b.goal.r);if(hit&&!done)done=r.date;
    const v=b.goal.w?e1rm(x)*(Math.abs((+x.w||0)-b.goal.w)<0.01||!b.goal.w?1:1):x.r;if(best==null||v>best)best=v}
  const sv=b.goal.w?e1rm({w:b.start.w,r:b.start.r}):b.start.r,gv=b.goal.w?e1rm(b.goal):b.goal.r;
  /* a goal can be a heavier weight for fewer reps than the start, so its estimated max may not be above the start's: then measure progress by the weight lifted for the goal reps */
  let frac;if(done)frac=1;else if(best==null)frac=0;else if(gv>sv+0.01)frac=Math.max(0,Math.min(0.99,(best-sv)/(gv-sv)));else{const bw=Math.max(+b.start.w||0,...hist.flatMap(r=>work(r.sets)).filter(x=>x.r>=b.goal.r).map(x=>+x.w||0));frac=b.goal.w>b.start.w?Math.max(0,Math.min(0.99,(bw-b.start.w)/(b.goal.w-b.start.w))):0}
  return {frac,done,cur:best==null?"no attempt yet":(b.goal.w?best.toFixed(1)+" kg e1RM":best+" reps")}}
function bossOptions(){const p=S.plan||{};const seed=(p.bossesBeaten||[]).length;const planKeys=dayList().flatMap(d=>planList(d).map(x=>x.key));
  const keys=[...new Set(planKeys)].filter(k=>history(k).length);const used=new Set();const out=[];
  const order=keys.map((k,i)=>({k,i:(i*7+seed*3)%Math.max(1,keys.length)})).sort((a,b)=>a.i-b.i).map(x=>x.k);
  for(const k of order){const m=muscleOf(k);if(used.has(m)||(p.boss&&p.boss.key===k))continue;const bo=makeBoss({kind:"lift",key:k},out.length);if(bo){out.push(bo);used.add(m)}if(out.length>=3)break}
  if(trend()&&(seed%2===0||out.length<3)){const wb=makeBoss({kind:"weight"});if(wb){if(out.length>=3)out[2]=wb;else out.push(wb)}}
  const pw=perWeek(S.profile&&S.profile.schedule);
  for(const c of [["sessions",pw*3],["protein",14],["weighins",12]]){if(out.length>=3)break;if(p.boss&&p.boss.kind==="count"&&p.boss.metric===c[0])continue;out.push(makeCount(c[0],c[1],out.length))}
  return out.slice(0,3)}
const FINAL_NAMES={chest:"Bench Dragon",back:"Phantom King",shoulders:"Storm Colossus",quads:"Ancient Golem",hamstrings:"Elder Hydra",biceps:"Titan Kraken",other:"Iron Overlord"};
function makeFinal(spec,art){const p=S.plan||{};const pr=S.profile||{};
  if(spec.kind==="weight"){const tr=trend();const g=+pr.goalWeight;if(!tr||!g||Math.abs(tr.last-g)<1)return null;const lose=g<tr.last;
    const goal=Math.round((lose?Math.max(g,tr.last-5):Math.min(g,tr.last+2.5))*10)/10;return {kind:"weight",key:"Bodyweight",name:"Scale Titan",start:tr.last,goal,created:today(),art:3,long:true}}
  const h=history(spec.key);if(!h.length)return null;const m=bestMetric(spec.key);const b=bestRecent(spec.key);if(!m||!b)return null;
  if(m.kind==="reps")return {kind:"lift",e1:true,key:spec.key,name:FINAL_NAMES[muscleOf(spec.key)]||FINAL_NAMES.other,start:{w:0,r:m.v},goal:{w:0,r:m.v+3},created:today(),art,long:true};
  const gw=Math.max(Math.ceil(m.v*1.075/2.5)*2.5,Math.ceil(m.v/2.5)*2.5+2.5);
  return {kind:"lift",e1:true,key:spec.key,name:FINAL_NAMES[muscleOf(spec.key)]||FINAL_NAMES.other,start:{w:+b.w||0,r:b.r},goal:{w:gw,r:1},created:today(),art,long:true}}
function finalOptions(){const p=S.plan||{};const seed=(p.finalBeaten||[]).length;const out=[];const used=new Set();
  const prio=["Back squat","Barbell bench press","Pull-ups (bodyweight)",p.bossKey].filter(Boolean);
  const keys=[...new Set([...prio,...dayList().flatMap(d=>planList(d).map(x=>x.key))])].filter(k=>history(k).length&&!(p.finalBoss&&p.finalBoss.key===k));
  const rot=keys.map((k,i)=>({k,i:i<prio.length?i:(i+seed*2)})).sort((a,b)=>a.i-b.i).map(x=>x.k);
  for(const k of rot){const m=muscleOf(k);if(used.has(m))continue;const f=makeFinal({kind:"lift",key:k},out.length);if(f){out.push(f);used.add(m)}if(out.length>=3)break}
  const wb=makeFinal({kind:"weight"});if(wb&&!(p.finalBoss&&p.finalBoss.kind==="weight")){if(out.length>=3)out[2]=wb;else out.push(wb)}
  const pw=perWeek(S.profile&&S.profile.schedule);
  for(const c of [["sessions",pw*10],["protein",60]]){if(out.length>=3)break;out.push(makeCount(c[0],c[1],out.length,true))}
  return out.slice(0,3)}
function finalGoalText(b){if(b.kind==="count")return countText(b);return b.kind==="weight"?`Reach ${b.goal} kg bodyweight`:b.goal.w?`${b.key}: ${b.goal.w} kg for 1 rep (or the same estimated max)`:`${b.key}: ${b.goal.r} reps in one set`}
function ensureBosses(){const fp=S.plan;if(fp&&S.uid&&!S._finalInit&&!fp.finalBoss&&(fp.finalOptions||[]).length<3){const o=finalOptions();if(o.length>(fp.finalOptions||[]).length){S._finalInit=true;S.plan={...fp,finalOptions:o};savePlan()}}
const p=S.plan;if(!p||!S.uid||S._bossInit)return;if(!p.boss&&(p.bossOptions||[]).length<3){const o=bossOptions();if(o.length>(p.bossOptions||[]).length){S._bossInit=true;S.plan={...p,bossOptions:o};savePlan()}}}
function bossPanel(squat){const p=S.plan||{};ensureBosses();let h="";
  if(p.boss){const b=p.boss;const st=bossState(b);const hp=Math.round((1-st.frac)*100);const days=Math.floor((dateObj(today())-dateObj(b.created))/864e5);
    h+=`<div class="pnl"><div class="boss-head"><div><span class="label">Boss · day ${days+1}</span><h2>${esc(b.name.toUpperCase())}</h2><div class="small">${esc(bossGoalText(b))}</div></div><canvas class="boss-art" data-art="${b.art||0}" width="16" height="16" aria-hidden="true"></canvas></div>
      <div class="meter boss"><i style="width:${hp}%"></i></div>
      ${st.done?`<div class="row between"><b style="color:var(--hp)">DEFEATED ${fmtDate(st.done)} · +100 XP</b><button class="btn small gold" id="boss-next">CHOOSE NEXT BOSS</button></div>`
        :`<span class="small muted">HP ${hp}% · ${esc(startTxt(b,st))}. Aim to win within 2–4 weeks.</span>${days>=28?`<button class="btn small alt" id="boss-flee">RETREAT · PICK ANOTHER</button>`:""}`}</div>`}
  else if(p.bossOptions&&p.bossOptions.length){
    h+=`<div class="pnl"><span class="label">Choose your next boss</span><h2>WHO DO YOU FIGHT?</h2><p class="small muted">Each one is a 2–4 week goal built from your recent lifts.</p>
      ${p.bossOptions.map((b,i)=>`<div class="boss-head" style="border-top:2px dashed var(--line);padding-top:10px"><canvas class="boss-art" data-art="${b.art||0}" width="16" height="16" aria-hidden="true" style="width:48px;height:48px"></canvas><div style="flex:1;min-width:0"><b>${esc(b.name)}</b><div class="small">${esc(bossGoalText(b))}</div></div><button class="btn small" data-fight="${i}">FIGHT</button></div>`).join("")}</div>`}
  {const P2=S.plan||{};
  if(P2.finalBoss){const b=P2.finalBoss;const st=bossState(b);const hp=Math.round((1-st.frac)*100);
    h+=`<div class="pnl" style="border-color:var(--gold)"><div class="boss-head"><div><span class="label" style="color:var(--gold)">Long-term boss · 2–3 months</span><h2>${esc(b.name.toUpperCase())}</h2><div class="small">${esc(finalGoalText(b))}</div></div><canvas class="boss-art" data-art="${b.art||0}" width="16" height="16" aria-hidden="true"></canvas></div>
      <div class="meter gold"><i style="width:${hp}%"></i></div>
      ${st.done?`<div class="row between"><b style="color:var(--hp)">DEFEATED ${fmtDate(st.done)} · +500 XP</b><button class="btn small gold" id="final-next">CHOOSE NEXT LONG-TERM BOSS</button></div>`:`<span class="small muted">HP ${hp}% · ${esc(b.kind==="count"?st.cur+" done":"now "+st.cur)} · the end goal of this 2–3 month block</span><button class="btn small alt" id="final-flee">PICK A DIFFERENT BIG GOAL</button>`}</div>`}
  else if(P2.finalOptions&&P2.finalOptions.length){
    h+=`<div class="pnl" style="border-color:var(--gold)"><span class="label" style="color:var(--gold)">Long-term boss · 2–3 months</span><h2>PICK YOUR BIG GOAL</h2><p class="small muted">The final result of your next 2–3 months: hard, but reachable.</p>
      ${P2.finalOptions.map((b,i)=>`<div class="boss-head" style="border-top:2px dashed var(--line);padding-top:10px"><canvas class="boss-art" data-art="${b.art||0}" width="16" height="16" aria-hidden="true" style="width:48px;height:48px"></canvas><div style="flex:1;min-width:0"><b>${esc(b.name)}</b><div class="small">${esc(finalGoalText(b))}</div></div><button class="btn small gold" data-final="${i}">FIGHT</button></div>`).join("")}</div>`}}
  if(false){const fin=0;h+=`<div class="pnl flat"><span class="label">Final boss · long-term</span><div class="row between"><b>${p.bossGoal} kg ${esc(p.bossKey.toLowerCase())}</b><span class="small muted">best ${squat?squat.toFixed(1):"–"} kg e1RM</span></div><div class="meter gold"><i style="width:${fin*100}%"></i></div></div>`}
  const beaten=(p.bossesBeaten||[]).length;if(beaten)h+=`<p class="small muted" style="margin:0 4px">Bosses defeated: <b style="color:var(--gold)">${beaten}</b></p>`;
  return h}

export {bossGoalText,bossOptions,bossPanel,bossState,finalGoalText,finalOptions};
