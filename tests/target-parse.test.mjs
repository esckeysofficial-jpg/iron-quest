// Run: node --test tests/*.test.mjs
import test from "node:test";import assert from "node:assert/strict";
import {parseTarget,targetAt,workWeightMatch} from "../js/game/target-parse.js";
const at=(t,n=0)=>{const r=targetAt(parseTarget(t),n);return r&&{w:r.w,r:r.r,rTxt:r.rTxt}};

test("progression increment is not the working weight (screenshot bug)",()=>{
  assert.deepEqual(at("62.5 kg, build to 8/8/8/8, then +2.5 kg"),{w:62.5,r:8,rTxt:"8"});
  assert.deepEqual(at("62.5 kg, build to 8/8/8/8, then +2.5 kg (60 kg × 10/10/12 done 2 Dec)"),{w:62.5,r:8,rTxt:"8"});
  assert.deepEqual(at("65 kg, build to 8/8/8/8, then +2.5 kg (62.5 kg × 8/8/8/8 done 80 days ago)"),{w:65,r:8,rTxt:"8"});
});
test("rep schemes give per-set reps",()=>{
  assert.equal(at("75 kg × 6/6/6/6",2).r,6);
  assert.equal(at("60 kg × 10/10/12",2).r,12);
  assert.equal(at("60 kg × 10/10/12",5).r,12,"past the scheme keeps the last value");
  assert.equal(at("60 kg, build to 10/10/12, then 62.5 kg",0).r,10);
  assert.equal(at("60kg x 8 / 8 / 6",2).r,6);
});
test("sets × reps notation",()=>{
  assert.deepEqual(at("3×10 @ 40 kg"),{w:40,r:10,rTxt:"10"});
  assert.deepEqual(at("40 kg 3x10"),{w:40,r:10,rTxt:"10"});
  assert.deepEqual(at("40 kg, 4 x 6-8"),{w:40,r:6,rTxt:"6"});
  assert.deepEqual(at("40 kg, 3 sets of 12"),{w:40,r:12,rTxt:"12"});
});
test("weight × reps and ranges",()=>{
  assert.deepEqual(at("62.5 kg × 8"),{w:62.5,r:8,rTxt:"8"});
  assert.deepEqual(at("62,5 kg × 8"),{w:62.5,r:8,rTxt:"8"});
  assert.deepEqual(at("40 kg × 8–12"),{w:40,r:8,rTxt:"8–12"});
  assert.deepEqual(at("8–12 reps · 60 kg (last 10/10/12)"),{w:60,r:8,rTxt:"8–12"});
  assert.deepEqual(at("22 kg each, 10-12 reps, 2 in reserve"),{w:22,r:10,rTxt:"10–12"});
  assert.deepEqual(at("72.5×6"),{w:72.5,r:6,rTxt:"6"});
  assert.deepEqual(at("BW × 8/8/8"),{w:0,r:8,rTxt:"8"});
});
test("other progression wordings",()=>{
  assert.deepEqual(at("50 kg, add 2.5 kg once all 3 hit 12"),{w:50,r:12,rTxt:"12"});
  assert.deepEqual(at("+2.5 kg when you hit 8/8/8: 60 kg"),{w:60,r:8,rTxt:"8"});
  assert.deepEqual(at("40 kg to 12+ then increase by 2.5 kg"),{w:40,r:12,rTxt:"12"});
  assert.deepEqual(at("30 kg, 12 reps on all 3"),{w:30,r:12,rTxt:"12"});
  assert.equal(at("Bench 80 kg × 5/5/5 (adjusted from 77.5 kg: about 3% stronger)").w,80);
});
test("rep-only preset targets have no weight target",()=>{
  for(const t of["6–10 reps, 2 in reserve","8–12 reps","Max clean reps, 2 in reserve","8–12 per leg","12–16 reps, strict",
    "First time at Gym B: find your working weight on set 1 (about 2 reps in reserve), then do the planned sets. It is saved as this gym's weight."])
    assert.equal(parseTarget(t),null,t);
});
test("workWeightMatch skips increments and bracketed notes",()=>{
  assert.equal(workWeightMatch("then +2.5 kg; 60 kg × 8").w,60);
  assert.equal(workWeightMatch("(last 55 kg) 60 kg × 8").w,60);
  assert.equal(workWeightMatch("increase by 2.5 kg"),null);
});
test("Block 2 targets: '× 3 sets' is a set count, not reps",()=>{
  assert.deepEqual(at("75 kg × 3 sets, build to 8/8/8 (72.5 kg × 8/8/8 done 5 Dec). Rest 2.5 min, 2 light warm-up sets."),{w:75,r:8,rTxt:"8"});
});
test("Block 2 targets: 'build all 3 sets to 16' and 'every set toward 12'",()=>{
  assert.deepEqual(at("10 kg/side, build all 3 sets to 16, then test the next weight."),{w:10,r:16,rTxt:"16"});
  assert.equal(at("12.5 kg each, count STRICT reps only, build every set toward 12 clean (30 Nov: set 2 had 6 sloppy reps).").r,12);
  assert.equal(at("25 kg, build all sets to 12+ (25 kg × 12/12/12 done 21 Nov)").r,12);
});
test("bodyweight exercises: a target without a weight means bodyweight",()=>{
  const t="Beat 47 total: 12/12/12/12 is the goal. Rest 3 min (47 done 2 Dec: 12/12/12/11)";
  assert.equal(parseTarget(t),null,"unknown exercise: no guess");
  assert.deepEqual(targetAt(parseTarget(t,{bw:true}),3),{w:0,r:12,rTxt:"12"});
});
