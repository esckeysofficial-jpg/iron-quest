// Auto-progression targets, set defaults, workout report rows
import {AI,S} from "../core/state.js";
import {dateObj,esc,fmtDate,today,wtxt} from "../core/util.js";
import {atGym,dayList,muscleOf,planList,sessEx} from "./plan.js";
import {badgeFor,bestMetric,bumpT,cmp,gymList,gymT,history,isMachine,lastBefore,mainGym,metric,setT,setsTxt,work} from "./stats.js";
import {savePlan} from "./log.js";
import {parseTarget,targetAt,workWeightMatch} from "./target-parse.js";
import {persistChat,pushMsg} from "../coach/chat.js";

function stallInfo(k){const h=history(k).map(r=>metric(r.sets)).filter(Boolean);let best=-1,since=0;for(const m of h){if(m.v>best+0.05){best=m.v;since=0}else since++}return {n:h.length,since}}
function blockWeeks(){const p=S.plan||{};let st=p.blockStart;if(!st){const ds=Object.values(S.workouts).map(w=>w.date).sort();st=ds[0]}return st?Math.floor((dateObj(today())-dateObj(st))/864e5/7):0}
function logPlanChange(text){S.plan=S.plan||{days:{}};const c=S.plan.changes=(S.plan.changes||[]);c.unshift({date:today(),text:String(text).slice(0,200)});S.plan.changes=c.slice(0,20);
  S.changeQ=(S.changeQ||[]).concat(String(text));if(!AI.busy)setTimeout(flushChanges,0)}
function flushChanges(){const q=S.changeQ||[];if(!q.length)return;S.changeQ=[];
  pushMsg("a",`📋 Program updated:\n${q.map(x=>"- "+x).join("\n")}\nYou'll see it on the workout cards next session.`);persistChat()}
const FIND_RE=/,?\s*(?:find|pick|choose)\s+(?:a\s+|your\s+|the\s+)?(?:heavy\s+)?weight/i;
const FIND_SENT=/,?\s*(?:find|pick|choose)\s+(?:a\s+|your\s+|the\s+)?(?:heavy\s+)?weight[^.]*\.?/i;
function fillTarget(t,sets){if(!t||!FIND_RE.test(t))return t;const ws=work(sets||[]).filter(x=>+x.w>0);if(!ws.length)return t;
  const top=Math.max(...ws.map(x=>+x.w));const reps=ws.filter(x=>+x.w===top).map(x=>x.r).join("/");
  // Replace the whole "find your weight ..." sentence, not just its first words, so no broken fragment is left behind.
  const sent=(t.match(FIND_SENT)||[""])[0];const rr=(sent.match(/\d+\s*-\s*(\d+)\s*reps/i)||[])[1];const ns=(sent.match(/for\s+(\d+)\s+sets/i)||[])[1]||ws.length;
  const rest=t.replace(FIND_SENT," ").replace(/^[,.\s]+/,"").replace(/\s{2,}/g," ").trim();
  return `${wtxt(top)} kg (last ${reps})${rr?", build to "+rr+" on all "+ns+" sets, then +2.5 kg":""}.${rest?" "+rest:""}`}
const NUM="(\\d+(?:[.,]\\d+)?)";const num=x=>+String(x).replace(",",".");
function progCheck(t,sets){t=String(t||"");const tt=t.replace(/\([^)]*\)/g," ");
  /* a target the coach deliberately holds ("... again: hold the weight until ...") is never auto-bumped */
  if(/\bhold\b|\bagain\b/i.test(tt))return null;
  const mW=workWeightMatch(tt);if(!mW)return null;const W=mW.w;
  let goal=null,allN=null,allR=null,m;
  if((m=tt.match(/add\s+(\d+(?:[.,]\d+)?)\s*kg\s+(?:once|when)\s+all\s+(\d+)\s*(?:sets\s*)?hit\s+(\d+)/i))){allN=+m[2];allR=+m[3];var inc=num(m[1])}
  else if((m=tt.match(/all\s+(\d+)\s*(?:sets\s*)?hit\s+(\d+)/i))){allN=+m[1];allR=+m[2]}
  else if((m=tt.match(/(\d+(?:\/\d+)+)/))){goal=m[1].split("/").map(Number)}
  else if((m=tt.match(/to\s+(\d+)\s*\+/i))){allR=+m[1]}
  else if((m=tt.match(/(\d+)(?:-\d+)?\s*(?:reps\s*)?on all\s+(\d+)/i))){allR=+m[1];allN=+m[2]}
  else return null;
  let W2=null;if((m=tt.match(new RegExp("then\\s+(?:test\\s+)?"+NUM+"\\s*kg","i"))))W2=num(m[1]);
  else if((m=tt.match(new RegExp("then\\s*\\+\\s*"+NUM+"\\s*kg","i"))))W2=W+num(m[1]);else if(typeof inc==="number")W2=W+inc;
  else if((m=tt.match(new RegExp("(?:^|[\\s,.;:])\\+\\s*"+NUM+"\\s*kg","i"))))W2=W+num(m[1]);
  if(W2!=null&&!(W2>W))W2=null;
  const ws=work(sets||[]).filter(x=>num(x.w)===W);if(!ws.length)return {W,W2,met:false};
  let met;if(goal)met=ws.length>=goal.length&&goal.every((g,i)=>+ws[i].r>=g);else{const n=allN||ws.length;met=ws.length>=n&&ws.slice(0,n).every(x=>+x.r>=allR)}
  const goalStr=goal?goal.join("/"):allR+(allN?" on all "+allN+" sets":"+ on all sets");
  return {W,W2,met,goalStr,done:ws.map(x=>x.r).join("/")}}
