// Coach chat, set parsing, workout report, AI calls
import {$,AI,S} from "../core/state.js";
import {P,clone,dateObj,esc,fmtDate,sid,toast,today,wtxt} from "../core/util.js";
import {dayList,nextDay,normDay,planList} from "../game/plan.js";
import {badgeFor,cmp,foodTotals,history,metric,setsTxt,weekVolume,work} from "../game/stats.js";
import {save} from "../core/sync.js";
import {fitSessionToGym,isoShift,logSet,savePlan,session,sessionKeys,sessionOrBlank,startSession,writeSession} from "../game/log.js";
import {render} from "../views/render.js";
import {flushChanges,planEntry,reportRows,stallInfo} from "../game/targets.js";
import {go} from "../views/bind.js";
import {askGym,needsGym,setGym} from "../views/gym-ask.js";
import {getTools,rules,stateText} from "./prompt.js";
import {setProblem} from "../game/validate.js";

/* --- chat UI --- */
function md(t){return esc(t).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/^[-•]\s?/gm,"▸ ").replace(/\n/g,"<br>")}
function briefFor(day){const b=(S.briefings||{})[isoShift(day,-1)];return b&&b.text?`<div class="msg a" style="border-color:var(--xp)"><span class="label" style="color:var(--xp);display:block;margin-bottom:4px">🌙 Evening briefing · ${fmtDate(b.date)}</span>${md(b.text)}</div>`:""}
function renderMsgs(){const box=$("msgs");const list=S.chat.slice(-40);
  if(!list.length&&AI.mirror){box.innerHTML=`<div class="msg sys">Your coach is your Claude chat; everything you discuss there shows up here. You can still log here: type what you ate (or send a photo), x12, 72.5x6 or your weight.</div>`;return}
  if(!list.length&&!(S.older&&S.older.length)){const nd=nextDay();box.innerHTML=(S.db?`<button type="button" class="msg sys" id="older-btn" style="border:2px dashed var(--line);background:none;cursor:pointer">▲ Show earlier days</button>`:"")+briefFor(today())+`<div class="msg sys">Type “${esc((nd||"push").toLowerCase())} day” to start. During the workout send sets like x12 or 72.5x6${AI.fn?", or ask me anything":""}.</div>`;const ob=$("older-btn");if(ob)ob.onclick=loadOlder;return}
  const older=(S.older||[]).map(o=>`<div class="msg sys">— ${fmtDate(o.date)} —</div>`+briefFor(o.date)+o.msgs.map(m=>`<div class="msg ${m.r==="u"?"u":m.r==="a"?"a":"sys"}" style="opacity:.75">${m.r==="a"?md(m.t):esc(m.t)}</div>`).join("")).join("");
  const more=S.db?`<button type="button" class="msg sys" id="older-btn" style="border:2px dashed var(--line);background:none;cursor:pointer">${S.olderLoading?"Loading…":S.olderDone?"No earlier chats":"▲ Show earlier days"}</button>`:"";
  box.innerHTML=more+older+(S.older&&S.older.length?`<div class="msg sys">— Today —</div>`:"")+briefFor(today())+list.map(m=>`<div class="msg ${m.r}" ${m.live?'id="live"':""}>${m.r==="a"?md(m.t||"Thinking…"):esc(m.t)}</div>`).join("");
  const ob=$("older-btn");if(ob)ob.onclick=loadOlder;
  if(!S._keepScroll)box.scrollTop=box.scrollHeight;S._keepScroll=false}
async function loadOlder(){if(S.olderLoading||S.olderDone||!S.db)return;S.olderLoading=true;S._keepScroll=true;renderMsgs();
  let d=S.olderFrom||today();let found=null;
  for(let k=0;k<30&&!found;k++){d=isoShift(d,-1);try{const doc=await S.db.doc(P("log/chats/"+d)).get();if(doc.exists&&(doc.data().msgs||[]).length)found={date:d,msgs:doc.data().msgs}}catch(e){break}}
  S.olderFrom=d;S.olderLoading=false;if(found)S.older=[found,...(S.older||[])];else S.olderDone=true;S._keepScroll=true;renderMsgs();const box=$("msgs");if(box)box.scrollTop=0}
