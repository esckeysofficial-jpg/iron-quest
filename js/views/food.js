// FOOD tab, supplements, meal templates
import {S} from "../core/state.js";
import {P,clone,esc,fmtDate,today} from "../core/util.js";
import {countPlant,foodTotals} from "../game/stats.js";
import {enqueue,save} from "../core/sync.js";
import {tplTotals} from "../game/log.js";
import {renderSoft} from "./render.js";
import {foodSwitch,viewRecipes} from "./recipes.js";

function viewFood(){
  if(S.foodView==="recipes")return foodSwitch()+viewRecipes();
  const m=S.meals[S.foodDate]||{date:S.foodDate,items:[]};const p=S.plan||{};const cp=countPlant();
  const kT=p.kcal||2250,pMin=p.proteinMin||150,pMax=p.proteinMax||170;const t=foodTotals(m);
  return `${foodSwitch()}<div class="row between"><h2>RATIONS</h2><input type="date" id="f-date" value="${S.foodDate}" max="${today()}" aria-label="Food date"></div>
  <div class="pnl"><div class="stats">
    <div class="stat"><span class="label">Calories</span><div class="v">${Math.round(t.kcal)} <small>/ ${kT}</small></div><div class="meter ${t.kcal>kT*1.1?"boss":"gold"}"><i style="width:${Math.min(100,t.kcal/kT*100)}%"></i></div><span class="small muted">${t.kcal<=kT?Math.round(kT-t.kcal)+" left":Math.round(t.kcal-kT)+" over"}</span></div>
    <div class="stat"><span class="label">Protein g</span><div class="v">${Math.round(t.prot)} <small>/ ${pMin}–${pMax}</small></div><div class="meter hp"><i style="width:${Math.min(100,t.prot/pMin*100)}%"></i></div><span class="small muted">${t.prot>=pMin?"Target hit +30 XP":Math.round(pMin-t.prot)+" g to go"}${t.plant?` · plant ${Math.round(t.plant)} g not counted`:""}</span></div>
  </div>${(()=>{const sfT=(S.plan&&S.plan.satFatMax)||20;return `<div class="stat" style="margin-top:12px"><span class="label">Saturated fat g</span><div class="v">${Math.round(t.sf*10)/10} <small>/ max ${sfT}</small></div><div class="meter ${t.sf>sfT?"boss":"gold"}"><i style="width:${Math.min(100,t.sf/sfT*100)}%"></i></div><span class="small muted">${t.sf<=sfT?Math.round((sfT-t.sf)*10)/10+" g left":Math.round((t.sf-sfT)*10)/10+" g over, LDL!"}${t.sfMissing?` · ${t.sfMissing} older item${t.sfMissing>1?"s":""} without sat-fat data`:""}</span></div>`})()}</div>
  <div class="pnl flat"><div class="list">${m.items.length?m.items.map((it,i)=>`<div class="item"><div><div>${esc(it.name)}${it.est?' <span class="badge b-flat">EST</span>':""}</div><div class="meta">${Math.round(it.kcal||0)} kcal · ${it.protein||0} g protein${it.plant&&!cp?" (plant, not counted)":""}${it.sf!=null?` · ${it.sf} g sat fat`:""}</div></div><button data-rmf="${i}" aria-label="Remove">×</button></div>`).join(""):`<p class="empty">Nothing logged for ${fmtDate(S.foodDate)}. Tell the coach what you ate, or send a photo.</p>`}</div></div>
  ${suppsPanel()}
  ${templatesPanel(m)}
  <details class="pnl flat"><summary class="label" style="cursor:pointer">Add by hand</summary><div class="form">
    <input class="full" id="fd-name" placeholder="Food" aria-label="Food"><input id="fd-kcal" inputmode="numeric" placeholder="kcal" aria-label="kcal"><input id="fd-prot" inputmode="decimal" placeholder="protein g" aria-label="Protein g"><input id="fd-sf" inputmode="decimal" placeholder="sat fat g" aria-label="Saturated fat g">
    <div class="opts full"><label><input type="checkbox" id="fd-plant"> Plant protein</label><label><input type="checkbox" id="fd-est"> Estimate</label></div>
    <div class="full row">${quick().map((q,i)=>`<button class="qf" data-q="${i}">${esc(q.name)}</button>`).join("")}</div>
    <button class="btn full" id="add-food">+ ADD FOOD</button></div></details>`;
}
function quick(){return (S.plan&&S.plan.quickFoods)||[]}
function suppTaken(d){return ((S.meals[d]||{}).supps)||{}}
function saveSupps(list){S.supps=list;if(S.db)enqueue(()=>S.db.doc(P("supps")).set({list}))}
function toggleSupp(name,date,on){date=date||S.foodDate||today();const m=clone(S.meals[date]||{date,items:[]});m.supps={...(m.supps||{})};if(on===undefined)on=!m.supps[name];if(on)m.supps[name]=new Date().toISOString();else delete m.supps[name];S.meals[date]=m;save("log/meals/"+date,m);renderSoft()}
function suppsPanel(){const L=S.supps||[];const f=S.supForm;
  let h=`<div class="pnl"><div class="row between"><h2>SUPPLEMENTS</h2><button class="btn small alt" id="sup-add">${f?"CLOSE":"+ ADD"}</button></div><div class="small muted" style="margin-bottom:6px">Taken every day. Nothing to log.</div>`;
  if(f)h+=`<div class="row" style="gap:6px;flex-wrap:wrap;margin:8px 0"><input id="sup-name" placeholder="Name" style="flex:2;min-width:120px"><input id="sup-dose" placeholder="Dose (e.g. 5 g)" style="flex:1;min-width:80px"><select id="sup-when" style="flex:1;min-width:100px"><option value="morning">Morning</option><option value="evening">Evening</option></select><button class="btn small" id="sup-save">SAVE</button></div>`;
  const grp=[["morning","☀️ MORNING"],["evening","🌙 EVENING"]];const other=L.filter(x=>!["morning","evening"].includes(x.when));
  for(const [k,label] of grp.concat(other.length?[["__other","OTHER"]]:[])){const g=k==="__other"?other:L.filter(x=>x.when===k);
    h+=`<div class="label" style="margin:10px 0 4px">${label}</div>`;
    h+=g.length?g.map(x=>`<div class="row between" style="padding:6px 0;border-top:2px solid var(--line)"><span><b>${esc(x.name)}</b>${x.dose?` <span class="muted">· ${esc(x.dose)}</span>`:""}</span><button type="button" data-supdel="${L.indexOf(x)}" title="Remove" style="background:none;border:0;color:var(--muted,#9a8fc0);font-size:16px;cursor:pointer">✕</button></div>`).join(""):`<div class="small muted">Nothing here.</div>`}
  return h+`</div>`}
