// Browser tests: the real app in Chromium, with window.claude replaced by an in-memory db (mock.js).
// Run: node --test tests/e2e/   (needs the playwright package and a Chromium)
const test=require("node:test");const assert=require("node:assert/strict");
const {chromium}=require("playwright");const fs=require("fs");const path=require("path");
const ROOT=path.join(__dirname,"..","..");const TYPES={".html":"text/html",".js":"text/javascript",".css":"text/css"};
const PLAN=JSON.parse(fs.readFileSync(path.join(__dirname,"block2-plan.json"),"utf8"));

async function open(t,{clock}={}){const browser=await chromium.launch();t.after(()=>browser.close());
  const ctx=await browser.newContext({viewport:{width:390,height:844}});
  await ctx.route("**/*",r=>{const u=new URL(r.request().url());if(u.host!=="app.test")return r.fulfill({status:200,body:""});
    let p=path.join(ROOT,decodeURIComponent(u.pathname));if(p.endsWith("/"))p+="index.html";
    return fs.existsSync(p)?r.fulfill({status:200,body:fs.readFileSync(p),contentType:TYPES[path.extname(p)]||"text/plain"}):r.fulfill({status:404,body:""})});
  await ctx.addInitScript({path:path.join(__dirname,"mock.js")});const page=await ctx.newPage();const errs=[];
  page.on("pageerror",e=>errs.push(e.message));t.after(()=>assert.deepEqual(errs,[],"no page errors"));
  if(clock)await page.clock.install({time:new Date(clock)});
  await page.goto("http://app.test/");await page.fill("#r-name","Tester");await page.fill("#r-weight","85");await page.click("#r-tpl");await page.waitForTimeout(400);
  const P={page,toast:()=>page.locator("#toast").innerText(),val:s=>page.locator(s).inputValue(),
    tab:async n=>{await page.click(`nav button[data-tab=${n}]`);await page.waitForTimeout(150)},
    /* pick a day, answer "Which gym today?" when it is asked */
    start:async(d,g)=>{await page.click(`[data-start='${d}']`);const q=page.locator("#gym-ask [data-gym-pick]");if(await q.count())await(g?q.filter({hasText:g}):q).first().click();await page.waitForTimeout(80)},
    sets:()=>page.locator(".card.active .sets .set").count(),
    store:()=>page.evaluate(()=>window.__store()),
    seed:async f=>{await page.evaluate(f);await page.reload();await page.waitForTimeout(2600)},
    log:async(w,r)=>{await page.fill("#in-w",String(w));await page.fill("#in-r",String(r));await page.click("#log-set");await page.waitForTimeout(80);if(await page.locator("#c-ok").isVisible())await page.click("#c-ok")}};
  return P}

test("set logging refuses negative, junk and absurd numbers",async t=>{const a=await open(t);await a.tab("train");await a.start("Push");
  await a.log(60,8);assert.equal(await a.sets(),1);
  for(const [w,r,msg] of [[-20,8,/NEGATIVE/],["abc",8,/NUMBER/],[9999,8,/500/],[60,0,/REPS/],[60,150,/100/]]){await a.log(w,r);assert.match(await a.toast(),msg);assert.equal(await a.sets(),1)}
  await a.log("62,5",8);assert.equal(await a.sets(),2,"comma decimal works")});

test("a typed weight survives switching to another exercise and back",async t=>{const a=await open(t);await a.tab("train");await a.start("Push");
  const keys=await a.page.locator("[data-act]").evaluateAll(b=>b.map(x=>x.dataset.act));
  await a.page.fill("#in-w","77.5");await a.page.click(`[data-act="${keys[1]}"]`);await a.page.click(`[data-act="${keys[0]}"]`);assert.equal(await a.val("#in-w"),"77.5")});

test("adding an exercise that is already there (any case) opens it instead of a duplicate",async t=>{const a=await open(t);await a.tab("train");await a.start("Push");
  await a.page.fill("#new-ex","Cable crunch");await a.page.click("#add-ex");await a.page.fill("#new-ex","cable CRUNCH");await a.page.click("#add-ex");
  assert.equal((await a.page.locator(".ex-name").allInnerTexts()).filter(x=>/crunch/i.test(x)).length,1)});

test("a new workout does not inherit the last workout's unlogged reps",async t=>{const a=await open(t);await a.tab("train");
  await a.page.locator("details.small summary").last().click();await a.page.fill("#t-date","2026-12-01");await a.page.locator("#t-date").dispatchEvent("change");
  await a.start("Push");for(const r of [8,8,7,6])await a.log(60,r);await a.page.click("#finish");await a.page.waitForTimeout(300);await a.page.locator("#report button").last().click();
  if(await a.page.locator("#t-today").count())await a.page.click("#t-today");await a.start("Push");
  assert.equal(await a.val("#in-w"),"60");assert.equal(await a.val("#in-r"),"8","first set of last time, not the 6 left in the old draft")});