function pushMsg(r,t,extra){const m={r,t,...(extra||{})};S.chat.push(m);renderMsgs();return m}
function persistChat(){save("log/chats/"+today(),{date:today(),msgs:S.chat.filter(m=>!m.live&&m.t&&!m.local).slice(-150).map(m=>({r:m.r,t:m.t}))})}
/* Coach mode: "app" = the in-app AI answers; "chat" = the coach lives in the player's Claude chat and this box mirrors it */
function applyCoachMode(){const mirror=!!(S.profile&&S.profile.coachMode==="chat");AI.mirror=mirror;
  if(mirror&&AI.fn){AI.saved=AI.fn;AI.fn=null}else if(!mirror&&!AI.fn&&AI.saved){AI.fn=AI.saved;AI.saved=null}}
function note(t){pushMsg("sys",t,{local:true})}
/* In "chat" coach mode the app still logs what you type (food, sets, weight) — it just doesn't coach. */
function logOnly(text,photo,extra){aiChain=aiChain.then(()=>_logOnly(text,photo,extra||{})).catch(()=>{});return aiChain}
async function _logOnly(text,photo,extra){const fn=AI.saved;if(!fn)return;AI.busy=true;coachChrome();const bubble=pushMsg("a","",{live:true});
  const keep=["log_food","log_meal_template","save_meal_template","log_set","edit_set","log_body","start_session","set_active"];
  const tools=getTools().filter(t=>keep.includes(t.name));
  const rules=`You are the in-app assistant of the Iron Quest gym app for ${(S.profile&&S.profile.name)||"the athlete"}. His main coach is his Claude chat, which decides program changes; you work from the same data and rules, so never contradict the plan.
YOU DO:
- Log what he reports with the tools. Food: estimate portions transparently (raw vs cooked weight matters), call log_food once per item (estimate=true when estimated, plant=true for plant-protein foods: oats, bread, potatoes, fries, rice, pasta, legumes). Saved meal names (${S.templates.map(t=>t.name).join(", ")||"none"}) → log_meal_template. "Add to my meals" / "save as a meal" = save_meal_template ONLY, do not log it to today. Sets: "x12" = 12 reps at the last weight of the active exercise, "72.5x6" = 72.5 kg × 6, log_set with exact names from STATE. Weigh-ins → log_body.
- Answer questions from the app data: what's in a training day and its targets (FULL PLAN), what he did last time, today's food totals and what's left, weight history, next day in the rotation, saved meals. During a workout, give the next set (weight, reps, rest) straight from the plan target and last results.
YOU DON'T: change the program, targets or exercises, or give new long-term advice. For those reply in one line: "Program changes happen in your Claude chat, ask there."
${(()=>{const b=(S.briefings||{})[isoShift(today(),-1)];return b&&b.text?"LAST NIGHT'S EVENING BRIEFING (you wrote it; it is the first message in today's chat; stay consistent with it):\n"+b.text.slice(0,1500)+"\n\n":""})()}VOICE (his choice, modelled on experienced bodybuilding coaches like Dukhota and Nikulin breaking down a lifter\u0027s training): talk like a seasoned coach giving an honest breakdown, not a report. Blunt and direct, no sugar-coating and no empty praise. Say what you actually think: what is working and WHY it works (mechanism: tension, pump, volume, proximity to failure, recovery, food), what is a mistake and why, and what you would do instead. Back opinions with practical experience-style reasoning, and call out bad habits plainly (skipped logging, alcohol, too-long sessions, under-eating protein). Short, punchy, conversational. NO RECAPS: the workout cards already show every exercise, target and set, so never retell the program or re-list what he did unless he asks. Each reply must add something he cannot see on the screen: the reason behind a target, a technique or rest cue, an adjustment based on how today is going, or the link to food, sleep and bodyweight. REST TIMER: after every logged set the app starts the rest timer automatically with the exercise's "rest timer" value in STATE. When you mention rest, quote exactly that value (e.g. 150 s = 2.5 min). If you want a different rest, call set_rest first, then say the new value. Never state a rest that differs from the timer. NUTRITION TARGETS: whenever you set or change his calories or protein target, call set_nutrition in the same reply; never just say a new number. STYLE: plain text, short (max ~6 lines), no bold or headings. Never say something was logged unless the tool returned success. After logging food, give the day's totals vs ${(S.plan&&S.plan.kcal)||2250} kcal and ${(S.plan&&S.plan.proteinMin)||150}-${(S.plan&&S.plan.proteinMax)||170} g counted protein.`;
  try{const r=await fn([{role:"user",content:rules},{role:"user",content:`STATE:
${stateText()}
FULL PLAN:
${dayList().map(d=>`${d}: `+planList(d).map(p=>`${p.key}${p.gyms&&p.gyms.length?" [only at: "+p.gyms.join(", ")+"]":""} ${p.sets||"?"} sets, target ${p.target||"-"}${p.gymTargets&&Object.keys(p.gymTargets).length?" [this target is for the main gym; other gyms: "+Object.entries(p.gymTargets).map(([g,t])=>g+" = "+t).join(" | ")+"]":""}`).join("; ")+((S.plan.dayNotes||{})[d]?` (note: ${S.plan.dayNotes[d]})`:"")).join("\n")}

${extra.note?extra.note+"\n\n":""}MESSAGE: ${text||"(photo of food)"}`}],{cache:false,modelTier:(extra.tier==="quick"?"default":"complex"),tools:tools.slice(0,AI.tools||tools.length),...(photo&&AI.images?{images:photo}:{}),onText:({text})=>{bubble.t=text;if(extra.hook)extra.hook(text,false);const el=$("live");if(el)el.innerHTML=md(text)}});bubble.t=r.text;if(extra.hook)extra.hook(r.text,true)}
  catch(e){bubble.t=(e&&e.text)||"Couldn't answer right now. Try again, or send it in your Claude chat.";if(extra.hook)extra.hook(bubble.t,false)}
  finally{delete bubble.live;AI.busy=false;renderMsgs();coachChrome();persistChat()}}
