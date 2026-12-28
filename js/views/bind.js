// Page event wiring
import {$,AI,S} from "../core/state.js";
import {P,clone,sid,toast,today} from "../core/util.js";
import {plates} from "../game/plan.js";
import {addGym,gymList,gymName,removeGym,renameGym,schedLabel} from "../game/stats.js";
import {enqueue,save} from "../core/sync.js";
import {addFood,logSet,logTemplate,savePlan,saveTemplates,session,sessionOrBlank,startSession,upsertTemplate,writeSession} from "../game/log.js";
import {stopRest} from "./rest-timer.js";
import {askGym,needsGym} from "./gym-ask.js";
import {showLobby} from "./crew.js";
import {setlineW} from "./train.js";
import {render,renderSoft} from "./render.js";
import {applyCheckinPlan,curSV,readSurvey,runCheckin,startCheckin} from "./checkin.js";
import {finishRegister,readReg,regProfile} from "./register.js";
import {bossGoalText,bossOptions,bossState,finalGoalText,finalOptions} from "../game/bosses.js";
import {downloadBackup,importBackup} from "./backup.js";
import {chosenAttrs} from "./hero.js";
import {bindShop} from "./shop.js";
import {bindRecipes} from "./recipes.js";
import {autoTargets} from "../game/targets.js";
import {quick,saveSupps} from "./food.js";
import {bodyProblem,foodProblem,num,setProblem} from "../game/validate.js";
import {coachAfterSet,coachStart,openReport,persistChat,pushMsg} from "../coach/chat.js";