function cleanT(t){return String(t||"").replace(/\s*\(([^()]*)\)/g,(m,inner)=>{const keep=inner.split(";").map(x=>x.trim()).filter(x=>x&&!/\b(last|best|done|hit)\b/i.test(x));return keep.length?" ("+keep.join("; ")+")":""}).replace(/\s+([,.])/g,"$1").replace(/\s{2,}/g," ").trim()}
function effTarget(t,last){let x=fillTarget(t,last&&last.sets);const c=last&&progCheck(x,last.sets);if(!c||!c.met)return x;
  if(c.W2)return `${wtxt(c.W2)} kg, build to ${c.goalStr}, then +${wtxt(Math.round((c.W2-c.W)*100)/100)} kg (${wtxt(c.W)} kg × ${c.done} done ${fmtDate(last.date)})`;
  return x+` · ✔ all reps hit ${fmtDate(last.date)}`}
function queueCatchUp(){clearTimeout(S._cuT);S._cuT=setTimeout(()=>{try{catchUpTargets()}catch(_){}},2000)}
function catchUpTargets(){if(!S.plan||!S.plan.days||!Object.keys(S.workouts||{}).length)return;let ch=false;
  try{for(const g of gymList()){S._gymFor={gym:g};for(const d of dayList())for(const p of planList(d)){if(g!==mainGym()&&!(isMachine(p.key)&&p.gymTargets&&p.gymTargets[g]))continue;const cur=gymT(p,p.key,g,true);if(!cur)continue;const last=lastBefore(p.key,today());if(!last)continue;
    /* history older than 6 weeks is too stale to set a target from */if((Date.parse(today())-Date.parse(last.date))/864e5>42)continue;
    const nt=effTarget(cur,last);if(nt!==cur&&!/✔ all reps hit/.test(nt)){logPlanChange(`${d} · ${p.key}${g!==mainGym()?" @ "+g:""}: ${cur} → ${nt}`);setT(p,p.key,g,nt);ch=true}}}}finally{S._gymFor=null}
  if(ch)savePlan()}
function autoTargets(s){if(!S.plan||!s)return;let ch=false;const L=planList(s.day);const g=s.gym||mainGym();S._gymFor=s;
  try{for(const e of s.exercises||[]){const p=L.find(x=>x.key===e.key);const ws=work(e.sets);if(!p||!ws.length)continue;const mach=isMachine(e.key);
    if(mach&&g!==mainGym()&&!(p.gymTargets&&p.gymTargets[g])){const top=Math.max(...ws.map(x=>+x.w||0));const at=ws.filter(x=>(+x.w||0)===top);const base=String(p.target||"").replace(/\([^)]*\)/g," ");
      const goal=(base.match(/\d+(?:\/\d+)+/)||[null])[0]||Array(p.sets||at.length).fill(Math.max(...at.map(x=>x.r))).join("/");const im=base.match(/then\s*\+\s*(\d+(?:[.,]\d+)?)\s*kg/i);const inc=im?+im[1].replace(",","."):2.5;
      /* reps well past the goal mean the test weight was too light: start next time one step up */
      const gm=Math.max(...goal.split("/").map(Number));const light=Math.min(...at.map(x=>+x.r||0))>=gm+2;const nw=light?Math.round((top+inc)*100)/100:top;
      const nt=`${wtxt(nw)} kg, build to ${goal}, then +${wtxt(inc)} kg (first session at ${g}: ${wtxt(top)} kg × ${at.map(x=>x.r).join("/")} done ${fmtDate(s.date)}${light?", too light":""})`;setT(p,e.key,g,nt);logPlanChange(`${s.day} · ${e.key} @ ${g}: starting weight saved → ${nt}`);ch=true;continue}
    const cur=gymT(p,e.key,g);if(!cur)continue;const nt=effTarget(cur,{date:s.date,sets:e.sets});
    const stored=(mach&&g!==mainGym())?(p.gymTargets||{})[g]:p.target;const fin=/✔ all reps hit/.test(nt)?cur:nt;
    if(fin!==stored){setT(p,e.key,g,fin);logPlanChange(`${s.day} · ${e.key}${mach&&g!==mainGym()?" @ "+g:""}: ${stored||"-"} → ${fin}`);ch=true;
      if(mach)syncUp(p,e.key,g,stored,fin,s)}}}
  finally{S._gymFor=null}if(ch)savePlan()}