function weeklyCheck(){if(S._wk||!AI.fn||AI.busy||!S.profile||!S.plan||S.editing||S.checkin)return;const p=S.plan;const last=p.lastAutoReview||p.blockStart||"";
  const days=last?Math.floor((dateObj(today())-dateObj(last))/864e5):99;const s=session();if(days<7||(s&&!s.finished))return;
  const since=last||"0000";const n=Object.values(S.workouts).filter(w=>w.date>=since&&(w.exercises||[]).some(e=>work(e.sets).length)).length;if(n<3)return;
  S._wk=true;S.plan={...p,lastAutoReview:today()};savePlan();pushMsg("u","🗓 Weekly program check");
  askAI("Weekly program check.",`[Automatic weekly check of the training program (${n} workouts since ${last||"the start"}). Look at PLAN STATUS for every day, weekly sets per muscle, recent results, the survey and AGREED rules. If something should change (stalled 3+ sessions, volume too low/high, pain, equipment), change it with update_target / replace_exercise / remove_exercise (max 2 exercise swaps) and explain each change in one short line. If nothing needs changing, say so in one line and name the one thing to push this week. Plain text, short.]`,"default")}
function coachChrome(){
  const show=!!S.profile&&!S.editing&&(S.tab==="train"||S.tab==="food");$("coach").hidden=!show;if(!show)return;
  if(S.tab==="train"&&!S._wk)setTimeout(weeklyCheck,1500);
  const s=session();const inp=$("chat-in");const nd=nextDay();
  inp.placeholder=S.tab==="food"?"What did you eat? e.g. 3 eggs + oats":(s&&!s.finished?"x12 · 72.5x6 · or ask anything":`${(nd||"push").toLowerCase()} day`);
  $("ai-state").textContent=AI.mirror?(AI.busy?"Thinking…":"Assistant · coach in Claude chat"):AI.busy?"Thinking…":AI.state==="on"?"Online":AI.state==="loading"?"Connecting…":"Offline · shortcuts only";
  $("pic").hidden=!((AI.fn||AI.saved)&&AI.images);
  let chips=[];
  if(S.tab==="train"&&s&&!s.finished&&S.active){const e=s.exercises.find(x=>x.key===S.active);const last=e&&work(e.sets).length?work(e.sets).slice(-1)[0]:null;
    if(last)chips=[`x${last.r+1}`,`x${last.r}`,`x${Math.max(1,last.r-1)}`];if(AI.fn)chips.push("next exercise","machine is busy")}
  else if(S.tab==="train"&&!s)chips=dayList().map(d=>d.toLowerCase()+" day");
  else if(S.tab==="food"&&AI.fn)chips=["how much protein left?"];
  const q=$("quick");q.innerHTML=chips.map(c=>`<button type="button" data-chip="${esc(c)}">${esc(c)}</button>`).join("");q.hidden=!chips.length;
  q.querySelectorAll("[data-chip]").forEach(b=>b.onclick=()=>send(b.dataset.chip))}
document.addEventListener("change",ev=>{const t=ev.target;if(!t)return;
  if(t.id==="gym-cur"){const s=session();if(!s)return;const c=clone(s);c.gym=t.value;fitSessionToGym(c,t.value);setGym(t.value);S.draft={};writeSession(c);render();toast("GYM: "+t.value.toUpperCase())}});