test("finishing with nothing logged removes the empty workout",async t=>{const a=await open(t);await a.tab("train");await a.start("Pull");
  await a.page.click("#finish");await a.page.waitForTimeout(200);assert.match(await a.toast(),/NOTHING LOGGED/);
  assert.deepEqual(Object.keys(await a.store()).filter(k=>k.includes("/workouts/")),[])});

test("the cancel question closes when you leave the tab",async t=>{const a=await open(t);await a.tab("train");await a.start("Push");
  await a.page.locator("[data-cancel]").first().click();await a.tab("hero");await a.tab("train");assert.equal(await a.page.locator("#cancel-yes").count(),0)});

test("food and weigh-in inputs: comma decimals, no negatives",async t=>{const a=await open(t);await a.tab("food");await a.page.locator("details:has(#add-food) > summary").click();
  await a.page.fill("#fd-name","Rice");await a.page.fill("#fd-kcal","-300");await a.page.click("#add-food");assert.match(await a.toast(),/NEGATIVE/);
  await a.page.fill("#fd-kcal","350,5");await a.page.fill("#fd-prot","7,5");await a.page.click("#add-food");await a.page.waitForTimeout(100);
  assert.match(await a.page.locator("#view").innerText(),/351 kcal · 7\.5 g protein/);
  await a.tab("hero");await a.page.fill("#b-w","500");await a.page.click("#add-body");assert.match(await a.toast(),/25–350/)});

test("opening the app does not show a fake LEVEL UP while the save file loads",async t=>{const a=await open(t);
  await a.seed(()=>{const st=window.__store();for(let i=1;i<=20;i++){const d=`2026-11-${String(i).padStart(2,"0")}`;st[`data/users/u1/log/workouts/${d}-push`]={date:d,day:"Push",finished:true,exercises:[{key:"Barbell bench press",sets:Array(8).fill({w:60,r:8})}]}}localStorage.setItem("__mockdb",JSON.stringify(st))});
  const shown=[];for(let i=0;i<10;i++){const tt=await a.page.locator("#toast").isVisible()?await a.toast():"";if(tt)shown.push(tt);await a.page.waitForTimeout(100)}
  assert.ok(!shown.some(x=>/LEVEL UP/.test(x)),shown.join(","))});

test("the app left open past midnight moves food and training to the new day",async t=>{const a=await open(t,{clock:"2026-12-10T23:58:00"});
  await a.tab("food");assert.equal(await a.val("#f-date"),"2026-12-10");await a.page.clock.runFor(4*60*1000);await a.page.waitForTimeout(200);
  assert.equal(await a.val("#f-date"),"2026-12-11")});

test("Block 2: targets on the cards, per-gym machine weights and auto-progression",async t=>{const a=await open(t);
  await a.page.evaluate(p=>{const st=window.__store();st["data/users/u1/plan"]=p;st["data/users/u1/log/workouts/2026-12-03-legs-a"]={date:"2026-12-03",day:"Legs A",gym:"Lemon Skanstes",finished:true,exercises:[{key:"Back squat",sets:Array(4).fill({w:100,r:5})}]};localStorage.setItem("__mockdb",JSON.stringify(st))},PLAN);
  await a.page.reload();await a.page.waitForTimeout(2600);await a.tab("train");
  await a.start("Push B","KGR gym");
  const act=async k=>{if(!(await a.page.locator(`.card.active [data-act="${k}"]`).count()))await a.page.click(`[data-act="${k}"]`)};
  await act("Barbell bench press (volume)");assert.equal(await a.val("#in-w"),"75");assert.equal(await a.val("#in-r"),"8","'75 kg × 3 sets' is 3 sets of 8, not 3 reps");
  await act("Overhead cable triceps extension");assert.equal(await a.val("#in-w"),"41","KGR weight, not the main gym's 15 kg");
  await a.page.locator("[data-cancel]").first().click();await a.page.click("#cancel-yes");
  await a.start("Pull A","KGR gym");await act("Pull-ups (bodyweight)");assert.equal(await a.val("#in-r"),"12");
  await a.page.locator("[data-cancel]").first().click();await a.page.click("#cancel-yes");
  await a.start("Legs A","Lemon Skanstes");await act("Back squat");
  assert.equal(await a.val("#in-w"),"102.5");for(let i=0;i<4;i++)await a.log(102.5,5);
  await a.page.click("#finish");await a.page.waitForTimeout(400);
  const plan=(await a.store())["data/users/u1/plan"];assert.match(plan.days["Legs A"].find(x=>x.key==="Back squat").target,/^105 kg/,"'At 4×5, +2.5 kg' moves the squat up")});
