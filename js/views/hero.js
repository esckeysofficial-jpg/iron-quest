// HERO tab
import {SITE} from "../core/site.js";
import {S} from "../core/state.js";
import {esc,fmtDate,today} from "../core/util.js";
import {nextDay} from "../game/plan.js";
import {allKeys,history,metric,schedLabel,todayPlan} from "../game/stats.js";
import {checkinDue} from "./checkin.js";
import {bossPanel} from "../game/bosses.js";
import {BUILD_TIERS} from "../game/build.js";
import {balance} from "../game/wallet.js";

function viewHero(){
  const g=S.game,p=S.plan||{},pr=S.profile||{};
  const pct=Math.round(g.rest/g.next*100);
  const bench=g.bench?g.bench.v:0,squat=g.squat?g.squat.v:0,pull=g.pull?g.pull.v:0;
  let h=`<div class="pnl"><canvas id="hero-cv" class="scene" width="160" height="112" aria-label="Your character in the gym"></canvas><div>
    <div style="display:flex;flex-direction:column;gap:8px;min-width:0;width:100%">
      <div class="row between" style="flex-wrap:nowrap"><span class="label">${esc(pr.name||"Hero")}</span><button class="btn small alt" id="edit-profile">✎ EDIT</button></div><div class="lvl">LV ${g.lvl}</div><div class="rank">${g.rank}</div>
      <div class="meter seg"><i style="width:${pct}%"></i></div>
      <span class="small muted">${g.rest} / ${g.next} XP to LV ${g.lvl+1} · ${g.xp} total</span>
      <button class="btn small alt" data-tab-go="shop" style="align-self:flex-start">🛒 ${balance(g.xp,S.shop).toLocaleString("en-US")} XP TO SPEND</button>
    </div></div>
    <div class="streak"><span class="flame" aria-hidden="true">🔥</span><div style="flex:1"><b>${g.st.weeks}-week streak</b><div class="small muted">This week ${g.st.thisWeek} / ${g.st.target} workouts${g.st.weeks>1?` · +${25*(g.st.weeks-1)} XP bonus`:""}</div><div class="small muted">Schedule ${esc(schedLabel(pr.schedule))} · today: <b style="color:var(--gold)">${(()=>{const tp=todayPlan();return tp.done?"done ✔":tp.rest?"rest day":esc(nextDay()||"train")})()}</b></div></div>
      <div class="dots" aria-label="${g.st.thisWeek} of ${g.st.target} workouts this week">${Array.from({length:g.st.target},(_,i)=>`<i class="${i<g.st.thisWeek?"on":""}"></i>`).join("")}</div></div></div>`;
  {const cd=checkinDue();if(cd.due)h+=`<div class="pnl" style="border-color:var(--xp)"><span class="label" style="color:var(--xp)">${cd.first?"Training survey":"3-month check-in"}</span><h2>${cd.first?"TAKE YOUR TRAINING SURVEY":"CHECK-IN IS DUE"}</h2><p class="small">${cd.first?"Two minutes of questions so your coach can tailor your plan to you.":"Your coach reviews 3 months of progress and adjusts your plan."}</p><button class="btn" id="ci-start">${cd.first?"START SURVEY":"START CHECK-IN"}</button></div>`}
  if(p.coachNote)h+=`<div class="note"><b>Coach:</b> ${esc(p.coachNote)}</div>`;
  const tr=g.tr;
  h+=attrPanel(pr);
  h+=buildPanel(g.build);
  h+=bossPanel(squat);
  h+=`<div class="pnl"><h2>WEIGH-IN</h2><p class="small muted">Morning, after the toilet, before food. +10 XP.</p>
    <div class="form"><input class="full" type="date" id="b-date" value="${today()}" max="${today()}" aria-label="Date"><input id="b-w" inputmode="decimal" placeholder="Weight kg" aria-label="Weight kg"><input id="b-waist" inputmode="decimal" placeholder="Waist cm (navel)" aria-label="Waist cm"><button class="btn full" id="add-body">SAVE WEIGH-IN</button></div>
    ${bodyTable()}</div>`;
  h+=`<div class="pnl flat"><h2>BATTLE LOG</h2><div class="feed">${g.feed.length?g.feed.map(f=>`<div><span><span class="muted">${fmtDate(f.d)}</span> ${esc(f.t)}</span><span class="xpt">+${f.x}</span></div>`).join(""):`<span class="empty">Log your first set to earn XP.</span>`}</div></div>
  <div class="pnl flat"><h2>YOUR DATA</h2><p class="small muted">Everything is stored in your ${SITE?"Iron Quest":"Claude"} account: ${Object.keys(S.workouts).length} workouts, ${Object.keys(S.meals).length} food days, ${Object.keys(S.body).length} weigh-ins. Download a copy any time.</p><button class="btn alt" id="backup">⬇ DOWNLOAD BACKUP</button>
    <label class="btn alt" style="text-align:center;cursor:pointer">${S.importAsk?"⚠ TAP TO REPLACE WITH BACKUP":"⬆ IMPORT BACKUP"}<input type="file" id="import" accept=".json,application/json" hidden></label>
    ${window.claude&&window.claude.signOut?`<button class="btn alt" id="signout">SIGN OUT</button>`:""}${SITE?`<button class="btn alt" id="del-acc">DELETE ACCOUNT</button><a class="small" href="/privacy.html" target="_blank" rel="noopener" style="color:var(--xp)">Rules and privacy</a>`:""}</div>`;
  return h;
}
const DEFAULT_ATTRS=["ex:Barbell bench press","ex:Back squat","ex:Pull-ups (bodyweight)","cut"];
function attrOptions(){const keys=Object.keys(allKeys()).sort();return [{id:"cut",label:"Bodyweight goal"},{id:"waist",label:"Waist"},{id:"streak",label:"Weekly streak"},...keys.map(k=>({id:"ex:"+k,label:k}))]}
function chosenAttrs(pr){const ok=new Set(attrOptions().map(o=>o.id));return (pr.attrs||DEFAULT_ATTRS).filter(a=>ok.has(a))}
function attrCard(id){const g=S.game;
  if(id==="cut"){const tr=g.tr;return stat(g.lose?"Cut · abs":"Size · gain",tr?tr.last:"–","kg",g.cut,"hp",`Goal ${g.goal} kg`)}
  if(id==="waist"){const w=Object.values(S.body).filter(b=>b.waist).sort((a,b)=>a.date<b.date?-1:1);if(!w.length)return stat("Waist","–","cm",0,"hp");
    const d=w[w.length-1].waist-w[0].waist;return stat("Waist",w[w.length-1].waist,"cm",Math.min(1,Math.max(0,-d/8)),"hp",`${d>0?"+":""}${d.toFixed(1)} cm since ${fmtDate(w[0].date)}`)}
  if(id==="streak")return stat("Streak",g.st.weeks,"weeks",g.st.thisWeek/g.st.target,"hp",`${g.st.thisWeek}/${g.st.target} workouts this week`);
  const k=id.slice(3);const h=history(k).map(r=>({d:r.date,m:metric(r.sets)})).filter(x=>x.m);if(!h.length)return stat(k,"–","",0);
  const first=h[0],best=h.reduce((a,b)=>b.m.v>a.m.v?b:a);const reps=best.m.kind==="reps";const pct=first.m.v?(best.m.v-first.m.v)/first.m.v*100:0;
  return stat(k,reps?best.m.v:best.m.v.toFixed(1),reps?"reps":"kg",pct/25,"gold",`${pct>=0?"+":""}${pct.toFixed(0)}% since ${fmtDate(first.d)}`)}