/* ---------- page events ---------- */
function bind(){
  const v=$("view");
  bindShop(v);
  bindRecipes(v);
  v.querySelectorAll("[data-tab-go]").forEach(b=>b.onclick=()=>go(b.dataset.tabGo));
  v.querySelectorAll("[data-sv]").forEach(b=>b.onclick=()=>{readReg();readSurvey();const sv=curSV();const f=b.dataset.sv;sv[f]=f==="length"?+b.dataset.v:b.dataset.v;render()});
  v.querySelectorAll("[data-svm]").forEach(b=>b.onclick=()=>{readReg();readSurvey();const sv=curSV();const a=sv.focus||[];const x=b.dataset.v;sv.focus=a.includes(x)?a.filter(y=>y!==x):a.concat(x);render()});
  v.querySelectorAll("[data-rate]").forEach(b=>b.onclick=()=>{readSurvey();S.checkin.rating=+b.dataset.rate;render()});
  v.querySelectorAll("[data-fight]").forEach(b=>b.onclick=()=>{const o=S.plan.bossOptions[+b.dataset.fight];if(!o)return;const bo={...o,created:today()};
    S.plan={...S.plan,boss:bo,bossOptions:[]};savePlan();toast(`FIGHT: ${bo.name.toUpperCase()}!`,true);render()});
  v.querySelectorAll("[data-final]").forEach(b=>b.onclick=()=>{const o=S.plan.finalOptions[+b.dataset.final];if(!o)return;S.plan={...S.plan,finalBoss:{...o,created:today()},finalOptions:[]};savePlan();toast(`LONG-TERM BOSS: ${o.name.toUpperCase()}!`,true);render()});
  if($("final-next"))$("final-next").onclick=()=>{const b=S.plan.finalBoss;const st=bossState(b);S.plan={...S.plan,finalBeaten:[...(S.plan.finalBeaten||[]),{name:b.name,goal:finalGoalText(b),date:st.done||today()}],finalBoss:null};S.plan.finalOptions=finalOptions();savePlan();render()};
  if($("final-flee"))$("final-flee").onclick=()=>{S.plan={...S.plan,finalBoss:null};S.plan.finalOptions=finalOptions();savePlan();render()};
  if($("boss-next"))$("boss-next").onclick=()=>{const b=S.plan.boss;const st=bossState(b);S.plan={...S.plan,bossesBeaten:[...(S.plan.bossesBeaten||[]),{name:b.name,goal:bossGoalText(b),date:st.done||today()}],boss:null};
    S.plan.bossOptions=bossOptions();savePlan();render()};
  if($("boss-flee"))$("boss-flee").onclick=()=>{S.plan={...S.plan,boss:null};S.plan.bossOptions=bossOptions();savePlan();render()};
  if($("backup"))$("backup").onclick=downloadBackup;
  if($("import"))$("import").onchange=e=>{const f=e.target.files&&e.target.files[0];e.target.value="";if(S.importAsk&&f)S.importAsk=f;importBackup(f)};
  if($("del-acc"))$("del-acc").onclick=()=>window.iqSite.deleteAccount();
  if($("signout"))$("signout").onclick=()=>window.claude.signOut();
  if($("r-import"))$("r-import").onchange=e=>{const f=e.target.files&&e.target.files[0];e.target.value="";importBackup(f)};
  if($("ci-start"))$("ci-start").onclick=startCheckin;
  if($("ci-run"))$("ci-run").onclick=runCheckin;
  if($("ci-cancel"))$("ci-cancel").onclick=()=>{S.checkin=null;render()};
  if($("ci-keep"))$("ci-keep").onclick=()=>{S.checkin=null;S.tab="hero";render()};
  if($("ci-apply"))$("ci-apply").onclick=applyCheckinPlan;
  v.querySelectorAll("[data-seg]").forEach(b=>b.onclick=()=>{readReg();const f=b.dataset.seg;S.reg[f]=f==="daysPerWeek"?+b.dataset.v:b.dataset.v;if(f==="daysPerWeek")S.reg.split="";render()});
  v.querySelectorAll("[data-sched]").forEach(b=>b.onclick=()=>{readReg();const v2=b.dataset.sched;S.reg.sched=v2==="weekly"?{type:"weekly",days:[0,2,4]}:{type:"cycle",on:+v2.split(":")[0],off:+v2.split(":")[1]};S.reg.split="";render()});
  v.querySelectorAll("[data-wd]").forEach(b=>b.onclick=()=>{readReg();const i=+b.dataset.wd;const ds=S.reg.sched.days||[];S.reg.sched.days=ds.includes(i)?ds.filter(x=>x!==i):ds.concat(i);S.reg.split="";render()});
  v.querySelectorAll("[data-split]").forEach(b=>b.onclick=()=>{readReg();S.reg.split=b.dataset.split;render()});
  v.querySelectorAll("[data-look]").forEach(b=>b.onclick=()=>{readReg();S.reg.look[b.dataset.look]=+b.dataset.v;render()});
  v.querySelectorAll("[data-lookstyle]").forEach(b=>b.onclick=()=>{readReg();S.reg.look.style=b.dataset.lookstyle;render()});
  if($("look-top"))$("look-top").onclick=()=>{readReg();S.reg.look.top=!S.reg.look.top;render()};
  if($("r-ai"))$("r-ai").onclick=()=>finishRegister(true);
  if($("r-tpl"))$("r-tpl").onclick=()=>finishRegister(false);
  if($("r-save"))$("r-save").onclick=()=>{const pr=regProfile();if(!pr)return;const old=S.profile||{};S.profile=pr;save("profile",pr);
    const diff=[];if(old.goal!==pr.goal)diff.push("goal "+pr.goal);if(JSON.stringify(old.schedule)!==JSON.stringify(pr.schedule))diff.push("schedule "+schedLabel(pr.schedule));if(+old.weight!==+pr.weight)diff.push("weight "+pr.weight+" kg");if(+old.goalWeight!==+pr.goalWeight)diff.push("goal weight "+pr.goalWeight+" kg");if(old.experience!==pr.experience)diff.push("experience "+pr.experience);
    if(diff.length){pushMsg("a",`📋 Profile updated: ${diff.join(", ")}. I'll use this from now on.`);persistChat()}S.editing=false;S.reg=null;toast("PROFILE SAVED");render()};
  if($("r-rebuild"))$("r-rebuild").onclick=()=>{readReg();if(!S.reg.confirm){S.reg.confirm=true;render();return}finishRegister(!!AI.fn)};
  if($("r-cancel"))$("r-cancel").onclick=()=>{S.editing=false;S.reg=null;render()};
  if($("attr-edit"))$("attr-edit").onclick=()=>{S.attrEdit=!S.attrEdit;render()};
  v.querySelectorAll("[data-attr]").forEach(b=>b.onchange=()=>{const cur=chosenAttrs(S.profile);const id=b.dataset.attr;
    const next=b.checked?cur.concat(id):cur.filter(x=>x!==id);S.profile={...S.profile,attrs:next};save("profile",S.profile)});
  if($("edit-profile"))$("edit-profile").onclick=()=>{S.editing=true;S.reg=null;window.scrollTo(0,0);render()};
  v.querySelectorAll("[data-start]").forEach(b=>b.onclick=()=>{const d=b.dataset.start;const past=S.viewPast&&S.date!==today();const begin=()=>{const fresh=!S.workouts[sid(past?S.date:today(),d)];startSession(d,true);if(!past)coachStart(d);if(!past&&fresh)showLobby()};if(needsGym(d,past?S.date:today()))askGym(d,begin);else begin()});
  v.querySelectorAll("[data-act]").forEach(b=>b.onclick=()=>{syncDraft();S.active=S.active===b.dataset.act?null:b.dataset.act;render()});
  if($("gym-mgr"))$("gym-mgr").ontoggle=e=>{S.gymMgrOpen=e.target.open};
  const gymDone=err=>{if(err){toast(err.toUpperCase());return}S.gymMgrOpen=true;render()};
  v.querySelectorAll("[data-gym-rename]").forEach(b=>b.onclick=()=>{const i=+b.dataset.gymRename;const g=gymList()[i];const inp=v.querySelector(`[data-gym-name="${i}"]`);if(g&&inp){const err=renameGym(g,inp.value);gymDone(err);if(!err&&gymName(inp.value)!==g)toast("GYM RENAMED")}});
  v.querySelectorAll("[data-gym-name]").forEach(inp=>inp.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();const b=v.querySelector(`[data-gym-rename="${inp.dataset.gymName}"]`);if(b)b.click()}});
  v.querySelectorAll("[data-gym-remove]").forEach(b=>b.onclick=()=>{const g=gymList()[+b.dataset.gymRemove];if(!g)return;const err=removeGym(g);gymDone(err);if(!err)toast("GYM REMOVED: "+g.toUpperCase())});
  if($("gym-add")){const add=()=>{const v0=$("gym-new").value;const err=addGym(v0);gymDone(err);if(!err)toast("GYM ADDED: "+gymName(v0).toUpperCase())};$("gym-add").onclick=add;$("gym-new").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();add()}}}
  if($("t-date"))$("t-date").onchange=e=>{S.date=notFuture(e.target.value);S.day=null;S.active=null;S.showMenu=false;S.viewPast=S.date!==today();render()};
  if($("t-today"))$("t-today").onclick=()=>{S.date=today();S.viewPast=false;S.day=null;S.active=null;S.showMenu=true;render()};
  v.querySelectorAll("[data-report]").forEach(b=>b.onclick=()=>openReport(b.dataset.report,false));
  v.querySelectorAll("[data-st]").forEach(b=>b.onclick=()=>{const f=b.dataset.st,d=+b.dataset.d;syncDraft();const dr=S.draft[S.active];
    dr[f]=Math.max(0,Math.round(((parseFloat(dr[f])||0)+d)*100)/100);const inp=$("in-"+f);inp.value=dr[f];inp.classList.remove("bump");void inp.offsetWidth;inp.classList.add("bump");if(f==="w"&&$("setline-w"))$("setline-w").innerHTML=setlineW(dr.w);if(f==="w"&&$("plates"))$("plates").innerHTML=`Plates per side: <b>${plates(dr.w)}</b>`});
  if($("in-w"))$("in-w").oninput=()=>{if($("setline-w"))$("setline-w").innerHTML=setlineW(parseFloat($("in-w").value.replace(",","."))||0);if($("plates"))$("plates").innerHTML=`Plates per side: <b>${plates(parseFloat($("in-w").value.replace(",","."))||0)}</b>`};
  v.querySelectorAll("[data-wu]").forEach(b=>b.onclick=()=>{const [w,r]=b.dataset.wu.split(",").map(Number);const keep=S.draft[S.active]&&clone(S.draft[S.active]);logSet(S.active,w,r,null,true);if(keep)S.draft[S.active]=keep;render()});
  if($("log-set"))$("log-set").onclick=()=>{const bad=setProblem($("in-w")?$("in-w").value:"",$("in-r")?$("in-r").value:"");if(bad){toast(bad.toUpperCase());return}
    syncDraft();const d=S.draft[S.active];const r=parseInt(d.r,10);if(!(r>0)){toast("ENTER REPS");return}
    const res=logSet(S.active,d.w,r,d.rir,d.wu);if(!d.wu)coachAfterSet(res,true)};
  v.querySelectorAll("[data-rm]").forEach(b=>b.onclick=()=>{const s=clone(session());const e=s.exercises.find(x=>x.key===S.active);if(!e)return;e.sets.splice(+b.dataset.rm,1);writeSession(s);render()});
  if($("add-ex"))$("add-ex").onclick=()=>{const n=$("new-ex").value.trim();if(!n){toast("TYPE AN EXERCISE NAME FIRST");$("new-ex").focus();return}const s=clone(sessionOrBlank());const have=s.exercises.find(x=>x.key.toLowerCase()===n.toLowerCase());if(have){S.active=have.key;$("new-ex").value="";toast("ALREADY IN THIS WORKOUT: "+have.key.toUpperCase());render();return}
    s.exercises.push({key:n,sets:[]});writeSession(s);S.active=n;toast("✔ ADDED: "+n.toUpperCase());render()};
  if($("s-notes"))$("s-notes").onchange=e=>{const s=clone(sessionOrBlank());s.notes=e.target.value;writeSession(s)};
  if($("finish"))$("finish").onclick=()=>{const s=clone(session());
    if(!s.exercises.some(e=>(e.sets||[]).length)){const id=sid(s.date,s.day);delete S.workouts[id];if(S.db)enqueue(()=>S.db.doc(P("log/workouts/"+id)).delete());S.day=null;S.active=null;S.showMenu=true;stopRest();toast("NOTHING LOGGED · WORKOUT REMOVED");render();return}
    s.finished=true;s.ended=new Date().toISOString();writeSession(s);try{autoTargets(s)}catch(_){}stopRest();openReport(sid(s.date,s.day),true)};
  v.querySelectorAll("[data-cancel]").forEach(b=>b.onclick=()=>{S.cancelAsk=true;render();window.scrollTo(0,0)});
  if($("cancel-no"))$("cancel-no").onclick=()=>{S.cancelAsk=false;render()};
  if($("cancel-yes"))$("cancel-yes").onclick=()=>{const s=session();if(!s)return;const id=sid(s.date,s.day);delete S.workouts[id];
    if(S.db)enqueue(()=>S.db.doc(P("log/workouts/"+id)).delete());
    S.cancelAsk=false;S.day=null;S.active=null;S.showMenu=true;stopRest();toast("WORKOUT CANCELLED");render()};
  if($("reopen"))$("reopen").onclick=()=>{const s=clone(session());delete s.finished;writeSession(s);render()};
  if($("prog-sel"))$("prog-sel").onchange=e=>{S.progKey=e.target.value;render()};
  if($("sup-add"))$("sup-add").onclick=()=>{S.supForm=!S.supForm;render()};
  if($("sup-save"))$("sup-save").onclick=()=>{const name=$("sup-name").value.trim();if(!name){toast("NAME IT");return}const L=(S.supps||[]).filter(x=>x.name.toLowerCase()!==name.toLowerCase());L.push({name,dose:$("sup-dose").value.trim(),when:$("sup-when").value.trim()});saveSupps(L);S.supForm=false;toast("SAVED "+name.toUpperCase());render()};
  v.querySelectorAll("[data-supdel]").forEach(b=>b.onclick=()=>{const L=[...(S.supps||[])];const x=L.splice(+b.dataset.supdel,1)[0];saveSupps(L);toast("REMOVED "+(x&&x.name||"").toUpperCase());render()});
  if($("tpl-new"))$("tpl-new").onclick=()=>{const m=S.meals[S.foodDate]||{items:[]};S.tplForm={name:"",pick:m.items.map((_,i)=>i)};render()};
  if($("tpl-cancel"))$("tpl-cancel").onclick=()=>{S.tplForm=null;render()};
  v.querySelectorAll("[data-tpli]").forEach(b=>b.onchange=()=>{const i=+b.dataset.tpli;const f=S.tplForm;f.name=$("tpl-name").value;f.pick=b.checked?[...new Set([...f.pick,i])]:f.pick.filter(x=>x!==i)});
  if($("tpl-save"))$("tpl-save").onclick=()=>{const f=S.tplForm;const name=$("tpl-name").value.trim();if(!name){toast("NAME YOUR MEAL");return}
    const m=S.meals[S.foodDate]||{items:[]};const items=f.pick.sort((a,b)=>a-b).map(i=>m.items[i]).filter(Boolean).map(({tpl,...x})=>x);if(!items.length){toast("PICK AT LEAST ONE FOOD");return}
    upsertTemplate(name,items);S.tplForm=null;toast(`SAVED "${name.toUpperCase()}"`);render()};
  v.querySelectorAll("[data-tpladd]").forEach(b=>b.onclick=()=>{const t=S.templates.find(x=>x.id===b.dataset.tpladd);if(!t)return;const tt=logTemplate(t,S.foodDate);toast(`${t.name.toUpperCase()} ADDED · ${Math.round(tt.kcal)} KCAL TODAY`)});
  v.querySelectorAll("[data-tpldel]").forEach(b=>b.onclick=()=>{const id=b.dataset.tpldel;if(S.tplDel!==id){S.tplDel=id;render();setTimeout(()=>{if(S.tplDel===id){S.tplDel=null;renderSoft()}},4000);return}
    S.templates=S.templates.filter(x=>x.id!==id);S.tplDel=null;saveTemplates();toast("MEAL DELETED");render()});
  if($("f-date"))$("f-date").onchange=e=>{S.foodDate=notFuture(e.target.value);render()};
  v.querySelectorAll("[data-q]").forEach(b=>b.onclick=()=>{const q=quick()[+b.dataset.q];$("fd-name").value=q.name;$("fd-kcal").value=q.kcal;$("fd-prot").value=q.protein;$("fd-plant").checked=!!q.plant});
  if($("add-food"))$("add-food").onclick=()=>{const name=$("fd-name").value.trim();if(!name){toast("ENTER A FOOD NAME");return}
    const bad=foodProblem($("fd-kcal").value,$("fd-prot").value,$("fd-sf").value);if(bad){toast(bad.toUpperCase());return}
    const it={name,kcal:num($("fd-kcal").value)||0,protein:num($("fd-prot").value)||0};const sfv=num($("fd-sf").value);if(sfv!=null)it.sf=sfv;if($("fd-plant").checked)it.plant=true;if($("fd-est").checked)it.est=true;addFood(S.foodDate,it);toast("RATION ADDED")};
  v.querySelectorAll("[data-rmf]").forEach(b=>b.onclick=()=>{const m=clone(S.meals[S.foodDate]);m.items.splice(+b.dataset.rmf,1);S.meals[S.foodDate]=m;save("log/meals/"+S.foodDate,m);render()});
  if($("add-body"))$("add-body").onclick=()=>{const date=notFuture($("b-date").value);const bad=bodyProblem($("b-w").value,$("b-waist").value);if(bad){toast(bad.toUpperCase());return}const w=num($("b-w").value),wa=num($("b-waist").value);const r=clone(S.body[date]||{date});if(w>0)r.weight=w;if(wa>0)r.waist=wa;S.body[date]=r;save("log/body/"+date,r);toast("WEIGH-IN +10 XP");render()};
}
/* a date from a picker: empty or in the future means today */
function notFuture(v){const t=today();return v&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&v<=t?v:t}
function syncDraft(){const d=S.draft[S.active];if(!d)return;
  if($("in-w"))d.w=parseFloat(String($("in-w").value).replace(",","."))||0;if($("in-r"))d.r=$("in-r").value;if($("in-rir"))d.rir=$("in-rir").value;if($("in-wu"))d.wu=$("in-wu").checked}
function go(t){S.tab=t;S.cancelAsk=false;try{localStorage.setItem("iq_tab",t)}catch(e){}window.scrollTo(0,0);render()}
document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>go(b.dataset.tab));
setInterval(()=>{const el=$("elapsed");const s=session();if(el&&s&&s.started)el.textContent=`⏱ ${Math.max(0,Math.round((Date.now()-new Date(s.started))/60000))} min`},30000);

export {bind,go};
