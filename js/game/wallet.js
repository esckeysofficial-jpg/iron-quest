// XP wallet: spending XP in the shop never lowers level or rank.
// Level and rank come from lifetime XP (recomputed from your logs in xp.js). The shop keeps its own record of
// what was bought and the price paid, and the spendable balance is lifetime XP minus everything spent.
// Pure module (no DOM, no app state) so it can be tested in Node.
import {item} from "./catalog.js";

function blankShop(){return {owned:{},equipped:{}}}
function norm(shop){const s=shop&&typeof shop==="object"?shop:{};return {owned:s.owned&&typeof s.owned==="object"?s.owned:{},equipped:s.equipped&&typeof s.equipped==="object"?s.equipped:{}}}
function spent(shop){return Object.values(norm(shop).owned).reduce((a,o)=>a+(+(o&&o.p)||0),0)}
function balance(xp,shop){return (+xp||0)-spent(shop)}
function owns(shop,id){return !!norm(shop).owned[id]}
/* why an item can't be bought right now, or "" if it can; g = {xp,lvl,build:{tier}} */
function blocker(shop,id,g){const it=item(id);if(!it)return "Unknown item";if(owns(shop,id))return "Owned";
  if(it.lvl&&(g.lvl||1)<it.lvl)return `Needs LV ${it.lvl}`;
  if(it.tier&&((g.build&&g.build.tier)||0)<it.tier)return it.desc||"Needs a bigger build";
  const short=it.price-balance(g.xp,shop);if(short>0)return `${short.toLocaleString("en-US")} XP short`;return ""}
/* returns {shop} with the item bought and worn, or {error} */
function buy(shop,id,g,date){const err=blocker(shop,id,g);if(err)return {error:err};const it=item(id);const s=norm(shop);
  return {shop:{owned:{...s.owned,[id]:{p:it.price,d:date}},equipped:{...s.equipped,[it.slot]:id}}}}
/* wear an owned item, or take a slot off with id null */
function equip(shop,slot,id){const s=norm(shop);const eq={...s.equipped};
  if(id==null){delete eq[slot];return {shop:{...s,equipped:eq}}}
  const it=item(id);if(!it||it.slot!==slot)return {error:"Unknown item"};if(!s.owned[id])return {error:"Buy it first"};
  eq[slot]=id;return {shop:{...s,equipped:eq}}}
/* the items worn, keyed by slot; drops anything unknown or not owned */
function worn(shop){const s=norm(shop);const o={};for(const [slot,id] of Object.entries(s.equipped)){const it=item(id);if(it&&it.slot===slot&&s.owned[id])o[slot]=it}return o}

export {balance,blankShop,blocker,buy,equip,norm,owns,spent,worn};