function attrPanel(pr){const chosen=chosenAttrs(pr);
  let h=`<div class="pnl"><div class="row between"><h2>ATTRIBUTES</h2><button class="btn small alt" id="attr-edit">${S.attrEdit?"DONE":"CHOOSE"}</button></div>`;
  if(S.attrEdit)return h+`<p class="small muted">Pick what to show on your hero card.</p><div class="list">${attrOptions().map(o=>`<label class="item" style="justify-content:flex-start;gap:12px"><input type="checkbox" data-attr="${esc(o.id)}" ${chosen.includes(o.id)?"checked":""}> <span>${esc(o.label)}</span></label>`).join("")}</div></div>`;
  return h+(chosen.length?`<div class="stats attrs">${chosen.map(attrCard).join("")}</div>`:`<p class="empty">Nothing chosen. Tap CHOOSE to pick attributes.</p>`)+`<span class="small muted">Lifts show your best estimated 1-rep max in kg (bodyweight moves: most reps in one set) and the gain since your first logged session.</span></div>`}
/* BUILD: body size from the big three; the top look needs elite (1,000 kg) numbers */
function buildPanel(b){if(!b)return "";const L=b.lifts;const row=(lab,v,est)=>`<div class="stat"><span class="label">${lab}</span><div class="v">${v||"–"} <small>${v?"kg":""}</small></div>${est?`<span class="sub">estimated ${esc(est)}</span>`:""}</div>`;
  return `<div class="pnl"><div class="row between"><h2>BUILD</h2><span class="rank">${esc(b.name)}</span></div>
    <div class="row between small"><span>Body ${b.tier+1} / ${b.max+1}</span><span class="muted">${b.next?`${b.total} / ${b.next} kg to ${esc(b.nextName)}`:`${b.total} kg · maximum size`}</span></div>
    <div class="meter gold"><i style="width:${Math.round((b.next?(b.tier+b.frac):b.max)/b.max*100)}%"></i></div>
    <div class="stats" style="grid-template-columns:1fr 1fr 1fr">${row("Squat",L.squat)}${row("Bench",L.bench)}${row("Deadlift",L.deadlift,b.deadliftEstimate)}</div>
    <span class="small muted">Your hero's muscles grow with your best estimated 1-rep max on squat, bench press and deadlift added together. The biggest body starts at ${BUILD_TIERS[BUILD_TIERS.length-1].min.toLocaleString("en-US")} kg, the numbers of Ronnie Coleman and the top heavyweight powerlifters.</span></div>`}
