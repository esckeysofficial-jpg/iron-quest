// Several players in one browser, each in their own tab, sharing one in-memory db (mock.js).
// Run: node --test tests/e2e/crew.e2e.cjs     Set SHOTS=<folder> to save screenshots.
const test=require("node:test");const assert=require("node:assert/strict");
const {chromium}=require("playwright");const fs=require("fs");const path=require("path");
const ROOT=path.join(__dirname,"..","..");const TYPES={".html":"text/html",".js":"text/javascript",".css":"text/css"};
async function world(t,{test:isTest=false}={}){const browser=await chromium.launch();t.after(()=>browser.close());const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:process.env.SHOTS?2:1,reducedMotion:"reduce"});const errs=[];t.after(()=>assert.deepEqual(errs,[],"no page errors"));
  await ctx.route("**/*",r=>{const u=new URL(r.request().url());if(u.host!=="app.test")return r.fulfill({status:200,body:""});let p=path.join(ROOT,decodeURIComponent(u.pathname));if(p.endsWith("/"))p+="index.html";if(!fs.existsSync(p))return r.fulfill({status:404,body:""});
    let body=fs.readFileSync(p);if(!isTest&&p.endsWith("index.html"))body=String(body).replace('<meta name="iq:test" content="1">',"");return r.fulfill({status:200,body,contentType:TYPES[path.extname(p)]||"text/plain"})});
  const player=async(id,name)=>{const page=await ctx.newPage();page.on("pageerror",e=>errs.push(name+": "+e.message));await page.addInitScript(`window.__uid=${JSON.stringify(id)}`);await page.addInitScript({path:path.join(__dirname,"mock.js")});
    await page.goto("http://app.test/");await page.fill("#r-name",name);await page.fill("#r-weight","85");await page.click("#r-tpl");await page.waitForTimeout(300);
    const P={page,id,tab:async n=>{await page.click(`nav button[data-tab=${n}]`);await page.waitForTimeout(150)},view:()=>page.locator("#view").innerText(),store:()=>page.evaluate(()=>JSON.parse(localStorage.getItem("__mockdb"))),
      crew:async v=>{await P.tab("crew");await page.click(`.tabs [data-v=${v}]`);await page.waitForTimeout(80)},wait:ms=>page.waitForTimeout(ms),shot:async n=>{if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,n+".png")})},
      join:async()=>{await P.tab("crew");if(await page.locator('[data-crew=mygym][aria-pressed=true]').count()===0)await page.locator("[data-crew=mygym]").first().click();await page.click("[data-crew=join]");await page.waitForTimeout(700)},
      start:async(d,g)=>{await P.tab("train");await page.click(`[data-start='${d}']`);await page.locator("#gym-ask [data-gym-pick]").filter({hasText:g}).click();await page.waitForTimeout(150)},closeSheet:async()=>{if(await page.locator("#sheet").count())await page.locator("#sheet [data-crew=close]").click()},
      log:async(w,r)=>{await page.fill("#in-w",String(w));await page.fill("#in-r",String(r));await page.click("#log-set");await page.waitForTimeout(60);if(await page.locator("#c-ok").isVisible())await page.click("#c-ok")}};return P};
  return {player}}

test("nothing is shared before joining; leaving deletes it",async t=>{const w=await world(t),a=await w.player("u1","Andy");
  await a.start("Push","Lemon Skanstes");await a.log(60,8);await a.wait(1500);let st=await a.store();assert.equal(st["crew/u1"],undefined);
  await a.join();await a.wait(900);st=await a.store();assert.equal(st["crew/u1"].name,"Andy");assert.equal(st["crew/u1"].live.gym,"Lemon Skanstes");
  assert.doesNotMatch(JSON.stringify(st["crew/u1"]),/85|weight|kcal|protein|notes|age|height/i);
  await a.page.click("[data-v=settings]");await a.page.uncheck("#cs-live");await a.wait(500);assert.equal((await a.store())["crew/u1"].live,null);await a.page.uncheck("#cs-lifts");await a.wait(500);assert.equal((await a.store())["crew/u1"].lifts,null);
  await a.page.click("[data-crew=leave]");await a.page.click("[data-crew=leave][data-v=yes]");await a.wait(1800);st=await a.store();assert.equal(st["crew/u1"],undefined);assert.equal(st["crewacts/u1"],undefined);assert.ok(Object.keys(st).some(k=>k.includes("/workouts/")),"own log stays")});

