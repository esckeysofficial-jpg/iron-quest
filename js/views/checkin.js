// Survey and 3-month check-in
import {$,AI,S} from "../core/state.js";
import {clone,dateObj,esc,fmtDate,isoDate,toast,today} from "../core/util.js";
import {dayList,planList} from "../game/plan.js";
import {foodTotals,history,schedLabel,setsTxt,work} from "../game/stats.js";
import {save} from "../core/sync.js";
import {savePlan} from "../game/log.js";
import {sanitizePlan} from "../game/plan-builder.js";
import {render} from "./render.js";
import {logPlanChange,stallInfo} from "../game/targets.js";
import {md,persistChat,pushMsg} from "../coach/chat.js";

/* ---------- survey & 3-month check-in ---------- */
const FOCUS=["Chest","Back","Shoulders","Arms","Legs","Glutes","Abs"];
function svDefault(){return {focus:[],length:60,equipment:"full",injuries:"",likes:"",dislikes:"",lifts:"",sleep:"7-8",stress:"medium",activity:"desk",diet:""}}
function curSV(){return S.checkin?S.checkin.sv:(S.reg&&S.reg.sv)}
function surveyHTML(sv){
  const one=(f,opts)=>`<div class="seg" role="group">${opts.map(([v,l])=>`<button type="button" data-sv="${f}" data-v="${v}" aria-pressed="${String(sv[f])===String(v)}">${l}</button>`).join("")}</div>`;
  const txt=(f,ph)=>`<input id="sv-${f}" value="${esc(sv[f]||"")}" placeholder="${esc(ph)}" maxlength="200">`;
  return `<div class="pnl"><span class="label">Training survey</span><h2>HELP YOUR COACH KNOW YOU</h2><p class="small muted">Your answers shape your plan: exercise choice, volume, session length and calories.</p>
  <div class="form">
    <div class="field full"><span class="label">Priority areas (pick any)</span><div class="seg">${FOCUS.map(m=>`<button type="button" data-svm="focus" data-v="${m}" aria-pressed="${(sv.focus||[]).includes(m)}">${m}</button>`).join("")}</div></div>
    <div class="field full"><span class="label">Time per workout</span>${one("length",[[45,"45 min"],[60,"60 min"],[75,"75 min"],[90,"90 min"]])}</div>
    <div class="field full"><span class="label">Where you train</span>${one("equipment",[["full","Full gym"],["basic","Basic gym"],["home","Home, dumbbells"]])}</div>
    <label class="field full"><span class="label">Injuries or pain to work around</span>${txt("injuries","e.g. left shoulder hurts on overhead press")}</label>
    <label class="field full"><span class="label">Exercises you like</span>${txt("likes","e.g. cable flyes, reverse pec deck")}</label>
    <label class="field full"><span class="label">Exercises you avoid</span>${txt("dislikes","e.g. face pulls, lunges")}</label>
    <label class="field full"><span class="label">Current best lifts (optional)</span>${txt("lifts","e.g. bench 72.5×6, squat 110×1, 12 pull-ups")}</label>
    <div class="field full"><span class="label">Sleep per night</span>${one("sleep",[["<6","Under 6 h"],["6-7","6–7 h"],["7-8","7–8 h"],["8+","8+ h"]])}</div>
    <div class="field full"><span class="label">Stress level</span>${one("stress",[["low","Low"],["medium","Medium"],["high","High"]])}</div>
    <div class="field full"><span class="label">Daily activity outside the gym</span>${one("activity",[["desk","Desk job"],["mixed","On my feet"],["physical","Physical work"]])}</div>
    <label class="field full"><span class="label">Food preferences or restrictions</span>${txt("diet","e.g. no restrictions, lactose-free")}</label>
  </div></div>`}
function readSurvey(){const sv=curSV();if(!sv)return;for(const f of ["injuries","likes","dislikes","lifts","diet"])if($("sv-"+f))sv[f]=$("sv-"+f).value.trim();
  if(S.checkin)for(const f of ["working","notWorking","changes"])if($("ci-"+f))S.checkin[f]=$("ci-"+f).value.trim()}
function surveyText(sv){if(!sv)return "no survey yet";return `priority areas ${(sv.focus||[]).join(", ")||"none"}; ${sv.length} min per workout; equipment ${sv.equipment}; injuries/limits: ${sv.injuries||"none"}; likes: ${sv.likes||"-"}; avoids: ${sv.dislikes||"-"}; current lifts: ${sv.lifts||"-"}; sleep ${sv.sleep} h; stress ${sv.stress}; daily activity ${sv.activity}; food: ${sv.diet||"no restrictions"}`}
function exPerDay(sv){const l=+(sv&&sv.length)||60;return l<=45?"4":l<=60?"5":l<=75?"5–6":"6–7"}
function checkinDue(){const pr=S.profile||{};if(!pr.survey)return {due:true,first:true};const last=pr.lastCheckin||pr.survey.date||(pr.created||"").slice(0,10)||today();
  const days=Math.floor((dateObj(today())-dateObj(last))/864e5);return {due:days>=90,days,next:90-days}}