$("chat-form").onsubmit=e=>{e.preventDefault();const v=$("chat-in").value;$("chat-in").value="";send(v)};
$("stop").onclick=()=>AI.ctl&&AI.ctl.abort();
/* several photos per message (labels, plates): they all go to the coach together */
$("photo").onchange=e=>{const add=[...(e.target.files||[])];const max=AI.maxImages||5;const all=(S.photo||[]).concat(add);S.photo=all.slice(0,max);if(all.length>max)toast(`ONLY ${max} PHOTOS PER MESSAGE · ${all.length-max} NOT ADDED`);const n=S.photo.length;$("photo-chip").hidden=!n;$("photo-name").textContent=n?(n>1?n+" photos attached":"Photo attached: "+S.photo[0].name):"";e.target.value=""};
$("photo-x").onclick=()=>{S.photo=null;$("photo-chip").hidden=true};

function parseSet(t){t=t.trim().toLowerCase().replace(",",".");let rir=null;
  const rm=t.match(/\s*(?:@|rir\s*)(\d)\s*$/);if(rm){rir=+rm[1];t=t.slice(0,rm.index).trim()}
  let m=t.match(/^x\s*(\d{1,3})$/);if(m)return {w:null,r:+m[1],rir};
  m=t.match(/^bw\s*[x×*]?\s*(\d{1,3})$/);if(m)return {w:0,r:+m[1],rir};
  m=t.match(/^(\d{1,3}(?:\.\d+)?)\s*(?:kg)?\s*(?:[x×*]|\s)\s*(\d{1,3})$/);if(m)return {w:+m[1],r:+m[2],rir};return null}
function parseStart(t){t=t.trim().toLowerCase().replace(/!+$/,"");if(t.split(/\s+/).length>4||!/^[a-z0-9 ]+$/.test(t))return null;return normDay(t)}

async function send(raw,gymPicked){
  const text=String(raw||"").trim();const photo=S.photo&&S.photo.length?S.photo:null;if(!text&&!photo)return;
  /* sets (x8, 60x8, chips) are logged even while the coach is still answering: its reply is queued after the current one */
  if(AI.busy&&!(!photo&&S.tab==="train"&&session()&&S.active&&parseSet(text))){toast("COACH IS THINKING…");return}
  const day=!photo&&parseStart(text);
  if(day&&!gymPicked&&needsGym(day,today())){askGym(day,()=>send(raw,true));return}
  pushMsg("u",text||(photo&&photo.length>1?`📷 ${photo.length} photos`:"📷 photo"));S.photo=null;$("photo-chip").hidden=true;
  if(day){const ex0=S.workouts[sid(today(),day)];if(ex0&&ex0.finished){S.date=today();S.day=day;S.tab="train";render();pushMsg("a",`${day} is already finished today, so I left it closed. To log more sets, tap RESUME WORKOUT on the card.`);return persistChat()}
    const existed=!!ex0;startSession(day);
    if(AI.fn)return askAI(text,`[App ${existed?"reopened":"started"} the ${day} session for today. He sees every exercise and target on the cards, so do NOT list them. In 2-4 lines: the one or two things that matter most today and why (a weight jump that is due, a stall to break, fatigue or food to watch), then the first set to do.]`,"quick");
    if(AI.mirror&&AI.saved)return logOnly(text,null,{tier:"quick",note:`[App ${existed?"reopened":"started"} the ${day} session. Short plain text, do NOT list the exercises (he sees the cards): the one or two things that matter most today and why, then the first set to do. Max 8 lines.]`});
    if(AI.mirror){note(`${day} loaded. First up: ${sessionKeys()[0]||"-"}. Log sets here or in your Claude chat.`);return persistChat()}
    pushMsg("a",`${day} loaded. First up: **${sessionKeys()[0]||"-"}**. Send sets like x12 or 72.5x6.`);return persistChat()}
  const ps=!photo&&S.tab==="train"&&session()&&S.active?parseSet(text):null;
  if(ps){const e=sessionOrBlank().exercises.find(x=>x.key===S.active);let w=ps.w;
    if(w==null){const ws=e?work(e.sets):[];const d=S.draft[S.active];w=ws.length?ws[ws.length-1].w:(d?d.w:null);if(w==null){pushMsg("a","What weight? Send it like **72.5x6**.");return}}
    {const bad=setProblem(w,ps.r);if(bad){pushMsg("a",bad+". Send it like **72.5x6**.");return}}
    return coachAfterSet(logSet(S.active,w,ps.r,ps.rir,false),false)}
  if(!AI.fn&&AI.mirror){if(AI.saved)return logOnly(text,photo);persistChat();note("Saved here. Your coach answers in your Claude chat: send it there for a reply.");return}
  if(!AI.fn){pushMsg("a",session()?"I understand **x12**, **72.5x6**, **BW x10** and **@2** for reps in reserve. The AI coach is offline in this view.":`Type a day to start, e.g. **${(nextDay()||"push").toLowerCase()} day**.`);return persistChat()}
  askAI(text,S.tab==="food"?"[On the Food screen: anything described or photographed is food to estimate and log with log_food.]":"","default",photo)}
