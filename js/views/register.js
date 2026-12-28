// New player registration
import {$,AI,S} from "../core/state.js";
import {P,clone,esc,toast,today} from "../core/util.js";
import {WD,perWeek,schedLabel} from "../game/stats.js";
import {LOOK} from "../game/sprites.js";
import {save} from "../core/sync.js";
import {SITE} from "../core/site.js";
import {gymName} from "../game/stats.js";
import {savePlan} from "../game/log.js";
import {SPLITS,sanitizePlan,suggestSplit,templatePlan} from "../game/plan-builder.js";
import {render} from "./render.js";
import {exPerDay,notePlanChange,readSurvey,surveyHTML,surveyText,svDefault} from "./checkin.js";

function viewRegister(){
  const ed=S.editing&&S.profile;
  if(!S.reg){const p=ed?clone(S.profile):{};S.reg={name:p.name||"",sex:p.sex||"m",age:p.age||"",height:p.height||"",weight:p.weight||p.startWeight||"",goalWeight:p.goalWeight||"",goal:p.goal||"cut",experience:p.experience||"intermediate",sched:p.schedule?clone(p.schedule):{type:"cycle",on:3,off:1},split:p.split||"",countPlant:p.countPlant??true,gymName:"",look:p.look||{skin:1,hair:1,outfit:0,style:"short",top:false},confirm:false,coachMode:p.coachMode||"app",sv:p.survey?clone(p.survey):svDefault()}}
  const r=S.reg;const split=r.split||suggestSplit(perWeek(r.sched));const sc=r.sched;
  const seg=(field,opts)=>`<div class="seg" role="group">${opts.map(([v,l])=>`<button type="button" data-seg="${field}" data-v="${v}" aria-pressed="${String(r[field])===String(v)}">${l}</button>`).join("")}</div>`;
  const sw=part=>`<div class="swatches">${LOOK[part].map((c,i)=>`<button type="button" data-look="${part}" data-v="${i}" style="background:${c}" aria-label="${part} ${i+1}" aria-pressed="${r.look[part]===i}"></button>`).join("")}</div>`;
  return `<div class="pnl"><span class="label">${ed?"Edit player":"New player"}</span><h2>${ed?"YOUR PROFILE":"CREATE YOUR HERO"}</h2>
    ${ed?"":SITE?`<p class="small muted">Your progress is saved to your account, so it's there on every phone and computer where you sign in.</p>`:`<p class="small muted">Your log, food and coach chat are saved to your claude.ai account${S.who?` (<b>${esc(S.who)}</b>)`:""}, so they're on every phone and computer where you sign in. Already have a player? Check you're signed in to the same Claude account.</p>`}
    <div class="hero"><canvas id="prev-cv" class="sprite" width="64" height="96" aria-label="Character preview"></canvas>
      <div style="display:flex;flex-direction:column;gap:10px;min-width:0">
        <div class="field"><span class="label">Skin</span>${sw("skin")}</div>
        <div class="field"><span class="label">Hair</span>${sw("hair")}</div>
        <div class="field"><span class="label">Outfit</span>${sw("outfit")}</div>
        <div class="seg">${[["short","Short hair"],["long","Long hair"]].map(([v,l])=>`<button type="button" data-lookstyle="${v}" aria-pressed="${r.look.style===v}">${l}</button>`).join("")}<button type="button" id="look-top" aria-pressed="${!!r.look.top}">Top</button></div>
      </div></div></div>
  <div class="pnl"><div class="form">
    <label class="field full"><span class="label">Hero name</span><input id="r-name" value="${esc(r.name)}" maxlength="20" placeholder="Your name"></label>
    ${SITE&&!ed?`<label class="field full"><span class="label">Your gym</span><input id="r-gym" value="${esc(r.gymName)}" maxlength="40" placeholder="Name and area, e.g. Lemon Skanstes"><span class="small muted">You decide later whether others see it.</span></label>`:""}
    <div class="field full"><span class="label">Sex</span>${seg("sex",[["m","Male"],["f","Female"]])}</div>
    <label class="field"><span class="label">Age</span><input id="r-age" inputmode="numeric" value="${esc(r.age)}"></label>
    <label class="field"><span class="label">Height cm</span><input id="r-height" inputmode="numeric" value="${esc(r.height)}"></label>
    <label class="field"><span class="label">Weight kg</span><input id="r-weight" inputmode="decimal" value="${esc(r.weight)}"></label>
    <label class="field"><span class="label">Goal weight kg</span><input id="r-goalw" inputmode="decimal" value="${esc(r.goalWeight)}"></label>
    <div class="field full"><span class="label">Goal</span>${seg("goal",[["cut","Lose fat"],["recomp","Recomp"],["bulk","Build muscle"]])}</div>
    <div class="field full"><span class="label">Experience</span>${seg("experience",[["beginner","Under 1 year"],["intermediate","1–3 years"],["advanced","3+ years"]])}</div>
    <div class="field full"><span class="label">Training schedule</span><div class="seg">${[["3:1","3 on / 1 off"],["2:1","2 on / 1 off"],["1:1","1 on / 1 off"],["5:2","5 on / 2 off"],["weekly","Fixed weekdays"]].map(([v,l])=>`<button type="button" data-sched="${v}" aria-pressed="${v==="weekly"?sc.type==="weekly":sc.type==="cycle"&&v===sc.on+":"+sc.off}">${l}</button>`).join("")}</div>
      ${sc.type==="weekly"?`<div class="seg">${WD.map((d,i)=>`<button type="button" data-wd="${i}" aria-pressed="${(sc.days||[]).includes(i)}">${d}</button>`).join("")}</div>`:""}
      <span class="small muted">About ${perWeek(sc)} workouts a week. Days rotate through your split, rest days follow the pattern.</span></div>
    ${ed&&!r.confirm?"":`<div class="field full"><span class="label">Split</span><div class="seg">${Object.entries(SPLITS).map(([k,v])=>`<button type="button" data-split="${k}" aria-pressed="${split===k}">${v.name}${k===suggestSplit(perWeek(sc))?" ★":""}</button>`).join("")}</div><span class="small muted">★ fits your schedule</span></div>`}
    <label class="opts full"><input type="checkbox" id="r-plant" ${r.countPlant?"checked":""}> Count plant protein (bread, oats, beans) in my protein total</label>
    ${ed&&!SITE?`<label class="opts full"><input type="checkbox" id="r-mirror" ${r.coachMode==="chat"?"checked":""}> My coach is my Claude chat (the in-app coach doesn't reply; this box mirrors the chat)</label>`:""}
  </div></div>
  ${ed?"":surveyHTML(r.sv)}
  <div class="pnl flat">
    ${ed?`<button class="btn" id="r-save">SAVE PROFILE</button><button class="btn alt" id="r-rebuild">${r.confirm?"TAP AGAIN: REPLACE MY PLAN":"SAVE & BUILD A NEW PLAN"}</button><button class="btn alt" id="r-cancel">CANCEL</button>${r.confirm?`<p class="small muted">Your current exercises and targets will be replaced. Your logged history stays.</p>`:""}`
      :`${AI.fn?`<button class="btn" id="r-ai">⚔ LET COACH BUILD MY PLAN</button>`:""}<button class="btn ${AI.fn?"alt":""}" id="r-tpl">START WITH STANDARD PLAN</button>
      <label class="btn alt" style="text-align:center;cursor:pointer">⬆ I HAVE A BACKUP FILE<input type="file" id="r-import" accept=".json,application/json" hidden></label>
      <p class="small muted">${AI.fn?"The coach writes a plan for your goal and days (about 30–60 seconds). The standard plan is instant.":SITE?"You can change any exercise later.":"Your coach can adjust the plan once you start."}</p>`}
  </div>`;
}
function readReg(){const r=S.reg;if(!r)return r;const v=id=>$(id)?$(id).value.trim():null;
  const set=(k,id,f)=>{const x=v(id);if(x!==null)r[k]=f?f(x):x};set("name","r-name");set("gymName","r-gym",gymName);set("age","r-age");set("height","r-height");set("weight","r-weight",x=>x.replace(",","."));set("goalWeight","r-goalw",x=>x.replace(",","."));
  if($("r-plant"))r.countPlant=$("r-plant").checked;if($("r-mirror"))r.coachMode=$("r-mirror").checked?"chat":"app";readSurvey();return r}
function regProfile(){const r=readReg();if(!r.name){toast("ENTER A HERO NAME");return null}if(!(+r.weight>30)){toast("ENTER YOUR WEIGHT");return null}if(SITE&&!S.editing&&!r.gymName){toast("ENTER YOUR GYM");return null}
  const old=S.profile||{};return {...old,name:r.name.slice(0,20),sex:r.sex,age:+r.age||null,height:+r.height||null,startWeight:old.startWeight||+r.weight,weight:+r.weight,goalWeight:+r.goalWeight||+r.weight,goal:r.goal,experience:r.experience,schedule:r.sched,...(S.editing?{}:{survey:{...r.sv,date:today()},lastCheckin:today()}),daysPerWeek:perWeek(r.sched),split:r.split||old.split||suggestSplit(perWeek(r.sched)),countPlant:!!r.countPlant,coachMode:r.coachMode||old.coachMode||"app",look:r.look,created:old.created||new Date().toISOString()}}
async function finishRegister(useAI){
  if(S.writeDenied&&!S.editing){toast("YOUR ACCOUNT CAN'T SAVE HERE YET",true);window.scrollTo(0,0);return}
  if(!S.editing&&S.db){try{const ex=await S.db.doc(P("profile")).get();if(ex.exists){S.profile=clone(ex.data());S.reg=null;toast(`WELCOME BACK, ${String(S.profile.name||"").toUpperCase()}!`,true);S.tab="hero";render();return}}catch(e){}}
  const pr=regProfile();if(!pr)return;const tpl=templatePlan(pr);if(S.editing&&S.plan&&S.plan.gyms){tpl.gyms=S.plan.gyms;tpl.mainGym=S.plan.mainGym}if(SITE&&!S.editing){tpl.gyms=[S.reg.gymName];tpl.mainGym=S.reg.gymName}let plan=tpl;
  if(S.editing&&S.plan&&S.plan.coachRules)tpl.coachRules=S.plan.coachRules;
  if(useAI&&AI.fn){["r-ai","r-tpl","r-rebuild"].forEach(id=>{if($(id))$(id).disabled=true});const b=$("r-ai")||$("r-rebuild");if(b)b.textContent="COACH IS WRITING YOUR PLAN…";
    try{const ai=await AI.fn.json(`Build a gym training plan for this person and reply with ONLY JSON.
Person: ${JSON.stringify({sex:pr.sex,age:pr.age,height_cm:pr.height,weight_kg:pr.weight,goal_weight_kg:pr.goalWeight,goal:pr.goal,experience:pr.experience,days_per_week:pr.daysPerWeek,schedule:schedLabel(pr.schedule)})}
Survey: ${surveyText(pr.survey)}
Use this split and these exact day names: ${JSON.stringify(Object.keys(tpl.days))}.
Shape: {"dayOrder":[day names],"days":{"<day name>":[{"key":"exercise name incl. equipment, e.g. Incline DB press (kg each)","sets":3,"target":"short target e.g. 8–12 reps, 2 in reserve","muscle":"chest|back|shoulders|biceps|triceps|quads|hamstrings|glutes|calves|core"}]},"dayNotes":{"<day name>":"one short line"},"coachNote":"one short line for the goal","kcal":number,"proteinMin":number,"proteinMax":number}
Rules: ${exPerDay(pr.survey)} exercises per day (fits their session length), big compound lifts first. Respect injuries, avoided exercises and equipment; include liked exercises where sensible; add a set or exercise for priority areas; use their current lifts to set starting weights where given. When included, name these lifts exactly "Barbell bench press", "Back squat", "Pull-ups (bodyweight)". No history exists yet, so targets are rep ranges with reps in reserve. Suggested calories ${tpl.kcal}, protein ${tpl.proteinMin}–${tpl.proteinMax} g; change only if clearly wrong. Starting template: ${JSON.stringify(tpl.days)}`,{modelTier:"default"});
      plan=sanitizePlan(ai,tpl)}catch(e){toast("COACH UNAVAILABLE · STANDARD PLAN USED")}}
  if(!S.editing&&S.db){try{await S.db.doc(P("profile")).set(pr);const chk=await S.db.doc(P("profile")).get();if(!chk.exists)throw {code:"invalid_argument"}}
    catch(e){S.writeDenied=true;["r-ai","r-tpl"].forEach(id=>{if($(id))$(id).disabled=false});toast("COULDN'T SAVE YOUR PLAYER",true);render();window.scrollTo(0,0);return}}
  S.profile=pr;S.plan=plan;save("profile",pr);save("plan",plan);
  if(!S.body[today()]&&pr.weight){const b={date:today(),weight:pr.weight};S.body[today()]=b;save("log/body/"+today(),b)}
  const wasEdit=S.editing;if(wasEdit){S.plan={...S.plan,changes:[{date:today(),text:"New plan built from profile edit"},...((S.plan&&S.plan.changes)||[])].slice(0,20)};savePlan();notePlanChange("Your plan was rebuilt from your updated profile")}S.reg=null;S.editing=false;S.tab=wasEdit?"train":SITE?"crew":"hero";toast(wasEdit?"NEW PLAN READY":`WELCOME, ${pr.name.toUpperCase()}!`,true);render()}

export {finishRegister,readReg,regProfile,viewRegister};