function progressSummary(days){const since=isoDate(Date.now()-days*864e5);
  const ws=Object.values(S.workouts).filter(w=>w.date>=since&&(w.exercises||[]).some(e=>work(e.sets).length));const lines=[`Workouts in the last ${days} days: ${ws.length}`];
  const keys=[...new Set(ws.flatMap(w=>w.exercises.filter(e=>work(e.sets).length).map(e=>e.key)))];
  for(const k of keys.slice(0,30)){const h=history(k).filter(r=>r.date>=since);if(!h.length)continue;const st=stallInfo(k);
    lines.push(`${k}: first ${h[0].date} ${setsTxt(work(h[0].sets))} → latest ${h[h.length-1].date} ${setsTxt(work(h[h.length-1].sets))}; ${st.since} sessions since last best`)}
  const bw=Object.values(S.body).filter(b=>b.weight&&b.date>=since).sort((a,b)=>a.date<b.date?-1:1);if(bw.length)lines.push(`Bodyweight: ${bw[0].date} ${bw[0].weight} kg → ${bw[bw.length-1].date} ${bw[bw.length-1].weight} kg`);
  const wa=Object.values(S.body).filter(b=>b.waist&&b.date>=since).sort((a,b)=>a.date<b.date?-1:1);if(wa.length)lines.push(`Waist: ${wa[0].waist} → ${wa[wa.length-1].waist} cm`);
  const md=Object.values(S.meals).filter(m=>m.date>=since);if(md.length){const pm=(S.plan&&S.plan.proteinMin)||150;lines.push(`Food logged ${md.length} days; protein target hit on ${md.filter(m=>foodTotals(m).prot>=pm).length}`)}
  return lines.join("\n")}
function startCheckin(){const pr=S.profile||{};S.checkin={sv:pr.survey?clone(pr.survey):svDefault(),first:!pr.survey,rating:null,working:"",notWorking:"",changes:"",status:"form",result:null};window.scrollTo(0,0);render()}
function viewCheckin(){const c=S.checkin;
  if(c.status==="running")return `<div class="pnl"><span class="label">${c.first?"Training survey":"3-month check-in"}</span><h2>COACH IS ANALYZING…</h2><p>Reading your workouts, weight and answers, then building your next plan. This takes about a minute.</p></div>`;
  if(c.status==="done"){const r=c.result||{};const pl=r.plan;
    return `<div class="pnl"><span class="label">${c.first?"Training survey":"3-month check-in"} · ${fmtDate(today())}</span><h2>COACH ANALYSIS</h2><div class="note">${md(r.analysis||"Survey saved.")}</div></div>
    ${pl?`<div class="pnl flat"><h2>PROPOSED PLAN</h2>${pl.dayOrder.map(d=>`<div><b style="color:var(--gold)">${esc(d)}</b><div class="small">${(pl.days[d]||[]).map(e=>`${esc(e.key)} <span class="muted">· ${e.sets}× · ${esc(e.target)}</span>`).join("<br>")}</div></div>`).join("")}
      <p class="small muted">${pl.kcal} kcal · protein ${pl.proteinMin}–${pl.proteinMax} g</p>
      <button class="btn" id="ci-apply">APPLY NEW PLAN</button><button class="btn alt" id="ci-keep">KEEP MY CURRENT PLAN</button></div>`
      :`<button class="btn" id="ci-keep">BACK</button>`}`}
  return `<div class="pnl"><span class="label">${c.first?"Training survey":"3-month check-in"}</span><h2>${c.first?"TELL YOUR COACH ABOUT YOU":"TIME FOR YOUR CHECK-IN"}</h2>
    <p class="small muted">${c.first?"Answer once. Your coach uses it to tailor your plan.":"Every 3 months your coach reviews your progress and adjusts your plan. Update anything that changed."}</p></div>
    ${c.first?"":`<div class="pnl"><div class="form">
      <div class="field full"><span class="label">How happy are you with your progress?</span><div class="seg">${[1,2,3,4,5].map(n=>`<button type="button" data-rate="${n}" aria-pressed="${c.rating===n}">${n}</button>`).join("")}</div><span class="small muted">1 = not at all · 5 = very happy</span></div>
      <label class="field full"><span class="label">What worked well?</span><input id="ci-working" value="${esc(c.working)}" maxlength="300"></label>
      <label class="field full"><span class="label">What didn't work?</span><input id="ci-notWorking" value="${esc(c.notWorking)}" maxlength="300"></label>
      <label class="field full"><span class="label">Anything changed? (goal, schedule, job, injuries)</span><input id="ci-changes" value="${esc(c.changes)}" maxlength="300"></label></div></div>`}
    ${surveyHTML(c.sv)}
    <div class="pnl flat"><button class="btn" id="ci-run">${AI.fn?"⚔ ANALYZE & ADJUST MY PLAN":"SAVE ANSWERS"}</button><button class="btn alt" id="ci-cancel">LATER</button></div>`}
