// TRAIN tab
import {S} from "../core/state.js";
import {esc,fmtDate,r25,sid,today,wtxt} from "../core/util.js";
import {dayList,isBarbell,nextDay,planList,plates,restFor} from "../game/plan.js";
import {gymManager,gymOpts,gymT,lastBefore,mainGym,schedLabel,setsTxt,todayPlan,work} from "../game/stats.js";
import {crewNow,crewStrip} from "./crew.js";
import {session,sessionKeys,todaysSessions} from "../game/log.js";
import {blockWeeks,cleanT,defaults,effTarget,lastAt,report,targetSet} from "../game/targets.js";

/* "last time at 60 kg: 8/7/6" for the weight now in the box; updated live when + / − is tapped */
function setlineW(w,k){k=k||S.active;const last=lastBefore(k,S.date);if(!last)return "first time";const atW=lastAt(last,w);
  return atW.length?`last time at ${wtxt(w)}${+w?" kg":""}: <b>${atW.map(x=>x.r).join("/")}</b>`:`no ${wtxt(w)}${+w?" kg":""} sets last time`}
function viewTrain(){
  if(!S.day&&!S.showMenu){const t=todaysSessions().filter(w=>!w.finished);if(t.length)S.day=t[0].day}
  let s=S.showMenu?null:session();
  if(s&&s.finished&&!S.viewPast&&S.date===today()){s=null;S.day=null;S.active=null;S.showMenu=true}
  if(!s){const nd=nextDay();const tp=S.date===today()?todayPlan():{rest:false};
    const doneToday=todaysSessions(today()).filter(w=>w.finished&&(w.exercises||[]).some(e=>e.sets.length));
    return `${doneToday.map(w=>{const m=w.started&&w.ended?Math.round((new Date(w.ended)-new Date(w.started))/60000):null;return `<div class="pnl"><div class="row between"><div><span class="label">Today · done</span><h2>✔ ${esc(w.day.toUpperCase())}${m?` · ${m} MIN`:""}</h2></div><button class="btn small" data-report="${esc(sid(w.date,w.day))}">VIEW REPORT</button></div></div>`}).join("")}
    ${tp.rest?`<div class="pnl"><span class="label">${esc(schedLabel(S.profile.schedule))}</span><h2>REST DAY</h2><p>Recover today: hit your protein, walk, sleep 7–9 hours. Next up is <b style="color:var(--gold)">${esc(nd||"")}</b> tomorrow. You can still train below if your plan changed.</p></div>`:""}
      <div class="pnl start ${tp.rest?"flat":""}"><span class="label">${fmtDate(S.date)}</span><h2>${tp.rest?"TRAIN ANYWAY?":"START TRAINING"}</h2>
      <p class="small muted">Tap a day, or type "${esc((nd||"").toLowerCase())} day" to the coach above.</p>
      ${gymManager()}
      <div class="row">${dayList().map(d=>`<button class="btn ${d===nd?"":"alt"}" data-start="${esc(d)}">${esc(d.toUpperCase())}</button>`).join("")}</div>
      ${nd?`<span class="small muted">Up next: <b style="color:var(--gold)">${esc(nd)}</b></span>`:""}</div>
      ${S.date===today()?crewNow():""}
      ${((S.plan&&S.plan.changes)||[]).length?`<div class="pnl flat"><h2>PLAN UPDATES</h2><div class="feed">${S.plan.changes.slice(0,4).map(c=>`<div><span>${esc(c.text)}</span><span class="muted">${fmtDate(c.date)}</span></div>`).join("")}</div><span class="small muted">Block week ${blockWeeks()+1}. Your coach changes exercises when the numbers say so.</span></div>`:""}
      ${S.date===today()?`<details class="small"><summary class="muted" style="cursor:pointer">Forgot to log a workout? Add it to an earlier date</summary><div class="row" style="margin-top:8px"><input type="date" id="t-date" value="${S.date}" max="${today()}" aria-label="Workout date"></div></details>`
        :`<div class="row between"><span class="small muted">Logging for <b style="color:var(--gold)">${fmtDate(S.date)}</b></span><div class="row"><button class="btn small alt" id="t-today">BACK TO TODAY</button><input type="date" id="t-date" value="${S.date}" max="${today()}" aria-label="Workout date"></div></div>`}`}
  /* typed-but-unlogged weights belong to one workout: a different workout starts from its own defaults */
  {const id=sid(s.date,s.day);if(S.draftSid!==id){S.draft={};S.draftSid=id}}
  const keys=sessionKeys();const plan=planList();
  if(!S.active||!keys.includes(S.active)){S.active=keys.find(k=>{const e=s.exercises.find(x=>x.key===k);const p=plan.find(x=>x.key===k);return !e||work(e.sets).length<(p&&p.sets||3)})||keys[0]||null}
  const mins=s.started&&!s.finished?Math.max(0,Math.round((Date.now()-new Date(s.started))/60000)):null;
  const nWork=s.exercises.reduce((a,e)=>a+e.sets.length,0);
  let h=`<div class="row between"><div><h2>${esc(s.day.toUpperCase())} · ${fmtDate(s.date).toUpperCase()}</h2>${s.finished?`<span class="small muted">${esc(s.gym||mainGym())}</span>`:`<select id="gym-cur" aria-label="Gym" style="font-size:14px;padding:4px 6px;margin-top:4px">${gymOpts(s.gym||mainGym())}</select>`}</div><div class="row">${s.finished?`<span class="badge b-up">DONE</span>`:mins!=null?`<span class="small muted" id="elapsed">⏱ ${mins} min</span>`:""}${s.finished?"":`<button class="btn small alt" data-cancel="1">✕ CANCEL</button>`}</div></div>
  ${S.cancelAsk?`<div class="banner"><p>${nWork?`Delete this workout and its <b>${nWork} logged set${nWork>1?"s":""}</b>? This can't be undone.`:"Cancel this workout? Nothing has been logged yet."}</p><div class="row" style="margin-top:10px"><button class="btn small" id="cancel-yes">${nWork?"YES, DELETE IT":"YES, CANCEL"}</button><button class="btn small alt" id="cancel-no">KEEP TRAINING</button></div></div>`:""}`;
  if(!s.finished&&s.date===today())h+=crewStrip(s);
  if(s.finished)h+=report(s);
  const cn=S.plan&&(S.plan.dayNotes||{})[S.day];if(cn&&!s.finished)h+=`<div class="note"><b>Coach:</b> ${esc(cn)}</div>`;
  for(const k of keys){
    const p=plan.find(x=>x.key===k)||{};const e=s.exercises.find(x=>x.key===k)||{sets:[]};
    const last=lastBefore(k,S.date);const act=S.active===k;const n=work(e.sets).length;const done=p.sets&&n>=p.sets;
    const jl=S.justLogged&&S.justLogged.key===k&&Date.now()-S.justLogged.at<1500?S.justLogged:null;const fx=jl?` style="animation-delay:-${Date.now()-jl.at}ms"`:"";
    h+=`<div class="card ${act?"active":done?"done":""}"><button class="ex-head" data-act="${esc(k)}" aria-expanded="${act}">
        <div><div class="ex-name">${esc(k)}</div>${(()=>{const tt=gymT(p,k);return tt?`<div class="ex-target">▸ ${esc(cleanT(effTarget(tt,last)))}</div>`:""})()}<div class="ex-last">${last?`Last ${fmtDate(last.date)}: ${esc(setsTxt(last.sets))}`:"No previous record"}</div></div>
        <div class="ex-count${jl?" bump":""}"${fx}>${n}${p.sets?`<small>/${p.sets}</small>`:""}</div></button>`;
    if(!act&&e.sets.length)h+=`<div class="ex-today small">${esc(setsTxt(e.sets))}</div>`;
    if(act){const d=S.draft[k]||defaults({...e,key:k},last);S.draft[k]=d;
      const lw=last?work(last.sets):[];const tg=targetSet(k,n);
      const wuDone=e.sets.filter(x=>x.wu).map(x=>x.w+"x"+x.r);/* warm-ups follow today's target weight (not last time's), so they never go stale; heavy low-rep work gets a 5th step close to the work weight */
      const workW=work(e.sets).length?0:(tg&&+tg.w>0?+tg.w:lw[0]?lw[0].w:+d.w);const heavy=(tg&&tg.r!=null?+tg.r:+d.r||8)<=6;
      const warm=isBarbell(k)&&!work(e.sets).length&&workW>=40?(heavy?[[20,10],[r25(workW*.4),8],[r25(workW*.6),5],[r25(workW*.8),3],[r25(workW*.9),1]]:[[20,10],[r25(workW*.4),8],[r25(workW*.6),5],[r25(workW*.8),3]]).filter((x,i,a)=>x[0]>=20&&(i===0||x[0]>a[i-1][0])).filter(x=>!wuDone.includes(x[0]+"x"+x[1])):[];
      h+=`<div class="ex-body">
        <div class="setline">Set <b>${n+1}</b>${p.sets?` of ${p.sets}`:""}${tg?` · target <b>${wtxt(tg.w)} × ${tg.rTxt}</b>`:""} · <span id="setline-w">${setlineW(d.w,k)}</span></div>
        ${e.sets.length?`<div class="sets">${e.sets.map((x,i)=>`<span class="set ${x.wu?"wu":""}${jl&&jl.i===i?" new":""}"${jl&&jl.i===i?fx:""}>${wtxt(x.w)} × ${x.r}${x.rir!=null?` <small>RIR ${x.rir}</small>`:""}${x.wu?" <small>wu</small>":""}<button data-rm="${i}" aria-label="Remove set">×</button></span>`).join("")}</div>`:""}
        ${warm.length?`<div class="helper">${wuDone.length?"Next warm-up":"Warm-up"}: ${warm.map(x=>`<button data-wu="${x[0]},${x[1]}">${x[0]}×${x[1]}</button>`).join("")}<span>tap to log</span></div>`:""}
        <div class="logger">
          <div class="stepper"><span class="label">kg (0 = bodyweight)</span><div class="step"><button data-st="w" data-d="-2.5" aria-label="Less weight">−</button><input id="in-w" inputmode="decimal" value="${d.w}" aria-label="Weight"><button data-st="w" data-d="2.5" aria-label="More weight">+</button></div></div>
          <div class="stepper"><span class="label">Reps</span><div class="step"><button data-st="r" data-d="-1" aria-label="Fewer reps">−</button><input id="in-r" inputmode="numeric" value="${d.r}" aria-label="Reps"><button data-st="r" data-d="1" aria-label="More reps">+</button></div></div>
          ${isBarbell(k)?`<div class="helper full" id="plates">Plates per side: <b>${plates(+d.w||0)}</b></div>`:""}
          <div class="opts full"><label>RIR <select id="in-rir">${["","0","1","2","3","4"].map(o=>`<option value="${o}" ${String(d.rir)===o?"selected":""}>${o===""?"–":o}</option>`).join("")}</select></label>
            <label><input type="checkbox" id="in-wu" ${d.wu?"checked":""}> Warm-up</label><span class="small muted">Rest ${Math.round(restFor(k)/60*10)/10} min</span></div>
          <button class="btn full${jl?" logged":""}" id="log-set"${fx}>${jl?(done?"✔ LOGGED · EXERCISE DONE":`✔ LOGGED · SET ${n+1} NEXT`):"⚔ LOG SET +10 XP"}</button>
        </div></div>`}
    h+=`</div>`}
  h+=`<div class="add"><input id="new-ex" placeholder="Add exercise (name + machine/grip)" aria-label="New exercise"><button class="btn small alt" id="add-ex">ADD</button></div>
  <div class="field"><span class="label">Session notes</span><textarea id="s-notes" placeholder="Machine busy, low energy, any pain…">${esc(s.notes||"")}</textarea></div>
  ${s.finished?`<button class="btn alt" id="reopen">RESUME WORKOUT</button>`:`<button class="btn gold" id="finish">🏁 FINISH WORKOUT</button><button class="btn alt" data-cancel="1">✕ CANCEL WORKOUT</button>`}`;
  return h;
}

export {setlineW,viewTrain};