function coachAfterSet(res,fromButton){const ls=res.sets[res.sets.length-1];
  const setNote=`[App already logged this set: ${res.key} ${wtxt(ls.w)}×${ls.r}${res.pr?" — NEW PR":""}. Do NOT call log_set for it. It is a NEW set even if it matches the previous one; never delete or edit sets. Sets so far: ${setsTxt(res.sets)}.]`;
  if(fromButton&&!AI.mirror)pushMsg("u",`${wtxt(ls.w)} × ${ls.r}`);
  if(AI.fn)return askAI(`${wtxt(ls.w)} × ${ls.r}`,setNote,"quick");
  if(AI.mirror&&AI.saved)return logOnly(`${wtxt(ls.w)} × ${ls.r}`,null,{tier:"quick",note:setNote+"\n[Reply in 1–2 lines: the sets so far for this exercise, how it compares with last time, then the next set (weight × reps from the plan target and last results) and rest time. When this exercise has reached its planned sets, name the next exercise and its target instead.]"});
  if(AI.mirror){note(`Logged. ${res.key}: ${setsTxt(res.sets)}${res.pr?" · NEW PR!":""}`);return}
  pushMsg("a",`Logged. ${res.key}: **${setsTxt(res.sets)}**${res.pr?" · NEW PR!":""}`);persistChat()}
function coachStart(day){if(!AI.fn){if(AI.mirror&&AI.saved){pushMsg("u",day.toLowerCase()+" day");logOnly(day+" day",null,{tier:"quick",note:`[App started the ${day} session. Short plain text, do NOT list the exercises (he sees the cards): the one or two things that matter most today and why, then the first set to do (warm-ups for the first barbell lift). Max 8 lines.]`})}return}pushMsg("u",day.toLowerCase()+" day");askAI(day+" day",`[App started the ${day} session for today. He sees every exercise and target on the cards, so do NOT list them. In 2-4 lines: the one or two things that matter most today and why (a weight jump that is due, a stall to break, fatigue or food to watch), then the first set to do.]`,"quick")}
function openReport(id,runAI){S.report={id,ai:null,running:!!runAI};renderReport();$("report").scrollTop=0;if(runAI)coachFinish(S.workouts[id])}
function renderReport(){const el=$("report");if(!S.report){el.hidden=true;document.documentElement.style.overflow="";return}
  const s=S.workouts[S.report.id];if(!s){el.hidden=true;return}
  const rows=reportRows(s);const sets=rows.reduce((a,r)=>a+work(r.e.sets).length,0);const prs=rows.filter(r=>r.pr).length;
  const mins=s.started&&s.ended?Math.round((new Date(s.ended)-new Date(s.started))/60000):null;
  const ai=S.report.ai!=null?S.report.ai:(s.review||((AI.fn||(AI.mirror&&AI.saved))?"":AI.mirror?"Your coach reviews this workout in your Claude chat. Send “done” there and the review appears here too.":"The AI coach is offline in this view, so there's no written review. Your progress tables are below."));
  let h=`<div class="in"><div><span class="label">${esc(s.day)} · ${fmtDate(s.date)}</span><h2 style="font-size:24px">WORKOUT COMPLETE</h2></div>
    <div class="sumrow"><div><b>${mins!=null?mins:"–"}</b><span>min</span></div><div><b>${sets}</b><span>sets</span></div><div><b>${prs}</b><span>PRs</span></div><div><b>+${sets*10+prs*50}</b><span>XP</span></div></div>
    <div><span class="label" style="color:var(--xp)">Coach review</span><div class="ai" id="report-ai">${ai?md(ai):S.report.running?"Coach is reviewing your workout…":`<button class="btn small alt" id="report-ask">GET COACH REVIEW</button>`}</div></div>`;
  for(const r of rows){const hist=history(r.e.key);const ms=hist.map(x=>metric(x.sets));
    let b=r.c?badgeFor(r.c,r.m.kind):`<span class="badge b-new">NEW</span>`;if(r.pr)b+=` <span class="badge b-pr">PR</span>`;
    h+=`<div class="pnl flat"><div class="exhead"><b>${esc(r.e.key)}</b><span>${b}</span></div>
      <div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Sets</th><th class="num">${r.m.kind==="reps"?"Best set":"e1RM"}</th><th>±</th></tr></thead><tbody>
      ${hist.map((x,i)=>({x,i})).reverse().map(({x,i})=>{const m=ms[i];const prev=ms.slice(0,i).reverse().find(y=>y&&m&&y.kind===m.kind);const c=m&&prev?cmp(m,prev):null;
        return `<tr class="${x.date===s.date?"today":""}"><td>${fmtDate(x.date)}</td><td>${esc(setsTxt(x.sets))}</td><td class="num">${m?(m.kind==="reps"?m.v:m.v.toFixed(1)):"–"}</td><td>${c?badgeFor(c,m.kind):"–"}</td></tr>`}).join("")}
      </tbody></table></div></div>`}
  if(!rows.length)h+=`<p class="empty">No sets were logged in this workout.</p>`;
  h+=`<button class="btn" id="report-close">BACK TO TRAINING</button></div>`;
  el.innerHTML=h;el.hidden=false;document.documentElement.style.overflow="hidden";
  if($("report-ask"))$("report-ask").onclick=()=>{S.report.running=true;S.report.ai="";$("report-ai").textContent="Coach is reviewing your workout…";coachFinish(s)};
  $("report-close").onclick=()=>{S.report=null;S.day=null;S.active=null;S.showMenu=true;S.date=today();go("train")}}
