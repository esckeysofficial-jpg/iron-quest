// RECIPES (inside the FOOD tab): exact ingredients, calories that scale every amount, one-tap logging
import {$,S} from "../core/state.js";
import {clone,esc,toast,today} from "../core/util.js";
import {save} from "../core/sync.js";
import {countPlant,foodTotals} from "../game/stats.js";
import {logTemplate} from "../game/log.js";
import {render,renderSoft} from "./render.js";

/* An ingredient: {name, amt, unit:"g"|"ml"|"pcs", k, p, sf (kcal, protein, sat fat per 100 g/ml, or per 1 pc), plant?, lock?, est?} */
const UNITS=["g","ml","pcs"];
const per=u=>u==="pcs"?1:100;
const r1=x=>Math.round(x*10)/10;
function saveRecipes(){save("recipes",{list:S.recipes||[]})}
function findRecipe(name){const n=String(name||"").toLowerCase().trim();if(!n)return null;const L=S.recipes||[];
  return L.find(r=>r.id===name)||L.find(r=>r.name.toLowerCase()===n)||L.find(r=>r.name.toLowerCase().includes(n))||L.find(r=>n.includes(r.name.toLowerCase()))||null}
function itemNums(it,amt){const f=(+amt||0)/per(it.unit);return {kcal:(+it.k||0)*f,prot:(+it.p||0)*f,sf:(+it.sf||0)*f}}
function baseKcal(r){return (r.items||[]).reduce((a,it)=>a+itemNums(it,it.amt).kcal,0)}
/* round like a kitchen scale: 5 g steps for bigger amounts, 1 g for small ones, whole pieces */
function roundAmt(x,u){if(u==="pcs")return Math.max(0,Math.round(x*2)/2);if(x>=40)return Math.round(x/5)*5;return Math.round(x)}
/* every unlocked amount scales by one factor so the total lands on the target; locked items (oil, spices) stay */
function scaleRecipe(r,target){const items=r.items||[];let lockedK=0,freeK=0;
  for(const it of items){const k=itemNums(it,it.amt).kcal;if(it.lock)lockedK+=k;else freeK+=k}
  const base=lockedK+freeK;let f=1;if(target&&freeK>0)f=Math.max(0,(target-lockedK)/freeK);
  const out=items.map(it=>{const amt=it.lock?+it.amt:roundAmt((+it.amt||0)*f,it.unit);return {...it,amt,...itemNums(it,amt)}});
  const cp=countPlant();const tot={kcal:0,prot:0,plant:0,sf:0};
  for(const x of out){tot.kcal+=x.kcal;tot.sf+=x.sf;if(x.plant&&!cp)tot.plant+=x.prot;else tot.prot+=x.prot}
  return {items:out,tot,f,base,lockedK,minK:lockedK}}
function amtTxt(x){return `${+x.amt}${x.unit==="pcs"?" pc":" "+x.unit}`}
/* log at the scaled amounts, like a saved meal: one food-log line per ingredient */
function logRecipe(r,target,date){const sc=scaleRecipe(r,target);
  const items=sc.items.filter(x=>x.amt>0&&(x.kcal>0||x.prot>0)).map(x=>{const o={name:`${x.name} ${amtTxt(x)} (${r.name})`,kcal:Math.round(x.kcal),protein:r1(x.prot),sf:r1(x.sf)};if(x.plant)o.plant=true;if(x.est)o.est=true;return o});
  return {tot:logTemplate({name:r.name,items},date||S.foodDate||today()),sc}}
function cleanItem(i){const o={name:String(i.name||"").trim().slice(0,120),amt:Math.max(0,+i.amt||+i.amount||0),unit:UNITS.includes(i.unit)?i.unit:"g",
  k:Math.max(0,+(i.k??i.kcal_per_100)||0),p:Math.max(0,+(i.p??i.protein_per_100)||0),sf:Math.max(0,+(i.sf??i.sat_fat_per_100)||0)};
  if(i.plant)o.plant=true;if(i.lock)o.lock=true;if(i.est)o.est=true;return o}
