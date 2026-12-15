// STATS tab and charts
import {S} from "../core/state.js";
import {dateObj,esc,fmtDate,today} from "../core/util.js";
import {dayList,planList} from "../game/plan.js";
import {allKeys,badgeFor,cmp,foodTotals,history,metric,setsTxt,weekVolume} from "../game/stats.js";

function viewProgress(){
  const vol=weekVolume();const ms=Object.entries(vol).sort((a,b)=>b[1]-a[1]);
  let h=`<div class="pnl"><h2>THIS WEEK · SETS PER MUSCLE</h2><p class="small muted">Hard sets since Monday. The dashed band is 10–20 sets, the usual range for growth.</p>
    ${ms.length?ms.map(([m,n])=>`<div class="vol"><span>${esc(m[0].toUpperCase()+m.slice(1))}</span><div class="meter ${n<10?"gold":n>20?"boss":"hp"}"><i style="width:${Math.min(100,n/25*100)}%"></i><span class="band" style="left:40%;width:40%"></span></div><b class="num">${n}</b></div>`).join(""):`<p class="empty">No sets logged this week yet.</p>`}</div>`;
  const km=allKeys();const keys=Object.keys(km);
  const special=String(S.progKey||"").startsWith("__");
  if(!keys.length&&!special)S.progKey="__weight";
  if(!special&&(!S.progKey||!km[S.progKey]))S.progKey=keys.length?keys.sort((a,b)=>km[b]<km[a]?-1:1)[0]:"__weight";
  const groups={};for(const d of dayList())groups[d]=[];groups.Other=[];
  for(const k of keys){let g="Other";for(const d of dayList())if(planList(d).some(p=>p.key===k)){g=d;break}
    if(g==="Other"){const w=Object.values(S.workouts).find(w=>(w.exercises||[]).some(e=>e.key===k&&e.sets.length));if(w&&groups[w.day])g=w.day}groups[g].push(k)}
  const SP=[["__weight","My weight"],["__protein","Protein eaten"],["__kcal","Calories eaten"]];
  h+=`<h2>PROGRESS</h2><select id="prog-sel" aria-label="What to show"><optgroup label="Body & food">${SP.map(([v,l])=>`<option value="${v}" ${S.progKey===v?"selected":""}>${l}</option>`).join("")}</optgroup>${Object.entries(groups).filter(([,v])=>v.length).map(([g,v])=>`<optgroup label="${esc(g)}">${v.sort().map(k=>`<option ${k===S.progKey?"selected":""}>${esc(k)}</option>`).join("")}</optgroup>`).join("")}</select>`;
  if(String(S.progKey).startsWith("__"))return h+trackView(S.progKey);
  const rows=history(S.progKey);const mts=rows.map(r=>metric(r.sets));h+=chart(rows,mts);
  let best=-1;const marks=rows.map((r,i)=>{const m=mts[i];if(!m)return null;const prev=mts.slice(0,i).reverse().find(x=>x&&x.kind===m.kind);const c=prev?cmp(m,prev):null;const pr=m.v>best+0.05&&i>0;if(m.v>best)best=m.v;return {c,pr,m}});
  const kind=mts.find(Boolean)?.kind;
  h+=`<div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Sets</th><th class="num">${kind==="reps"?"Best set":"e1RM"}</th><th>vs last</th></tr></thead><tbody>`;
  for(let i=rows.length-1;i>=0;i--){const r=rows[i],mk=marks[i];let b=mk&&mk.c?badgeFor(mk.c,mk.m.kind):"";if(mk&&mk.pr)b+=` <span class="badge b-pr">PR</span>`;
    h+=`<tr><td>${fmtDate(r.date)}</td><td>${esc(setsTxt(r.sets))}${r.note?`<div class="small muted">${esc(r.note)}</div>`:""}</td><td class="num">${mk?(mk.m.kind==="reps"?mk.m.v:mk.m.v.toFixed(1)):"–"}</td><td>${b||"–"}</td></tr>`}
  return h+`</tbody></table></div><p class="small muted">e1RM = estimated 1-rep max from your best working set: kg × (1 + reps ÷ 30). Warm-ups don't count. Bodyweight moves compare your best single set.</p>`;
}
function trackView(k){const p=S.plan||{};let rows=[],unit,target=null,label,good;
  if(k==="__weight"){rows=Object.values(S.body).filter(b=>b.weight).sort((a,b)=>a.date<b.date?-1:1).map(b=>({date:b.date,v:+b.weight}));unit="kg";label="Weight";
    const g=+(S.profile&&S.profile.goalWeight);target=g||null;const lose=S.game?S.game.lose:true;good=d=>lose?d<0:d>0}
  else{const prot=k==="__protein";rows=Object.values(S.meals).filter(m=>(m.items||[]).length).sort((a,b)=>a.date<b.date?-1:1).map(m=>{const t=foodTotals(m);return {date:m.date,v:Math.round(prot?t.prot:t.kcal)}});
    unit=prot?"g":"kcal";label=prot?"Counted protein":"Calories";target=prot?(p.proteinMin||150):(p.kcal||2250);good=null}
  if(!rows.length)return `<p class="empty">Nothing logged yet. ${k==="__weight"?"Add a weigh-in on the HERO tab.":"Log food on the FOOD tab."}</p>`;
  const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;const last7=rows.filter(r=>(dateObj(today())-dateObj(r.date))/864e5<7).map(r=>r.v);
  let h=chart(rows.map(r=>({date:r.date})),rows.map(r=>({v:r.v})),target);
  h+=`<div class="pnl flat"><div class="stats"><div class="stat"><span class="label">Latest</span><div class="v">${rows[rows.length-1].v} <small>${unit}</small></div></div>
    <div class="stat"><span class="label">7-day average</span><div class="v">${last7.length?(k==="__weight"?avg(last7).toFixed(1):Math.round(avg(last7))):"–"} <small>${unit}</small></div></div></div>
    ${target?`<span class="small muted">${k==="__weight"?`Goal ${target} kg.`:k==="__protein"?`Target ${p.proteinMin||150}–${p.proteinMax||170} g counted protein a day (plant protein not counted).`:`Target about ${target} kcal a day.`}</span>`:""}</div>`;
  h+=`<div class="tbl-wrap"><table class="c"><thead><tr><th>Date</th><th>${label}</th><th>${k==="__weight"?"Change":"vs target"}</th></tr></thead><tbody>`;
  for(let i=rows.length-1;i>=0;i--){const r=rows[i];let b="–";
    if(k==="__weight"){const pr=rows[i-1];if(pr){const d=r.v-pr.v;b=`<span class="badge ${Math.abs(d)<0.05?"b-flat":good(d)?"b-up":"b-down"}">${d>0?"+":""}${d.toFixed(1)} kg</span>`}}
    else{const d=r.v-target;const ok=k==="__protein"?r.v>=target:Math.abs(d)<=target*0.1;b=`<span class="badge ${ok?"b-up":"b-down"}">${d>0?"+":""}${Math.round(d)} ${unit}</span>`}
    h+=`<tr><td>${fmtDate(r.date)}</td><td>${r.v} ${unit}</td><td>${b}</td></tr>`}
  return h+`</tbody></table></div>`}