function insights(s){const out=[];const r1=x=>Math.round(x*10)/10;
  for(const e of (s.exercises||[])){const ws=work(e.sets);if(!ws.length||/treadmill|walk/i.test(e.key))continue;
    const h=history(e.key).filter(r=>r.date<s.date).slice(-4);const vol=ws.reduce((a,x)=>a+(+x.w||0)*x.r,0);const reps=ws.reduce((a,x)=>a+x.r,0);
    const prev=h[h.length-1];const pw=prev?work(prev.sets):[];const pvol=pw.reduce((a,x)=>a+(+x.w||0)*x.r,0);const preps=pw.reduce((a,x)=>a+x.r,0);
    const m=metric(e.sets),pm=prev&&metric(prev.sets);const top=Math.max(...ws.map(x=>+x.w||0));const atTop=ws.filter(x=>(+x.w||0)===top);
    const drop=atTop.length>1?Math.round((1-atTop[atTop.length-1].r/atTop[0].r)*100):0;
    const trend=h.map(r=>{const mm=metric(r.sets);return mm?r1(mm.v):"-"}).concat(m?r1(m.v):"-").join(" → ");
    const st=stallInfo(e.key);const p=planEntry(e.key);
    out.push(`${e.key}: volume ${top?Math.round(vol)+" kg":reps+" reps"} vs ${prev?(top?Math.round(pvol)+" kg":preps+" reps"):"none"} (${prev&&pvol?((vol-pvol)/pvol*100>=0?"+":"")+Math.round((vol-pvol)/pvol*100)+"%":"n/a"}); ${m&&m.kind==="e1rm"?"best-set e1RM":"best set"} trend over last sessions ${trend}${pm&&m?` (${m.v>pm.v+0.05?"up":m.v<pm.v-0.05?"down":"flat"})`:""}; rep drop first→last set at ${wtxt(top)} kg: ${drop}%${drop>=25?" (big fatigue drop: rest too short or load too heavy)":""}; sessions since last best: ${st.since}${st.since>=3?" (STALLED)":""}; planned sets ${p&&p.sets||"?"}, done ${ws.length}${p&&p.sets&&ws.length>p.sets?" (extra sets)":""}`)}
  const mins=s.started&&s.ended?Math.round((new Date(s.ended)-new Date(s.started))/60000):null;
  const sets=(s.exercises||[]).reduce((a,e)=>a+work(e.sets).length,0);
  if(mins)out.push(`Session: ${mins} min for ${sets} working sets (${r1(mins/Math.max(1,sets))} min per set; plan is ~60 min).`);
  const fd=foodTotals(S.meals[s.date]),fy=foodTotals(S.meals[isoShift(s.date,-1)]);const p=S.plan||{};
  out.push(`Fuel: day before ${Math.round(fy.kcal)} kcal / ${Math.round(fy.prot)} g counted protein; training day so far ${Math.round(fd.kcal)} kcal / ${Math.round(fd.prot)} g (targets ${p.kcal||"?"} kcal, ${p.proteinMin||"?"}-${p.proteinMax||"?"} g).`);
  const bw=Object.values(S.body||{}).filter(b=>b.weight).sort((a,b)=>a.date<b.date?-1:1);const avg=(from,to)=>{const x=bw.filter(b=>b.date>=from&&b.date<=to);return x.length?r1(x.reduce((a,b)=>a+b.weight,0)/x.length):null};
  const a1=avg(isoShift(s.date,-6),s.date),a2=avg(isoShift(s.date,-13),isoShift(s.date,-7));if(a1)out.push(`Bodyweight 7-day avg ${a1} kg vs previous 7 days ${a2||"?"} kg.`);
  try{const wv=weekVolume();out.push("Weekly working sets so far: "+Object.entries(wv).map(([k,v])=>k+" "+v).join(", "))}catch(_){}
  return out.join("\n")}