function upsertRecipe(d){const name=String(d.name||"").trim().slice(0,60);const items=(d.items||[]).map(cleanItem).filter(i=>i.name);
  if(!name)throw new Error("Recipe needs a name");if(!items.length)throw new Error("Recipe needs at least one ingredient");
  const L=(S.recipes||[]).slice();const ex=L.find(r=>(d.id&&r.id===d.id)||r.name.toLowerCase()===name.toLowerCase());
  const rec={id:ex?ex.id:Date.now().toString(36),name,desc:String(d.desc??d.description??(ex?ex.desc:"")??"").slice(0,200),notes:String(d.notes??(ex?ex.notes:"")??"").slice(0,2000),items,created:ex?ex.created:today(),updated:today()};
  if(ex)L[L.indexOf(ex)]=rec;else L.push(rec);S.recipes=L;saveRecipes();return rec}
function recipesText(){const L=S.recipes||[];return L.length?L.map(r=>`${r.name} (${Math.round(baseKcal(r))} kcal as saved: ${r.items.map(i=>i.name+" "+amtTxt(i)+(i.lock?" locked":"")).join(", ")})`).join("; "):"none"}

/* ---------- screen ---------- */
function kcalLeft(){const p=S.plan||{};const kT=p.kcal||2250;const t=foodTotals(S.meals[S.foodDate]||{items:[]});return Math.round(kT-t.kcal)}
function viewRecipes(){const L=S.recipes||[];
  if(S.recEdit)return editorHTML();
  const r=S.recOpen&&L.find(x=>x.id===S.recOpen);if(r)return detailHTML(r);
  return `<div class="pnl"><div class="row between"><h2>RECIPES</h2><button class="btn small" id="rec-new">+ NEW</button></div>
    ${L.length?`<div class="list">${L.map(x=>`<button class="item rec-row" data-recopen="${esc(x.id)}" style="width:100%;text-align:left;background:none;border-left:0;border-right:0;border-top:0;color:inherit;font:inherit;cursor:pointer"><div style="min-width:0"><div><b>${esc(x.name)}</b></div>${x.desc?`<div class="meta">${esc(x.desc)}</div>`:""}<div class="meta">${x.items.length} ingredient${x.items.length>1?"s":""} · ${Math.round(baseKcal(x))} kcal as saved</div></div><span aria-hidden="true" style="color:var(--gold);font-size:20px">›</span></button>`).join("")}</div>`
      :`<p class="empty">No recipes yet. Tap + NEW, or ask the coach: "save tonight's pizza as a recipe".</p>`}</div>`}
