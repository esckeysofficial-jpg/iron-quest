// Shop catalog and XP wallet. Run: node --test test/
const test=require("node:test");const assert=require("node:assert/strict");
const load=async()=>({...await import("../js/game/catalog.js"),...await import("../js/game/wallet.js")});
const G=(xp,lvl=1,tier=0)=>({xp,lvl,build:{tier}});

test("catalog: unique ids, every item in a known slot with a price",async()=>{const {ITEMS,SLOTS,RARITY}=await load();
  const slots=new Set(SLOTS.map(s=>s[0]));assert.equal(new Set(ITEMS.map(i=>i.id)).size,ITEMS.length);assert.ok(ITEMS.length>=150);
  for(const i of ITEMS){assert.ok(slots.has(i.slot),i.id);assert.ok(RARITY[i.r],i.id);assert.ok(i.price>0&&i.price%50===0,i.id)}
  for(const s of slots)assert.ok(ITEMS.some(i=>i.slot===s),s)});

test("catalog: prices make buying everything a multi-year goal",async()=>{const {ITEMS,catalogTotal}=await load();
  const weekly=1200;assert.ok(catalogTotal()/weekly>52*3,"more than 3 years of steady training");
  const cheapest=Math.min(...ITEMS.map(i=>i.price));assert.ok(cheapest<=weekly,"something is buyable in the first week");
  const leg=ITEMS.filter(i=>i.r==="legendary");assert.ok(leg.every(i=>i.price>=weekly*4&&i.lvl>=20))});

test("buying spends XP but lifetime XP (and so level) is untouched",async()=>{const {buy,balance,spent,blankShop,item}=await load();
  const id="top-tee-red";const p=item(id).price;const r=buy(blankShop(),id,G(1000),"2026-12-08");
  assert.ok(r.shop);assert.equal(spent(r.shop),p);assert.equal(balance(1000,r.shop),1000-p);
  assert.equal(r.shop.equipped.top,id,"a new item is worn straight away");assert.deepEqual(r.shop.owned[id],{p,d:"2026-12-08"})});

test("can't buy without enough XP, twice, or before the level or build needed",async()=>{const {buy,blocker,blankShop,item,ITEMS}=await load();
  const id="top-tee-red";const p=item(id).price;
  assert.match(buy(blankShop(),id,G(p-1)).error,/XP short/);
  const once=buy(blankShop(),id,G(10*p)).shop;assert.equal(buy(once,id,G(10*p)).error,"Owned");
  const epic=ITEMS.find(i=>i.r==="epic"&&!i.tier);assert.match(blocker(blankShop(),epic.id,G(1e6,5)),/Needs LV 10/);assert.equal(blocker(blankShop(),epic.id,G(1e6,10)),"");
  const gated=item("back-aura-mass");assert.ok(blocker(blankShop(),gated.id,G(1e7,50,8)));assert.equal(blocker(blankShop(),gated.id,G(1e7,50,9)),"")});

test("price paid is kept, so later price changes don't change the balance",async()=>{const {balance}=await load();
  const shop={owned:{"top-tee-red":{p:123,d:"2026-01-01"}},equipped:{}};assert.equal(balance(1000,shop),877)});

test("equip and take off; only owned items can be worn",async()=>{const {buy,equip,worn,blankShop}=await load();
  let s=buy(blankShop(),"top-tee-red",G(1e5),"d").shop;s=buy(s,"top-tank-black",G(1e5),"d").shop;
  assert.equal(worn(s).top.id,"top-tank-black");
  s=equip(s,"top","top-tee-red").shop;assert.equal(worn(s).top.id,"top-tee-red");
  assert.equal(equip(s,"top","top-hoodie-grey").error,"Buy it first");assert.equal(equip(s,"head","top-tee-red").error,"Unknown item");
  s=equip(s,"top",null).shop;assert.equal(worn(s).top,undefined);assert.ok(s.owned["top-tee-red"],"taking off keeps it owned")});

test("worn ignores junk and items that aren't owned",async()=>{const {worn}=await load();
  assert.deepEqual(worn(null),{});assert.deepEqual(worn({equipped:{top:"nope",head:"head-cap-red"},owned:{}}),{})});