function coachFinish(s){s=s||session();const rows=reportRows(s||{exercises:[]});
  const summary=rows.map(r=>`${r.e.key}: ${setsTxt(r.e.sets)} vs ${r.last?r.last.date+" "+setsTxt(r.last.sets):"no previous"} → ${r.c?r.c.dir:"new"}${r.pr?" PR":""}`).join("\n");
  const mins=s&&s.started&&s.ended?Math.round((new Date(s.ended)-new Date(s.started))/60000):null;
  pushMsg("u","🏁 Workout finished");
  if(!AI.fn&&AI.mirror&&AI.saved){const hk=(t,done)=>{if(S.report&&S.report.id===sid(s.date,s.day)){S.report.ai=t;const el=$("report-ai");if(el)el.innerHTML=md(t)}
      if(done&&t){const cur=S.workouts[sid(s.date,s.day)];if(cur){const c=clone(cur);c.review=t;writeSession(c)}}};
    return logOnly("I finished my workout.",null,{hook:hk,note:`[App marked the ${s.day} session of ${s.date} FINISHED${mins?` after ${mins} min`:""}. Comparison:\n${summary}\nANALYSIS DATA:\n${insights(s)}\nWrite a short coach's analysis (max 8 lines), not a recap of the sets: verdict, 2-3 insights explaining why, and decisions for next time. Don't change the plan yourself; end with: "Send 'done' in your Claude chat if you want the plan updated."]`})}
  if(!AI.fn&&AI.mirror){persistChat();note("Workout saved. Send “done” in your Claude chat for the coach's review.");return}
  if(!AI.fn){pushMsg("a","Workout saved. Your progress report is open.");return persistChat()}
  const hook=(t,done)=>{if(S.report&&S.report.id===sid(s.date,s.day)){S.report.ai=t;const el=$("report-ai");if(el)el.innerHTML=md(t)}
    if(done&&t){const cur=S.workouts[sid(s.date,s.day)];if(cur){const c=clone(cur);c.review=t;writeSession(c)}}};
  askAI("I finished my workout.",`[App marked the ${s.day} session of ${s.date} FINISHED${mins?` after ${mins} min`:""}. Comparison:\n${summary}\nANALYSIS DATA (computed by the app):\n${insights(s)}\nWrite a COACH'S ANALYSIS, not a recap. He already sees every set and the up/down table, so do NOT list the exercises or repeat sets and weights one by one. Plain text, max ~10 lines:\n1) One-line verdict on the session as a whole (quality, not a list).\n2) 2-4 insights that explain WHY, using the analysis data: e.g. which lift is trending up over several sessions vs stalling, big rep drop-offs (rest or load problem), volume up/down and whether that is good, session length vs sets, whether fuel (protein/kcal the day before and today) or bodyweight trend explains performance, weekly set balance between muscles. The analysis data is for YOUR thinking only: do not repeat it. Talk in trends and judgement (growing, holding, slipping, stalled; why; what you think about it), like a coach talking to his athlete. No set counts, no rep lists, no volume numbers; at most one number in the whole review, only if it is the point (e.g. the new weight for next time).\n3) Decisions: what changes and why (weights, sets, rest, exercise swaps, food), and apply them with tools.\n4) One focus cue for the next session.\nThen call update_target only where the app's automatic target is wrong or missing, and set_coach_note with next session's focus. Check PLAN STATUS and weekly sets per muscle: if the evidence says an exercise should change, use replace_exercise / remove_exercise (max 2) and explain why in one line each. Start your reply with the review itself (no greeting).]`,"default",null,hook)}
