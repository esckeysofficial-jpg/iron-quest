// Hero build tiers from squat + bench + deadlift. Run: node --test test/
const test=require("node:test");const assert=require("node:assert/strict");
const load=()=>import("../js/game/build.js");
const wk=(date,ex)=>({date,day:"A",exercises:ex});
const sets=(w,r,n=3,wu)=>Array.from({length:n},()=>({w,r,...(wu?{wu:true}:{})}));

test("no lifts logged is the smallest body",async()=>{const {buildScore}=await load();const b=buildScore({});
  assert.equal(b.total,0);assert.equal(b.tier,0);assert.equal(b.name,"STICK")});

test("score is best e1RM of squat, bench and deadlift added",async()=>{const {buildScore}=await load();
  const b=buildScore({a:wk("2026-01-01",[{key:"Back squat",sets:sets(100,5)},{key:"Barbell bench press",sets:sets(80,5)},{key:"Deadlift",sets:sets(140,3)}])});
  assert.deepEqual(b.lifts,{squat:117,bench:93,deadlift:154});assert.equal(b.total,364);assert.equal(b.name,"STRONG");assert.equal(b.deadliftEstimate,null)});

test("warm-ups, variations and other exercises don't count",async()=>{const {buildScore}=await load();
  const b=buildScore({a:wk("2026-01-01",[{key:"Back squat",sets:sets(200,5,1,true)},{key:"Bulgarian split squat (kg each)",sets:sets(60,8)},
    {key:"Incline bench press",sets:sets(120,5)},{key:"Leg press",sets:sets(300,10)}])});
  assert.equal(b.total,0)});

test("reps above 10 are capped so light high-rep sets can't fake size",async()=>{const {buildScore}=await load();
  const b=buildScore({a:wk("2026-01-01",[{key:"Barbell bench press",sets:sets(60,30)}])});assert.equal(b.lifts.bench,80)});

test("missing deadlift is estimated from Romanian deadlift, else squat, and says so",async()=>{const {buildScore}=await load();
  const r=buildScore({a:wk("2026-01-01",[{key:"Romanian deadlift",sets:sets(100,10)}])});assert.equal(r.lifts.deadlift,167);assert.match(r.deadliftEstimate,/Romanian/);
  const s=buildScore({a:wk("2026-01-01",[{key:"Back squat",sets:sets(100,1)}])});assert.equal(s.lifts.deadlift,124);assert.match(s.deadliftEstimate,/squat/);
  const d=buildScore({a:wk("2026-01-01",[{key:"Back squat",sets:sets(100,1)},{key:"Deadlift",sets:sets(200,1)}])});assert.equal(d.lifts.deadlift,207);assert.equal(d.deadliftEstimate,null)});

test("a typical gym regular is mid-range; the biggest look needs Ronnie-level lifts",async()=>{const {buildScore,BUILD_TIERS}=await load();
  const at=(sq,be,dl)=>buildScore({a:wk("2026-01-01",[{key:"Back squat",sets:sets(sq,1,1)},{key:"Barbell bench press",sets:sets(be,1,1)},{key:"Deadlift",sets:sets(dl,1,1)}])});
  const regular=at(120,90,150);assert.ok(regular.tier>=3&&regular.tier<=5,regular.name);
  const elite=at(300,200,330);assert.ok(elite.tier<BUILD_TIERS.length-1,"an 830 kg-ish total is not yet max");
  const ronnie=at(375,235,375);assert.equal(ronnie.tier,BUILD_TIERS.length-1);assert.equal(ronnie.next,null);assert.equal(ronnie.frac,1);
  assert.equal(BUILD_TIERS[BUILD_TIERS.length-1].min,1000)});

test("progress fraction runs 0-1 inside a tier",async()=>{const {buildScore}=await load();
  const b=buildScore({a:wk("2026-01-01",[{key:"Back squat",sets:[{w:155,r:1}]}])});// 160 squat + 192 est deadlift = 352: ATHLETIC (280-360)
  assert.equal(b.name,"ATHLETIC");assert.ok(b.frac>0.85&&b.frac<1)});
