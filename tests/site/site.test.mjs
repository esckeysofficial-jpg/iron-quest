// The built website in real browsers: separate people, each with their own browser, meeting through the Firebase emulators.
// Run with: npm run test:site       Set SHOTS=<folder> to save screenshots.
import test from "node:test";import assert from "node:assert/strict";import {createRequire} from "node:module";import {join} from "node:path";
import {PROJECT,serve} from "./server.mjs";
const {chromium}=createRequire(import.meta.url)("playwright");
const PW="correct-horse-9";const stamp=Date.now().toString(36);
async function link(email,type){const L=(await (await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${PROJECT}/oobCodes`)).json()).oobCodes;return L.filter(c=>c.email===email&&c.requestType===type).pop().oobLink}
async function world(t){const site=await serve(),browser=await chromium.launch(),errs=[];t.after(async()=>{await browser.close();site.close();assert.deepEqual(errs,[],"no page errors")});
  return async(name,gym,{share="true"}={})=>{const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:process.env.SHOTS?2:1,reducedMotion:"reduce"}),page=await ctx.newPage(),email=`${name.replace(/\W/g,"").toLowerCase()}-${stamp}@example.com`;
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({status:200,contentType:"text/css",body:""}));
    page.setDefaultTimeout(15000);page.on("pageerror",e=>errs.push(name+": "+e.message));page.on("console",m=>{if(/Content Security Policy|permission/i.test(m.text()))errs.push(name+": "+m.text())});
    const shot=n=>process.env.SHOTS?page.screenshot({path:join(process.env.SHOTS,n+".png")}):null;
    await page.goto(site.url);await page.waitForSelector(".gate");await shot("1-sign-up");
    await page.fill("[name=email]",email);await page.fill("[name=pw]",PW);await page.click(".gate [type=submit]");
    await page.getByText("Check your email").waitFor();await page.click("[data-a=ok]");await page.getByText("Not confirmed yet").waitFor();
    await fetch(await link(email,"VERIFY_EMAIL"));await page.click("[data-a=ok]");
    await page.getByText("Before you play").waitFor();await page.click("[data-a=go]");await page.getByText("Tick both").waitFor();await page.check("#g-age");await page.check("#g-terms");await shot("2-age-and-privacy");await page.click("[data-a=go]");
    await page.fill("#r-name",name);await page.fill("#r-weight","83.7");await page.click("#r-tpl");await page.getByText("ENTER YOUR GYM").waitFor();await page.fill("#r-gym",gym);await page.click("#r-tpl");
    const P={page,ctx,email,name,shot,view:()=>page.locator("#view").innerText(),sees:async(re,ms=12000)=>{const end=Date.now()+ms;let v="";while(Date.now()<end){v=await P.view();if(re.test(v))return;await page.waitForTimeout(150)}assert.match(v,re)},
      crew:async v=>{await page.click("nav button[data-tab=crew]");await page.click(`.tabs [data-v=${v}]`)},
      start:async()=>{await page.click("nav button[data-tab=train]");await page.locator("[data-start]").first().click();await page.waitForTimeout(400);if(await page.locator("#gym-ask").count())await page.locator("[data-gym-pick]").first().click();await page.waitForTimeout(300);if(await page.locator("#sheet").count()){await shot("4-session-start");await page.locator("#sheet [data-crew=close]").click()}},
      log:async()=>{await page.fill("#in-w","60");await page.fill("#in-r","8");await page.click("#log-set");await page.waitForTimeout(80);if(await page.locator("#c-ok").isVisible())await page.click("#c-ok")}};
    await page.waitForSelector("[data-crew=join]");await page.click("[data-crew=join]");await page.getByText("CHOOSE IF OTHERS SEE YOUR GYM").waitFor();await page.check(`[data-crewgym=${share}]`);await shot("3-join");await page.click("[data-crew=join]");await page.waitForSelector(".tabs");return P}}

test("strangers sign up, see each other, and only what each one chose to show",{timeout:170000},async t=>{const join=await world(t);
  const [a,b,c]=await Promise.all([join("Andy","Lemon Skanstes"),join("Berta","lemon gym skanstes"),join("Hidden<img src=x>","Secret Barbell",{share:"false"})]);
  for(const [p,others] of [[a,["Berta","Hidden"]],[b,["Andy","Hidden"]],[c,["Andy","Berta"]]])for(const o of others)await p.sees(new RegExp(o));
  await a.sees(/2 online now/);assert.equal(await a.page.locator("#view img").count(),0,"a name with markup stays text");
  await b.start();await b.log();await c.start();await c.log();await c.page.waitForTimeout(1800);
  await a.crew("gym");await a.sees(/1 TRAINING NOW/);const v=await a.page.content();assert.doesNotMatch(v,/Secret Barbell/);
  const raw=await a.page.evaluate(async()=>{const db=await window.claude.use("db");return new Promise(ok=>db.collection("crew").onSnapshot(s=>{if(s.docs.length>=3)ok(JSON.stringify(s.docs.map(d=>d.data())))}))});
  assert.doesNotMatch(raw,/secret|83\.7|example\.com|kcal|protein/i,"nothing private reaches another player's browser");
  await a.shot("5-world");await a.start();await a.log();
  await a.crew("gym");await a.page.locator(".five").first().click();await a.page.locator(".who",{hasText:"Berta"}).first().click();await a.shot("6-player");await a.page.click("#sheet [data-crew=duel]");
  await b.crew("inbox");await b.sees(/Andy challenged you/);
  // closing the app switches the light off
  await b.ctx.close();await a.crew("gym");await a.sees(/1 online now/);
  // reporting also hides
  await a.page.locator(".who",{hasText:"Hidden"}).first().click();await a.page.click("[data-crew=report]");await a.page.click("[data-crew=report]");await a.page.getByText("REPORTED. THANK YOU").waitFor();await a.crew("gym");assert.doesNotMatch(await a.view(),/Hidden/)});

test("a new phone gets the same hero; offline sets are kept; deleting the account removes everything",{timeout:120000},async t=>{const join=await world(t);const hero="Dana "+stamp,a=await join(hero,"Iron Temple");
  const cards=async()=>((await (await fetch(`http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents/crew?pageSize=300`,{headers:{authorization:"Bearer owner"}})).json()).documents||[]),mine=async()=>(await cards()).find(d=>d.fields.j.stringValue.includes(hero));
  const browser=a.ctx.browser(),url=a.page.url();await a.start();await a.ctx.setOffline(true);await a.log();await a.page.waitForTimeout(700);await a.ctx.setOffline(false);await a.page.waitForTimeout(2500);const before=await mine();assert.ok(before);await a.ctx.close();
  const ctx=await browser.newContext({viewport:{width:390,height:844}}),p=await ctx.newPage();p.setDefaultTimeout(15000);await p.goto(url);await p.click("[data-a=swap]");await p.fill("[name=email]",a.email);await p.fill("[name=pw]","wrong");await p.click(".gate [type=submit]");await p.getByText("Wrong email or password").waitFor();
  await p.fill("[name=pw]",PW);await p.click(".gate [type=submit]");await p.waitForSelector("nav button[data-tab=hero]");await p.click("nav button[data-tab=hero]");await p.getByText("1 workouts").waitFor();assert.match(await p.locator("#view").innerText(),/Dana/i);await p.waitForTimeout(800);assert.ok((await mine()).fields.at.timestampValue>before.fields.at.timestampValue,"opening the app counts as active");
  await p.click("#del-acc");await p.fill("[name=pw]",PW);await p.click(".gate [type=submit]");await p.getByText("Create your hero").waitFor();
  assert.equal(await mine(),undefined);
  const users=await (await fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:query`,{method:"POST",headers:{authorization:"Bearer owner","content-type":"application/json"},body:"{}"})).text();assert.doesNotMatch(users,new RegExp(a.email))});