function templatesPanel(m){const L=S.templates||[];const f=S.tplForm;
  let h=`<div class="pnl"><div class="row between"><h2>MY MEALS</h2>${m.items.length&&!f?`<button class="btn small alt" id="tpl-new">+ SAVE AS MEAL</button>`:""}</div>`;
  if(f){h+=`<p class="small muted">Pick the foods that belong to this meal and give it a name, e.g. "Standard breakfast".</p>
    <input id="tpl-name" maxlength="40" placeholder="Meal name" value="${esc(f.name||"")}" aria-label="Meal name">
    <div class="list">${m.items.map((it,i)=>`<label class="item" style="justify-content:flex-start;gap:12px"><input type="checkbox" data-tpli="${i}" ${f.pick.includes(i)?"checked":""}><span>${esc(it.name)} <span class="muted small">· ${Math.round(it.kcal||0)} kcal · ${it.protein||0} g</span></span></label>`).join("")}</div>
    <div class="row"><button class="btn small" id="tpl-save">SAVE MEAL</button><button class="btn small alt" id="tpl-cancel">CANCEL</button></div>`}
  if(!L.length&&!f)h+=`<p class="empty">No saved meals yet. Log the foods of a meal you eat often, then tap SAVE AS MEAL. Next time it's one tap, or tell the coach "standard breakfast".</p>`;
  h+=L.map(t=>{const tt=tplTotals(t);const del=S.tplDel===t.id;return `<div class="item"><div style="min-width:0"><div><b>${esc(t.name)}</b></div><div class="meta">${t.items.length} item${t.items.length>1?"s":""} · ${Math.round(tt.kcal)} kcal · ${Math.round(tt.prot)} g protein</div></div>
    <div class="row" style="flex-wrap:nowrap"><button class="btn small" data-tpladd="${esc(t.id)}">+ ADD</button><button data-tpldel="${esc(t.id)}" aria-label="Delete ${esc(t.name)}" title="Delete" style="${del?"color:var(--bad);font-size:15px;font-weight:800":""}">${del?"DELETE?":"×"}</button></div></div>`}).join("");
  return h+`</div>`}

export {quick,saveSupps,viewFood};