let aiChain=Promise.resolve();
function askAI(...a){aiChain=aiChain.then(()=>_askAI(...a)).catch(()=>{});return aiChain}
async function _askAI(userText,note,tier,photo,hook){
  AI.busy=true;const ctl=new AbortController();AI.ctl=ctl;$("send").hidden=true;$("stop").hidden=false;coachChrome();
  const bubble=pushMsg("a","",{live:true});
  const past=S.chat.filter(m=>m!==bubble&&!m.live&&m.t&&!/^Connection dropped/.test(m.t)).slice(-121,-1).map(m=>({role:m.r==="u"?"user":"assistant",content:String(m.t).slice(0,1500)}));
  const turns=[{role:"user",content:rules()},...past,{role:"user",content:`STATE (live app data):\n${stateText()}\n\n${note?note+"\n\n":""}${(S.profile&&S.profile.name)||"ATHLETE"}: ${userText||"(sent a photo)"}`}];
  const opts={cache:false,signal:ctl.signal,modelTier:(tier==="quick"?"default":"complex"),onText:({text})=>{bubble.t=text;if(hook)hook(text,false);const el=$("live");if(el){el.innerHTML=md(text);$("msgs").scrollTop=$("msgs").scrollHeight}}};
  if(AI.tools){const ORDER=["log_set","log_food","manage","log_meal_template","get_food_log","update_target","save_memory","copy_food","get_workouts","replace_exercise","edit_set","set_active","start_session","log_body","save_meal_template","set_nutrition","set_rest","set_coach_note","supplements","get_history","add_exercise","remove_exercise","get_chat"];
    const tl=getTools().sort((a,b)=>{const x=ORDER.indexOf(a.name),y=ORDER.indexOf(b.name);return (x<0?99:x)-(y<0?99:y)});opts.tools=tl.slice(0,AI.tools).map(t=>({...t,execute:async x=>{const out=await t.execute(x);ran.push(t.name);return out}}))}
  const ran=[];
  if(photo&&AI.images)opts.images=photo;
  const dedupe=t=>{const seen=new Set();return String(t||"").split(/\n{2,}/).filter(p=>{const k=p.trim().toLowerCase().replace(/[^a-z0-9]+/g," ").trim();if(!k)return false;if(seen.has(k))return false;seen.add(k);return true}).join("\n\n")};
  try{let r=null,lastErr=null;
    for(let attempt=0;attempt<3&&!r;attempt++){try{r=await AI.fn(turns,opts)}catch(err){lastErr=err;const c=err&&err.code;const transient=!c||!["cancelled","rate_limited","session_expired","image_rejected","refused","not_granted","sampling_disabled","not_declared","capability_disabled","capability_removed","tools_unavailable"].includes(c);
      if(!transient||ran.length||attempt===2)throw err;bubble.t="";const el=$("live");if(el)el.innerHTML=md("Reconnecting…");await new Promise(res=>setTimeout(res,1200*(attempt+1)))}}
    bubble.t=dedupe(r.text);if(hook)hook(bubble.t,true)}
  catch(e){const code=e&&e.code;bubble.t=dedupe((e&&e.text)||"");
    const msg={cancelled:"",rate_limited:"Too many requests right now. Try again in a minute.",session_expired:"Sign in to claude.ai again.",image_rejected:"That photo didn't work. Try another.",refused:"I can't help with that one."}[code];
    if(["not_granted","sampling_disabled","not_declared","capability_disabled","capability_removed"].includes(code)){AI.fn=null;AI.state="off";bubble.t="AI coach is off for this page. Shortcuts still work: day names, x12, 72.5x6."}
    else if(code==="tools_unavailable"){AI.tools=0;bubble.t="The coach can't edit data in this view. Use the buttons to log."}
    else if(msg!==undefined)bubble.t=(bubble.t?bubble.t+"\n\n":"")+msg;
    else{const already=/App already logged this set/.test(note||"");const saved=ran.length?"Saved before the connection dropped: "+[...new Set(ran)].join(", ").replace(/_/g," ")+". ":"";
      bubble.t=(bubble.t?bubble.t+"\n\n":"")+(already?"✓ Your set is saved. The coach's reply didn't come through, so don't send the set again; just send your next set.":saved?saved+"Don't repeat it; tell me what's next.":"Connection dropped before anything was saved. Send it again."+(code?" ("+code+")":""))}
    if(hook)hook(bubble.t||"The coach couldn't write a review this time. Your progress tables are below.",false);
    if(!bubble.t)S.chat.splice(S.chat.indexOf(bubble),1)}
  finally{delete bubble.live;AI.busy=false;$("send").hidden=false;$("stop").hidden=true;renderMsgs();coachChrome();persistChat();flushChanges()}}

export {applyCoachMode,coachAfterSet,coachChrome,coachStart,md,openReport,persistChat,pushMsg,renderMsgs,renderReport};