function detailHTML(r){const base=Math.round(baseKcal(r));const T=S.recK&&S.recK[r.id]||base;
  const lo=Math.max(50,Math.round(base*0.3/10)*10),hi=Math.max(lo+100,Math.round(base*2/10)*10);const left=kcalLeft();
  return `<div class="pnl"><div class="row between" style="flex-wrap:nowrap"><button class="btn small alt" id="rec-back">‹ RECIPES</button><div class="row" style="flex-wrap:nowrap"><button class="btn small alt" id="rec-edit">EDIT</button><button class="btn small alt" id="rec-del" style="${S.recDel===r.id?"color:var(--bad)":""}">${S.recDel===r.id?"DELETE?":"DELETE"}</button></div></div>
    <h2>${esc(r.name)}</h2>${r.desc?`<p class="small muted" style="margin:0">${esc(r.desc)}</p>`:""}
    <div class="rec-kcal"><label class="label" for="rec-k">Calories for this meal</label>
      <div class="row" style="flex-wrap:nowrap;gap:8px"><button class="btn small alt" data-recstep="-50" aria-label="50 kcal less">−50</button><input type="number" id="rec-kn" inputmode="numeric" value="${Math.round(T)}" aria-label="Calories" style="width:90px;text-align:center;font-weight:800;font-size:19px"><span class="muted">kcal</span><button class="btn small alt" data-recstep="50" aria-label="50 kcal more">+50</button></div>
      <input type="range" id="rec-k" min="${lo}" max="${hi}" step="10" value="${Math.min(hi,Math.max(lo,Math.round(T)))}" aria-label="Calories slider" style="width:100%;padding:0;margin:8px 0 2px;accent-color:var(--gold)">
      <div class="row" style="gap:8px"><button class="btn small alt" id="rec-reset">AS SAVED · ${base}</button>${left>0?`<button class="btn small alt" id="rec-fit" data-left="${left}">FIT TODAY · ${left} LEFT</button>`:""}</div></div>
    <div id="rec-body">${bodyHTML(r,T)}</div>
    ${r.notes?`<details class="small" open><summary class="label" style="cursor:pointer">How to make it</summary><p style="white-space:pre-wrap;margin:8px 0 0">${esc(r.notes)}</p><p class="small muted" style="margin:6px 0 0">Amounts in the notes are for the saved version. The list above is what to weigh now.</p></details>`:""}
  </div>`}
function bodyHTML(r,T){const sc=scaleRecipe(r,T);const t=sc.tot;const sfT=(S.plan&&S.plan.satFatMax)||20;
  const warn=T<sc.lockedK-1?`<p class="small" style="color:var(--bad);margin:0">Locked items alone are ${Math.round(sc.lockedK)} kcal. Unlock something to go lower.</p>`:"";
  return `<div class="sumrow" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;text-align:center"><div><b>${Math.round(t.kcal)}</b><span class="small">kcal</span></div><div><b>${Math.round(t.prot)} g</b><span class="small">protein${t.plant?` · +${Math.round(t.plant)} plant`:""}</span></div><div><b style="${t.sf>sfT/2?"color:var(--bad)":""}">${r1(t.sf)} g</b><span class="small">sat fat</span></div></div>${warn}
    <div class="list">${sc.items.map((x,i)=>`<div class="item"><div style="min-width:0"><div><b style="color:var(--gold)">${esc(amtTxt(x))}</b> ${esc(x.name)}${x.est?' <span class="badge b-flat">EST</span>':""}</div><div class="meta">${Math.round(x.kcal)} kcal · ${r1(x.prot)} g protein${x.plant&&!countPlant()?" (plant, not counted)":""} · ${r1(x.sf)} g sat fat</div></div><button data-reclock="${i}" aria-pressed="${x.lock?"true":"false"}" aria-label="${x.lock?"Unlock":"Lock"} ${esc(x.name)}" title="${x.lock?"Locked: stays the same when calories change":"Scales with calories. Tap to lock"}" style="font-size:18px;${x.lock?"":"opacity:.45"}">${x.lock?"🔒":"🔓"}</button></div>`).join("")}</div>
    <button class="btn full" id="rec-log">LOG THIS · ${Math.round(t.kcal)} KCAL${S.foodDate!==today()?" TO "+esc(S.foodDate):""}</button>`}