test("three players meet, react, plan and duel",async t=>{const w=await world(t),a=await w.player("u1","Andy"),b=await w.player("u2","Berta"),c=await w.player("u3","<img src=x>");
  for(const p of [a,b,c])await p.join();
  await b.start("Push","Lemon Skanstes");await b.closeSheet();await b.log(60,8);await c.start("Pull","KGR gym");await c.closeSheet();await b.wait(1600);
  // starting a session shows who is there, with their level
  await a.tab("train");assert.match(await a.view(),/TRAINING NOW[\s\S]*Berta[\s\S]*LV \d/);await a.page.click("[data-start='Push']");
  assert.match(await a.page.locator("#gym-ask").innerText(),/Lemon Skanstes[\s\S]*1 training now: Berta LV \d/i);await a.shot("1-gym-question");
  await a.page.locator("#gym-ask [data-gym-pick]").filter({hasText:"Lemon Skanstes"}).click();await a.wait(200);assert.match(await a.page.locator("#sheet").innerText(),/1 person is training here now[\s\S]*Berta/i);await a.shot("2-lobby");
  await a.page.click("#sheet [data-crew=fiveall]");await a.closeSheet();await b.wait(200);assert.match(await b.page.locator("#toast").innerText(),/ANDY HIGH-FIVED YOU|ANDY .*TRAINING HERE/);
  assert.match(await a.page.locator("#crew-strip").innerText(),/1 elsewhere[\s\S]*at KGR gym/,"people at other gyms are visible too");
  // a weight being typed survives other people's updates
  await a.page.fill("#in-w","77.5");await b.log(60,8);await b.wait(1500);assert.equal(await a.page.inputValue("#in-w"),"77.5");
  await a.log(60,8);await a.page.waitForFunction(()=>(JSON.parse(localStorage.getItem("__mockdb"))["data/users/u1/social"]||{}).buddy,null,{timeout:20000});assert.ok(Object.values((await a.store())["data/users/u1/social"].buddy||{}).length,"training together is rewarded");
  await b.page.click("[data-crew=spot]");await a.wait(200);assert.match(await a.page.locator("#crew-strip").innerText(),/needs a spot/i);
  // feed, reactions, comments
  await b.page.click("#finish");await b.wait(1700);await b.page.click("#report-close");await a.crew("feed");assert.match(await a.view(),/Berta finished Push/);
  await a.page.locator("[data-crew=react][data-v=fire]").first().click();await a.page.locator("[data-crew=talk]").first().click();await a.page.fill("#talk-in","Strong <b>day</b>");await a.page.keyboard.press("Enter");await a.wait(200);assert.match(await a.view(),/Strong <b>day<\/b>/);await a.shot("feed");
  await b.wait(200);assert.equal(await b.page.locator("#crew-badge").isVisible(),true);await b.crew("inbox");assert.match(await b.view(),/Andy high-fived you/);assert.match(await b.view(),/Strong <b>day/);await b.wait(300);await b.tab("train");assert.equal(await b.page.locator("#crew-badge").isVisible(),false);
  // plan
  await b.crew("gym");await b.page.click("[data-crew=planform]");await b.page.fill("#pl-n","Bench partner?");await b.page.locator("[data-crewform=plan] [type=submit]").click();await a.crew("gym");assert.match(await a.view(),/Bench partner/);await a.page.click("[data-crew=joinplan]");await b.wait(200);assert.match(await b.view(),/in: Andy/);
  // duel
  await a.crew("duels");await a.page.locator(".p-row",{hasText:"Berta"}).locator("[data-crew=duel]").click();await b.crew("duels");await b.page.click("[data-crew=answer][data-v=yes]");await a.wait(200);assert.match(await a.view(),/7 DAYS LEFT/);
  // a name with markup stays text
  await a.crew("gym");assert.equal(await a.page.locator("#view img").count(),0);assert.match(await a.view(),/<img src=x>/);
  await a.page.locator(".place",{hasText:"KGR gym"}).click();assert.equal(await a.page.inputValue("#crew-gym"),"kgr");await a.page.locator("[data-crew=place]",{hasText:"WORLD"}).click();assert.equal(await a.page.locator("#world-cv").count(),1);
  // invite: the owner sees the Share step and a ready message
  await a.page.locator("[data-crew=invite]").first().click();assert.match(await a.page.locator("#sheet").innerText(),/Share[\s\S]*Editor/);assert.match(await a.page.inputValue("#inv-txt"),/https:\/\/claude\.ai\/artifact\//);await a.closeSheet();
  // hide someone
  await a.page.locator(".who",{hasText:"<img"}).first().click();await a.page.click("[data-crew=mute]");await a.page.click("[data-crew=mute]");assert.doesNotMatch(await a.view(),/<img/);
  // nobody wrote into someone else's document
  for(const p of [a,b,c])assert.deepEqual(await p.page.evaluate(()=>window.__denied),[]);
  await a.crew("ranks");assert.match(await a.view(),/Berta/)});

test("the world: everyone is always there, moves and chat arrive live, a closed app leaves the hero on the map",async t=>{const w=await world(t),a=await w.player("u1","Andy"),b=await w.player("u2","Berta");
  await a.join();await b.join();await a.wait(300);await a.crew("gym");await b.crew("gym");assert.match(await a.view(),/2 HERE NOW[\s\S]*2 heroes/);
  await b.page.click("#world-cv",{position:{x:20,y:Math.round(await b.page.evaluate(()=>document.getElementById("world-cv").clientHeight))-20}});await a.wait(200);const p=await b.page.evaluate(()=>window.__roomMe());assert.ok(p.p.every(Number.isFinite));
  await b.page.fill("#say-in","Hello <i>world</i>");await b.page.keyboard.press("Enter");await a.wait(200);assert.match(await a.page.locator("#world-log").innerText(),/Berta Hello <i>world<\/i>/);await a.shot("world-chat");
  await a.page.fill("#say-in","half typed");await b.page.click("[data-crew=emote]");await b.page.fill("#say-in","more");await b.page.keyboard.press("Enter");await a.wait(200);assert.equal(await a.page.inputValue("#say-in"),"half typed");
  await b.wait(4200);assert.deepEqual((await b.store())["crewacts/u2"].pos,p.p);
  await a.tab("hero");assert.match(await a.page.locator("#crowd").innerText(),/1 here now/);await b.page.close();await a.wait(300);assert.match(await a.page.locator("#crowd").innerText(),/Open the world/);await a.crew("gym");assert.match(await a.view(),/1 HERE NOW[\s\S]*2 heroes/)});

test("a raid group forms, beats a boss together and everyone claims once",async t=>{const w=await world(t),a=await w.player("u1","Andy"),b=await w.player("u2","Berta"),c=await w.player("u3","Cid");for(const p of [a,b,c])await p.join();
  await a.crew("raid");await a.page.fill("#grp-name","Iron Pack");await a.page.keyboard.press("Enter");await a.wait(100);assert.equal(await a.page.locator("[data-crew=fight]").count(),0,"no raid alone");
  await a.page.locator(".p-row",{hasText:"Berta"}).locator("[data-crew=ginvite]").click();await b.wait(150);assert.match(await b.page.locator("#toast").innerText(),/INVITED YOU TO A RAID GROUP/);
  await c.crew("raid");assert.doesNotMatch(await c.view(),/Iron Pack/,"not invited, not shown");await b.crew("raid");await b.page.click("[data-crew=gjoin]");await a.wait(150);
  await a.page.locator("[data-crew=fight]").first().click();await b.wait(150);assert.match(await b.view(),/RUST RAT[\s\S]*600 \/ 600 HP/i);
  // both train today: 25 + 20 sets x 10 x 1.5 = 675 damage
  const seed=(p,id,k)=>p.page.evaluate(([id,k])=>{const st=JSON.parse(localStorage.getItem("__mockdb"));const d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());const t=d.toISOString().slice(0,10);st[`data/users/${id}/log/workouts/${t}-push`]={date:t,day:"Push",gym:"KGR gym",finished:true,exercises:[{key:"Barbell bench press",sets:Array(k).fill({w:60,r:8})}]};localStorage.setItem("__mockdb",JSON.stringify(st))},[id,k]);
  for(const [p,id,k] of [[a,"u1",25],[b,"u2",20]]){await seed(p,id,k);await p.page.reload();await p.wait(1600)}
  for(const p of [a,b]){const xp=async()=>{await p.tab("hero");return +/· (\d+) total/.exec(await p.view())[1]};const x0=await xp();await p.crew("raid");assert.match(await p.view(),/DEFEATED/);assert.match(await p.view(),/375[\s\S]*300/);await p.page.click("[data-crew=claim]");assert.match(await p.page.locator("#celebrate").innerText(),/BOSS DEFEATED[\s\S]*Rust Rat/i);await p.page.click("#c-ok");await p.wait(100);assert.equal(await p.page.locator("[data-crew=claim]").count(),0);assert.equal(await xp(),x0+100)}
  await a.crew("raid");await a.shot("9-raid-won");assert.equal(await a.page.locator("[data-crew=fight]").count(),2,"the next boss is unlocked");await a.page.click("[data-crew=leavegroup]");await a.page.click("[data-crew=leavegroup]");await b.wait(200);await b.crew("raid");assert.match(await b.view(),/START A RAID GROUP/);
  for(const p of [a,b,c])assert.deepEqual(await p.page.evaluate(()=>window.__denied),[])});