function chart(rows,ms,target){
  const pts=rows.map((r,i)=>({d:r.date,v:ms[i]&&ms[i].v})).filter(p=>p.v!=null);if(pts.length<2)return "";
  const tv=target!=null&&isFinite(target)?+target:null;
  const W=520,H=170,L=40,R=14,T=14,B=26;let lo=Math.min(...pts.map(p=>p.v),...(tv!=null?[tv]:[])),hi=Math.max(...pts.map(p=>p.v),...(tv!=null?[tv]:[]));const pad=(hi-lo)*0.15||2;lo=Math.floor(lo-pad);hi=Math.ceil(hi+pad);
  const x=i=>L+(W-L-R)*(i/(pts.length-1)),y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo));const n=pts.length-1;
  let path="";pts.forEach((p,i)=>{const X=Math.round(x(i)),Y=Math.round(y(p.v));path+=(i?`L${X},${Y}`:`M${X},${Y}`)});
  const span=hi-lo,step=[0.5,1,2,5,10,20,25,50,100,250,500].find(s=>span/s<=6)||Math.ceil(span/5);const ticks=[];for(let t=Math.ceil(lo/step)*step;t<=hi+1e-9;t+=step)ticks.push(Math.round(t*100)/100);
  const lbl=v=>Number.isInteger(v)?String(v):v.toFixed(1);const lastV=pts[n].v;
  const F='font-size="14" font-family="Rubik,sans-serif" fill="var(--muted)"';
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Progress chart" shape-rendering="crispEdges">
   ${ticks.map(t=>`<line x1="${L}" x2="${W-R}" y1="${Math.round(y(t))}" y2="${Math.round(y(t))}" stroke="var(--line)" stroke-width="1" stroke-dasharray="3 5"/><text x="${L-6}" y="${y(t)+5}" text-anchor="end" ${F}>${lbl(t)}</text>`).join("")}
   ${tv!=null?`<line x1="${L}" x2="${W-R}" y1="${Math.round(y(tv))}" y2="${Math.round(y(tv))}" stroke="var(--gold)" stroke-width="2" stroke-dasharray="8 6"/><text x="${W-R}" y="${Math.round(y(tv))-6}" text-anchor="end" font-size="13" font-family="Rubik,sans-serif" fill="var(--gold)">target ${Math.round(tv)}</text>`:""}
   <path d="${path}" fill="none" stroke="var(--xp)" stroke-width="4"/>
   ${pts.map((p,i)=>`<rect x="${Math.round(x(i))-5}" y="${Math.round(y(p.v))-5}" width="10" height="10" fill="${i===n?"var(--gold)":"var(--bg)"}" stroke="${i===n?"var(--edge)":"var(--xp)"}" stroke-width="2"/>`).join("")}
   <text x="${Math.round(x(n))-10}" y="${Math.round(y(lastV))-12}" text-anchor="end" font-size="15" font-weight="700" font-family="Rubik,sans-serif" fill="var(--gold)">${Math.round(lastV*10)/10}</text>
   <text x="${L}" y="${H-6}" ${F}>${fmtDate(pts[0].d)}</text><text x="${W-R}" y="${H-6}" ${F} text-anchor="end">${fmtDate(pts[n].d)}</text></svg></div>`}

export {viewProgress};