function editorHTML(){const d=S.recEdit;
  const row=(it,i)=>`<div class="rec-ing" style="border-top:2px dashed var(--line);padding-top:8px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px">
    <input class="ri-name" data-i="${i}" value="${esc(it.name)}" placeholder="Product, brand" aria-label="Ingredient ${i+1} name" style="grid-column:1/-1">
    <label class="small muted">Amount<input class="ri-amt" inputmode="decimal" value="${it.amt||""}" aria-label="Amount" style="width:100%"></label>
    <label class="small muted">Unit<select class="ri-unit" aria-label="Unit" style="width:100%">${UNITS.map(u=>`<option ${u===it.unit?"selected":""}>${u}</option>`).join("")}</select></label>
    <label class="small muted">kcal /100<input class="ri-k" inputmode="decimal" value="${it.k||it.k===0?it.k:""}" aria-label="kcal per 100" style="width:100%"></label>
    <label class="small muted">Protein /100<input class="ri-p" inputmode="decimal" value="${it.p||it.p===0?it.p:""}" aria-label="Protein per 100" style="width:100%"></label>
    <label class="small muted">Sat fat /100<input class="ri-sf" inputmode="decimal" value="${it.sf||it.sf===0?it.sf:""}" aria-label="Saturated fat per 100" style="width:100%"></label>
    <button type="button" class="btn small alt" data-recrm="${i}" aria-label="Remove ingredient">REMOVE</button>
    <div class="opts" style="grid-column:1/-1;display:flex;gap:14px"><label><input type="checkbox" class="ri-plant" ${it.plant?"checked":""}> Plant protein</label><label><input type="checkbox" class="ri-lock" ${it.lock?"checked":""}> Locked</label></div></div>`;
  return `<div class="pnl"><div class="row between"><h2>${d.id?"EDIT RECIPE":"NEW RECIPE"}</h2></div>
    <input id="re-name" maxlength="60" placeholder="Name, e.g. Protein pizza" value="${esc(d.name||"")}" aria-label="Recipe name">
    <input id="re-desc" maxlength="200" placeholder="What it is, e.g. thin crispy base, chicken, 10% cheese" value="${esc(d.desc||"")}" aria-label="Description">
    <p class="small muted" style="margin:0">Per 100 g (or 100 ml) from the label. For pieces, enter the numbers for 1 piece. Locked items keep their amount when you change calories.</p>
    <div id="re-items" style="display:flex;flex-direction:column;gap:8px">${(d.items||[]).map(row).join("")}</div>
    <button type="button" class="btn small alt" id="re-add">+ INGREDIENT</button>
    <label class="small muted">How to make it<textarea id="re-notes" rows="4" style="width:100%" placeholder="Water, oil, oven temperature, order of toppings">${esc(d.notes||"")}</textarea></label>
    <div class="row"><button class="btn" id="re-save">SAVE RECIPE</button><button class="btn alt" id="re-cancel">CANCEL</button></div></div>`}
function readEditor(){const d=S.recEdit;if(!d||!$("re-name"))return d;d.name=$("re-name").value;d.desc=$("re-desc").value;d.notes=$("re-notes").value;
  const nb=x=>{const v=parseFloat(String(x).replace(",","."));return isNaN(v)?0:v};
  const prev=d.items||[];d.items=[...document.querySelectorAll("#re-items .rec-ing")].map((el,n)=>({est:!!(prev[n]&&prev[n].est),name:el.querySelector(".ri-name").value,amt:nb(el.querySelector(".ri-amt").value),unit:el.querySelector(".ri-unit").value,k:nb(el.querySelector(".ri-k").value),p:nb(el.querySelector(".ri-p").value),sf:nb(el.querySelector(".ri-sf").value),plant:el.querySelector(".ri-plant").checked,lock:el.querySelector(".ri-lock").checked}));return d}

/* the numbers below the slider change live; the slider itself is not re-drawn, so dragging keeps working */
function setTarget(r,T,fromSlider){S.recK=S.recK||{};S.recK[r.id]=Math.max(0,Math.round(T));const b=$("rec-body");if(b)b.innerHTML=bodyHTML(r,S.recK[r.id]);
  if($("rec-kn")&&document.activeElement!==$("rec-kn"))$("rec-kn").value=S.recK[r.id];if(!fromSlider&&$("rec-k"))$("rec-k").value=S.recK[r.id]}
