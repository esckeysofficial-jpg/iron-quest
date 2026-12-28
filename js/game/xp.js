// Levels, ranks and quests
import {S} from "../core/state.js";
import {sid} from "../core/util.js";
import {bestMetric,foodTotals,history,metric,streak,trend,work} from "./stats.js";
import {bossState} from "./bosses.js";
import {buildScore} from "./build.js";
import {crewXP} from "../social/core.js";

/* ---------- game ---------- */
const RANKS=[[1,"ROOKIE"],[5,"LIFTER"],[10,"WARRIOR"],[15,"CHAMPION"],[20,"TITAN"],[30,"LEGEND"]];
function need(l){return 100+50*(l-1)}
function questDone(q){
  if(q.type==="sessions"){const d=Object.values(S.workouts).filter(w=>(w.exercises||[]).some(e=>work(e.sets).length)).map(w=>w.date).sort();return d.length>=q.n?d[q.n-1]:null}
  if(q.type==="weighins"){const d=Object.keys(S.body).sort();return d.length>=q.n?d[q.n-1]:null}
  for(const r of history(q.key)){if(q.since&&r.date<q.since)continue;if(work(r.sets).filter(s=>(+s.w||0)>=(q.w||0)&&s.r>=q.r).length>=q.n)return r.date}return null}
function computeGame(){
  const p=S.plan||{};const pMin=p.proteinMin||150,kT=p.kcal||2250;let xp=0;const feed=[];const best={};
  for(const w of Object.values(S.workouts).sort((a,b)=>a.date<b.date?-1:1)){let sx=0;
    for(const e of (w.exercises||[])){const sets=e.sets||[];sx+=work(sets).length*10+(sets.length-work(sets).length)*2;
      const m=metric(sets);if(!m)continue;const b=best[e.key];if(b&&b.kind===m.kind&&m.v>b.v+0.05){xp+=50;feed.push({d:w.date,t:`PR · ${e.key}`,x:50,w:sid(w.date,w.day),pr:e.key,v:m.v,kind:m.kind})}if(!b||m.v>b.v)best[e.key]=m}
    if(sx){xp+=sx;feed.push({d:w.date,t:`${w.day} day`,x:sx,w:sid(w.date,w.day)})}}
  for(const m of Object.values(S.meals)){const t=foodTotals(m);let x=0;if(t.prot>=pMin)x+=30;if(t.kcal>0&&Math.abs(t.kcal-kT)<=kT*0.1)x+=20;if(x){xp+=x;feed.push({d:m.date,t:"Nutrition on target",x})}}
  for(const b of Object.values(S.body)){xp+=10;feed.push({d:b.date,t:"Weigh-in",x:10})}
  for(const c of crewXP(S.social)){xp+=c.x;feed.push(c)}
  const st=streak();if(st.weeks>1)xp+=25*(st.weeks-1);
  const quests=[];
  for(const b of (p.finalBeaten||[])){xp+=500;feed.push({d:b.date,t:`Long-term boss defeated: ${b.name}`,x:500,boss:b.name})}
  if(p.finalBoss){try{const st=bossState(p.finalBoss);if(st.done){xp+=500;feed.push({d:st.done,t:`Long-term boss defeated: ${p.finalBoss.name}`,x:500,boss:p.finalBoss.name})}}catch(e){}}
  for(const b of (p.bossesBeaten||[])){xp+=100;feed.push({d:b.date,t:`Boss defeated: ${b.name}`,x:100,boss:b.name})}
  if(p.boss){try{const st=bossState(p.boss);if(st.done){xp+=100;feed.push({d:st.done,t:`Boss defeated: ${p.boss.name}`,x:100,boss:p.boss.name})}}catch(e){}}
  let lvl=1,rest=xp;while(rest>=need(lvl)){rest-=need(lvl);lvl++}
  const tr=trend();const pr=S.profile||{};const start=+pr.startWeight||+p.startWeight||(tr?tr.series[0].t:80),goal=+pr.goalWeight||+p.goalWeight||start;
  const cur=tr?tr.last:start;const lose=start>goal;
  const cut=start===goal?0:Math.max(0,Math.min(1,lose?(start-cur)/(start-goal):(cur-start)/(goal-start)));
  feed.sort((a,b)=>a.d<b.d?1:-1);
  return {xp,lvl,rest,next:need(lvl),rank:RANKS.filter(r=>lvl>=r[0]).pop()[1],feed:feed.slice(0,8),events:feed,quests,cut,cur,goal,start,lose,tr,st,
    build:buildScore(S.workouts),bench:bestMetric("Barbell bench press"),squat:bestMetric(p.bossKey||"Back squat"),pull:bestMetric("Pull-ups (bodyweight)")};
}

export {computeGame};