test("demo players: visible in the test app, never saved",async t=>{const w=await world(t,{test:true}),a=await w.player("u1","Andy");await a.tab("crew");await a.shot("0-join");await a.join();await a.wait(400);await a.shot("3-gym");
  assert.match(await a.view(),/DEMO/);await a.page.locator(".five").first().click();await a.wait(200);
  await a.start("Push","Lemon Skanstes");await a.shot("4-lobby");await a.closeSheet();await a.log(60,8);await a.wait(1600);await a.page.evaluate(()=>window.scrollTo(0,430));await a.shot("5-workout");
  await a.tab("hero");await a.wait(200);await a.shot("hero");await a.tab("train");await a.page.locator(".person",{hasText:"Rihards"}).click();await a.wait(150);await a.shot("6-player");await a.page.click("[data-crew=duel]");await a.wait(150);await a.shot("7-duels");
  await a.crew("raid");await a.shot("9-raid-start");await a.page.fill("#grp-name","Iron Pack");await a.page.keyboard.press("Enter");for(const x of ["Marta","Rihards","Toms"])await a.page.locator(".p-row",{hasText:x}).locator("[data-crew=ginvite]").click();await a.page.evaluate(()=>window.scrollTo(0,0));await a.shot("9-raid-pick");await a.page.locator("[data-crew=invite]").click();await a.shot("9-invite");assert.match(await a.page.inputValue("#inv-txt"),/Iron Pack/);await a.closeSheet();await a.page.locator("[data-crew=fight]").first().click();await a.wait(2800);await a.shot("9-raid-fight");assert.match(await a.view(),/practice/i);await a.tab("train");await a.page.evaluate(()=>window.scrollTo(0,430));await a.shot("9-raid-strip");
  for(const v of ["feed","ranks","inbox"]){await a.crew(v);await a.shot("8-"+v)}
  const st=await a.store();assert.doesNotMatch(JSON.stringify(st),/demo-/);assert.equal(st["data/users/u1/social"].buddy,undefined);
  const wide=await a.page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);assert.equal(wide,false);await a.page.setViewportSize({width:340,height:700});for(const v of ["gym","raid","feed","ranks","duels","inbox"]){await a.crew(v);assert.equal(await a.page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,v+" fits 340 px")}
  await a.page.click("[data-v=settings]");await a.page.click("[data-crew=demo]");await a.crew("gym");assert.doesNotMatch(await a.view(),/DEMO/)});