function bindRecipes(v){
  const tabs=v.querySelectorAll("[data-foodview]");tabs.forEach(b=>b.onclick=()=>{S.foodView=b.dataset.foodview;S.recDel=null;render()});
  if($("rec-new"))$("rec-new").onclick=()=>{S.recEdit={name:"",desc:"",notes:"",items:[{name:"",amt:100,unit:"g",k:0,p:0,sf:0}]};render()};
  v.querySelectorAll("[data-recopen]").forEach(b=>b.onclick=()=>{S.recOpen=b.dataset.recopen;S.recDel=null;window.scrollTo(0,0);render()});
  if($("rec-back"))$("rec-back").onclick=()=>{S.recOpen=null;S.recDel=null;render()};
  const r=S.recOpen&&(S.recipes||[]).find(x=>x.id===S.recOpen);
  if(r&&$("rec-k")){
    $("rec-k").oninput=e=>setTarget(r,+e.target.value,true);
    $("rec-kn").oninput=e=>{const n=+e.target.value;if(n>0)setTarget(r,n)};$("rec-kn").onchange=e=>{const n=+e.target.value;if(n>0)setTarget(r,n)};
    v.querySelectorAll("[data-recstep]").forEach(b=>b.onclick=()=>setTarget(r,((S.recK&&S.recK[r.id])||baseKcal(r))+(+b.dataset.recstep)));
    $("rec-reset").onclick=()=>setTarget(r,baseKcal(r));
    if($("rec-fit"))$("rec-fit").onclick=()=>setTarget(r,+$("rec-fit").dataset.left);
    $("rec-body").onclick=e=>{const lk=e.target.closest("[data-reclock]");if(lk){const i=+lk.dataset.reclock;const L=S.recipes.slice();const rr=clone(r);rr.items[i].lock=!rr.items[i].lock;if(!rr.items[i].lock)delete rr.items[i].lock;L[L.indexOf(r)]=rr;S.recipes=L;saveRecipes();render();return}
      if(e.target.closest("#rec-log")){const T=(S.recK&&S.recK[r.id])||baseKcal(r);const {tot}=logRecipe(r,T,S.foodDate);toast(`${r.name.toUpperCase()} LOGGED · ${Math.round(tot.kcal)} KCAL TODAY`)}};
    $("rec-edit").onclick=()=>{S.recEdit=clone(r);render()};
    $("rec-del").onclick=()=>{if(S.recDel!==r.id){S.recDel=r.id;render();setTimeout(()=>{if(S.recDel===r.id){S.recDel=null;renderSoft()}},4000);return}
      S.recipes=S.recipes.filter(x=>x.id!==r.id);S.recDel=null;S.recOpen=null;saveRecipes();toast("RECIPE DELETED");render()}}
  if($("re-add"))$("re-add").onclick=()=>{readEditor();S.recEdit.items.push({name:"",amt:100,unit:"g",k:0,p:0,sf:0});render()};
  v.querySelectorAll("[data-recrm]").forEach(b=>b.onclick=()=>{readEditor();S.recEdit.items.splice(+b.dataset.recrm,1);render()});
  if($("re-cancel"))$("re-cancel").onclick=()=>{S.recEdit=null;render()};
  if($("re-save"))$("re-save").onclick=()=>{const d=readEditor();try{const rec=upsertRecipe(d);S.recEdit=null;S.recOpen=rec.id;if(S.recK)delete S.recK[rec.id];toast(`SAVED "${rec.name.toUpperCase()}"`);render()}catch(e){toast(String(e.message||e).toUpperCase())}};
}
function foodSwitch(){const rv=S.foodView==="recipes";return `<div class="seg row" role="group" aria-label="Food screen" style="gap:0;margin:0 3px 6px"><button data-foodview="log" aria-pressed="${!rv}" style="flex:1">FOOD LOG</button><button data-foodview="recipes" aria-pressed="${rv}" style="flex:1">RECIPES${(S.recipes||[]).length?" · "+S.recipes.length:""}</button></div>`}

export {baseKcal,bindRecipes,findRecipe,foodSwitch,logRecipe,recipesText,saveRecipes,scaleRecipe,upsertRecipe,viewRecipes};