async function runCheckin(){readSurvey();const c=S.checkin;const pr=S.profile||{};const sv={...c.sv,date:today()};
  const entry={date:today(),survey:sv,rating:c.rating,working:c.working,notWorking:c.notWorking,changes:c.changes,first:c.first};
  S.profile={...pr,survey:sv,lastCheckin:today(),checkins:[...(pr.checkins||[]),entry].slice(-12)};save("profile",S.profile);
  if(!AI.fn){c.status="done";c.result={analysis:"Answers saved. The AI coach is offline in this view, so your plan wasn't changed."};render();return}
  c.status="running";render();
  try{const res=await AI.fn.json(`You are a professional strength coach doing a ${c.first?"first training survey review":"3-month check-in"} for ${pr.name||"the athlete"}. Analyze the data and propose the next training plan. Reply with ONLY JSON:
{"analysis":"markdown, max 150 words: what improved, what stalled and why, what you are changing and why","plan":{"dayOrder":[day names],"days":{"<day>":[{"key":"exercise name incl. equipment","sets":3,"target":"concrete target","muscle":"chest|back|shoulders|biceps|triceps|quads|hamstrings|glutes|calves|core"}]},"dayNotes":{"<day>":"one line"},"coachNote":"one line","kcal":number,"proteinMin":number,"proteinMax":number}}
Profile: ${JSON.stringify({sex:pr.sex,age:pr.age,height_cm:pr.height,start_weight:pr.startWeight,goal_weight:pr.goalWeight,goal:pr.goal,experience:pr.experience,schedule:schedLabel(pr.schedule)})}
Survey: ${surveyText(sv)}
${c.first?"":`Reflection: satisfaction ${c.rating||"?"}/5; worked: ${c.working||"-"}; didn't work: ${c.notWorking||"-"}; changes: ${c.changes||"-"}`}
Agreed coaching rules: ${(S.plan&&S.plan.coachRules)||"none"}
Current plan: ${JSON.stringify({dayOrder:dayList(),days:S.plan&&S.plan.days,kcal:S.plan&&S.plan.kcal,protein:[S.plan&&S.plan.proteinMin,S.plan&&S.plan.proteinMax]})}
Progress: ${progressSummary(90)}
Rules: keep exercises that are progressing and exact exercise names for them; swap stalled ones (3+ sessions since best) for close variations; keep benchmark lifts (bench, squat, pull-ups) unless injured; respect injuries, avoided exercises, equipment and session length (${exPerDay(sv)} exercises per day); add volume for priority areas; set concrete targets from history (e.g. "75 kg × 6/6/6/6"); keep day names unless the schedule changed. On a cut aim for 0.4–0.6 kg/week loss; if loss stalled 3+ weeks lower calories by 100–150. If there is little data, say so and keep changes small.`,{modelTier:"complex"});
    const pl=res&&res.plan?sanitizePlan(res.plan,S.plan):null;c.result={analysis:String((res&&res.analysis)||""),plan:pl&&pl!==S.plan?pl:null}}
  catch(e){c.result={analysis:"The coach couldn't finish the analysis right now. Your answers are saved; open the check-in again later to retry."}}
  c.status="done";render();window.scrollTo(0,0)}
function notePlanChange(why){S.changeQ=[];const sum=dayList().map(d=>`**${d}:** ${planList(d).map(p=>p.key).join(", ")}`).join("\n");
  pushMsg("a",`📋 ${why}. From now on I coach from this plan:\n${sum}`);persistChat()}
function applyCheckinPlan(){const pl=S.checkin.result.plan;const same=JSON.stringify(pl.dayOrder)===JSON.stringify(dayList());
  const np={...S.plan,...pl,blockStart:today()};if(!same){np.nextDay=pl.dayOrder[0];np.nextDayAt=today()}
  S.plan=np;logPlanChange(S.checkin.first?"Plan tailored from your survey":"3-month check-in: new training block");savePlan();notePlanChange(S.checkin.first?"Plan tailored from your survey":"New plan from your 3-month check-in");S.checkin=null;S.tab="train";S.showMenu=true;toast("NEW PLAN READY",true);render()}

export {applyCheckinPlan,checkinDue,curSV,exPerDay,notePlanChange,readSurvey,runCheckin,startCheckin,surveyHTML,surveyText,svDefault,viewCheckin};