function stat(lab,v,unit,frac,cls,sub){return `<div class="stat"><span class="label">${esc(lab)}</span><div class="v">${v} <small>${unit}</small></div><span class="sub">${sub||"&nbsp;"}</span><div class="meter ${cls||"gold"}"><i style="width:${Math.max(0,Math.min(100,(frac||0)*100))}%"></i></div></div>`}
function bodyTable(){const rows=Object.values(S.body).sort((a,b)=>a.date<b.date?-1:1);if(!rows.length)return "";const lose=S.game?S.game.lose:true;
  let h=`<div class="tbl-wrap"><table class="c"><thead><tr><th>Date</th><th class="num">Weight</th><th>Change</th><th class="num">Waist</th></tr></thead><tbody>`;
  for(let i=rows.length-1;i>=Math.max(0,rows.length-8);i--){const r=rows[i];const prev=rows.slice(0,i).reverse().find(x=>x.weight);let b="–";
    if(prev&&r.weight){const d=r.weight-prev.weight;const good=lose?d<0:d>0;b=`<span class="badge ${Math.abs(d)<0.05?"b-flat":good?"b-up":"b-down"}">${d>0?"+":""}${d.toFixed(1)} kg</span>`}
    h+=`<tr><td>${fmtDate(r.date)}</td><td class="num">${r.weight?r.weight+" kg":"–"}</td><td>${b}</td><td class="num">${r.waist?r.waist+" cm":"–"}</td></tr>`}
  return h+`</tbody></table></div>`}

export {chosenAttrs,viewHero};