/* machines keep their own weight per gym, but progress is shared: when the weight goes up at one gym, every other gym that does this exercise moves up one step of its own (its "then +N kg", else 2.5 kg) */
function stepOf(t){const m=String(t||"").match(/then\s*\+\s*(\d+(?:[.,]\d+)?)\s*kg/i);return m?+m[1].replace(",","."):2.5}
function syncUp(p,k,g,before,after,s){if(p.syncGyms===false)return;const w0=workWeightMatch(before),w1=workWeightMatch(after);if(!w0||!w1||!(w1.w>w0.w))return;
  for(const og of gymList()){if(og===g||!atGym(p,og))continue;const cur=og===mainGym()?p.target:(p.gymTargets||{})[og];if(!cur||/^First time|find your (working )?weight/i.test(cur)||!workWeightMatch(cur))continue;
    const nt=bumpT(cur,stepOf(cur));if(nt===cur)continue;setT(p,k,og,nt);logPlanChange(`${s.day} · ${k}${og!==mainGym()?" @ "+og:""}: ${cur} → ${nt} (moved up with ${g}, ${fmtDate(s.date)})`)}}
function planEntry(k){const _pe=_planEntry(k);if(_pe)return _pe;const se=sessEx(k);return se&&se.target?{key:k,target:se.target,sets:se.planned||3,muscle:muscleOf(k)}:_pe}
function _planEntry(k){for(const d of [S.day,...dayList()]){const p=planList(d).find(x=>x.key===k);if(p)return p}return null}
function targetSet(k,n){const p=planEntry(k);if(!p)return null;const tt=gymT(p,k);if(!tt)return null;const t=targetAt(parseTarget(effTarget(tt,lastBefore(k,S.date)),{bw:isBodyweight(k)}),n);return t&&t.r!=null?t:null}
function isBodyweight(k){return /bodyweight|pull-?ups?\b|chin-?ups?\b|\bdips?\b|push-?ups?\b/i.test(String(k||""))}
function lastAt(last,w){return last?work(last.sets).filter(s=>Math.abs((+s.w||0)-(+w||0))<0.01):[]}
function defaults(e,last){const t=targetSet(e.key,work(e.sets).length);if(t&&!work(e.sets).length)return {w:t.w,r:t.r,rir:"",wu:false};
  return defaults0(e,last)}
function defaults0(e,last){const lw=last?work(last.sets):[];const n=work(e.sets).length;const src=e.sets.length?e.sets[e.sets.length-1]:lw[0];
  return {w:src?src.w:0,r:lw[n]?lw[n].r:(src?src.r:10),rir:"",wu:false}}
function reportRows(s){return s.exercises.filter(e=>e.sets.length).map(e=>{const last=lastBefore(e.key,s.date);const m=metric(e.sets);const c=cmp(m,last&&metric(last.sets));
  const pb=bestMetric(e.key,s.date);return {e,last,m,c,pr:m&&pb&&m.kind===pb.kind&&m.v>pb.v+0.05}})}
function report(s){const rows=reportRows(s);if(!rows.length)return "";
  let h=`<div class="tbl-wrap"><table><thead><tr><th>Exercise</th><th>Today vs last</th><th>±</th></tr></thead><tbody>`;
  for(const r of rows){let b=r.c?badgeFor(r.c,r.m.kind):`<span class="badge b-new">NEW</span>`;if(r.pr)b+=` <span class="badge b-pr">PR</span>`;
    h+=`<tr><td>${esc(r.e.key)}</td><td>${esc(setsTxt(r.e.sets))}${r.last?`<div class="small muted">${fmtDate(r.last.date)}: ${esc(setsTxt(r.last.sets))}</div>`:""}</td><td>${b}</td></tr>`}
  return h+`</tbody></table></div>`}

export {autoTargets,blockWeeks,cleanT,defaults,effTarget,flushChanges,lastAt,logPlanChange,planEntry,queueCatchUp,report,reportRows,stallInfo,targetSet};
