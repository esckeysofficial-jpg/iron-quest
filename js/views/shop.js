// SHOP tab: spend XP on clothes, hair and looks. Level and rank never go down when you spend.
import {$,S,reduce} from "../core/state.js";
import {esc,toast,today} from "../core/util.js";
import {save} from "../core/sync.js";
import {ITEMS,RARITY,SLOTS,item} from "../game/catalog.js";
import {balance,blocker,buy,equip,norm,spent,worn} from "../game/wallet.js";
import {drawHero} from "../game/sprites.js";
import {render} from "./render.js";

const n=v=>Math.round(v).toLocaleString("en-US");
function slotNow(){return SLOTS.some(s=>s[0]===S.shopSlot)?S.shopSlot:"top"}
function viewShop(){const g=S.game,sh=norm(S.shop),bal=balance(g.xp,sh),slot=slotNow();
  const pick=item(S.shopPick);const owned=Object.keys(sh.owned).length;
  let h=`<div class="pnl shop-top">
    <canvas id="shop-cv" class="sprite big" width="30" height="40" aria-label="Your hero${pick?" trying on "+esc(pick.name):""}"></canvas>
    <div style="display:flex;flex-direction:column;gap:6px;min-width:0;width:100%">
      <div class="row between"><span class="label">XP to spend</span><div class="lvl" style="color:var(--xp)">${n(bal)}</div></div>
      <span class="small muted">${n(g.xp)} earned · ${n(spent(sh))} spent. Spending never lowers your level: you stay LV ${g.lvl} ${esc(g.rank)}.</span>
      <span class="small muted">Collection ${owned} / ${ITEMS.length}</span>
    </div>
    ${pick?pickPanel(pick,sh,g):`<p class="small muted">Tap any item to try it on. Your body grows from your squat, bench and deadlift (see BUILD on the hero tab), not from the shop.</p>`}</div>`;
  h+=`<div class="pnl flat"><div class="seg" role="group" aria-label="Shop section">${SLOTS.map(([k,l])=>{const tot=ITEMS.filter(i=>i.slot===k).length,mine=ITEMS.filter(i=>i.slot===k&&sh.owned[i.id]).length;
      return `<button type="button" data-shop-slot="${k}" aria-pressed="${k===slot}">${esc(l)} <small class="muted">${mine}/${tot}</small></button>`}).join("")}</div>
    ${sh.equipped[slot]?`<button class="btn small alt" data-shop-off="${slot}">TAKE OFF ${esc(item(sh.equipped[slot])?.name||"").toUpperCase()}</button>`:""}
    <div class="shop-grid">${ITEMS.filter(i=>i.slot===slot).map(i=>card(i,sh,g)).join("")}</div></div>`;
  return h}
function card(i,sh,g){const own=!!sh.owned[i.id],on=sh.equipped[i.slot]===i.id,R=RARITY[i.r];const lock=!own&&blocker(sh,i.id,g);
  return `<button type="button" class="shop-item${S.shopPick===i.id?" sel":""}${on?" on":""}" data-shop-pick="${i.id}" style="border-color:${R.col}">
    <canvas class="sprite mini" width="30" height="40" data-shop-thumb="${i.id}" aria-hidden="true"></canvas>
    <span class="nm">${esc(i.name)}</span><span class="rar" style="color:${R.col}">${R.label}</span>
    <span class="pr">${on?"WORN":own?"OWNED":(lock&&/^Needs|Unlocks/.test(lock)?"🔒 ":"")+n(i.price)+" XP"}</span></button>`}
function pickPanel(i,sh,g){const own=!!sh.owned[i.id],on=sh.equipped[i.slot]===i.id,R=RARITY[i.r];const err=own?"":blocker(sh,i.id,g);
  const btn=on?`<button class="btn alt" data-shop-off="${i.slot}">TAKE OFF</button>`:own?`<button class="btn gold" data-shop-wear="${i.id}">WEAR</button>`
    :err?`<button class="btn alt" disabled>${esc(err.toUpperCase())}</button>`
    :S.shopAsk===i.id?`<button class="btn gold" data-shop-buy="${i.id}">CONFIRM: SPEND ${n(i.price)} XP</button>`:`<button class="btn" data-shop-buy="${i.id}">BUY · ${n(i.price)} XP</button>`;
  return `<div class="row between" style="gap:8px;flex-wrap:wrap"><div><b>${esc(i.name)}</b> <span class="small" style="color:${R.col}">${R.label}</span>
    <div class="small muted">${[i.lvl?`Needs LV ${i.lvl}`:"",i.desc||""].filter(Boolean).map(esc).join(" · ")||"&nbsp;"}</div></div>
    <div class="row" style="gap:6px">${btn}<button class="btn small alt" data-shop-pick="">✕</button></div></div>`}
/* gear for a preview: what's worn, with the item being tried on swapped in */
function gearWith(id){const gw=worn(S.shop);const it=item(id);if(it)gw[it.slot]=it;return gw}
let shopT=null;
function drawShop(){const g=S.game;const tier=g.build?g.build.tier:0;
  document.querySelectorAll("[data-shop-thumb]").forEach(cv=>drawHero(cv,g.lvl,g.cut,0,null,{build:tier,gear:gearWith(cv.dataset.shopThumb)}));
  clearInterval(shopT);const cv=$("shop-cv");if(!cv)return;let f=0;const draw=()=>{const c=$("shop-cv");if(!c){clearInterval(shopT);return}drawHero(c,g.lvl,g.cut,f++,null,{build:tier,gear:gearWith(S.shopPick)})};
  draw();if(!reduce)shopT=setInterval(draw,600)}
function setShop(next){S.shop=next;save("shop",next)}
function bindShop(v){
  v.querySelectorAll("[data-shop-slot]").forEach(b=>b.onclick=()=>{S.shopSlot=b.dataset.shopSlot;S.shopPick=null;S.shopAsk=null;render()});
  v.querySelectorAll("[data-shop-pick]").forEach(b=>b.onclick=()=>{const id=b.dataset.shopPick||null;S.shopPick=S.shopPick===id?null:id;S.shopAsk=null;render();if(id&&$("shop-cv"))$("shop-cv").scrollIntoView({block:"nearest",behavior:reduce?"auto":"smooth"})});
  v.querySelectorAll("[data-shop-buy]").forEach(b=>b.onclick=()=>{const id=b.dataset.shopBuy;
    if(S.shopAsk!==id){S.shopAsk=id;render();setTimeout(()=>{if(S.shopAsk===id){S.shopAsk=null;render()}},5000);return}
    S.shopAsk=null;const r=buy(S.shop,id,S.game,today());if(r.error){toast(r.error.toUpperCase());render();return}
    setShop(r.shop);toast(`BOUGHT ${item(id).name.toUpperCase()}!`,true);render()});
  v.querySelectorAll("[data-shop-wear]").forEach(b=>b.onclick=()=>{const it=item(b.dataset.shopWear);const r=equip(S.shop,it.slot,it.id);if(r.error){toast(r.error.toUpperCase());return}setShop(r.shop);toast("WEARING "+it.name.toUpperCase());render()});
  v.querySelectorAll("[data-shop-off]").forEach(b=>b.onclick=()=>{const r=equip(S.shop,b.dataset.shopOff,null);setShop(r.shop);render()});
}
export {bindShop,drawShop,viewShop};
