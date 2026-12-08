"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadApp } = require("./load-app");
const { plain, reset, workout, byId } = require("./helpers");

let app, q;
test.before(async () => { app = await loadApp(); q = app.iq; });
test.after(() => app.close());
test.beforeEach(() => reset(q.S));

test("suggestSplit picks full body, upper/lower or PPL by days per week", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(q.suggestSplit), ["fb", "fb", "fb", "ul", "ppl", "ppl"]);
});

test("templatePlan builds the split that matches days per week", () => {
  assert.deepEqual(plain(q.templatePlan({ weight: 80, daysPerWeek: 3 }).dayOrder), ["Full A", "Full B"]);
  assert.deepEqual(plain(q.templatePlan({ weight: 80, daysPerWeek: 4 }).dayOrder), ["Upper A", "Lower A", "Upper B", "Lower B"]);
  assert.deepEqual(plain(q.templatePlan({ weight: 80, daysPerWeek: 5 }).dayOrder), ["Push", "Pull", "Legs"]);
});

test("templatePlan honours an explicit split over days per week", () => {
  assert.deepEqual(plain(q.templatePlan({ weight: 80, daysPerWeek: 3, split: "ppl" }).dayOrder), ["Push", "Pull", "Legs"]);
});

test("templatePlan fills each day with exercise entries", () => {
  const p = q.templatePlan({ weight: 80, daysPerWeek: 4 });
  assert.deepEqual(plain(p.days["Upper A"][0]), { key: "Barbell bench press", sets: 4, target: "6–10 reps, 2 in reserve", muscle: "chest" });
  for (const d of p.dayOrder) for (const e of p.days[d]) {
    assert.ok(e.key && e.target && e.muscle, `${d}: ${JSON.stringify(e)}`);
    assert.ok(e.sets >= 3 && e.sets <= 4);
  }
});

test("beginners get lat pulldowns instead of pull-ups, without duplicates", () => {
  const pro = q.templatePlan({ weight: 80, daysPerWeek: 5 }).days.Pull.map((e) => e.key);
  const beg = q.templatePlan({ weight: 80, daysPerWeek: 5, experience: "beginner" }).days.Pull.map((e) => e.key);
  assert.ok(pro.includes("Pull-ups (bodyweight)"));
  assert.ok(!beg.includes("Pull-ups (bodyweight)"));
  assert.equal(beg.filter((k) => k === "Lat pulldown").length, 1);
  assert.equal(beg.length, pro.length - 1);
});

test("calcTargets uses Mifflin-St Jeor, activity by training days and the goal", () => {
  // 10*80 + 6.25*180 - 5*30 + 5 = 1780; 4 days -> x1.5 = 2670
  const base = { weight: 80, height: 180, age: 30, daysPerWeek: 4 };
  assert.deepEqual(plain(q.calcTargets(base)), { kcal: 2550, proteinMin: 144, proteinMax: 176 }); // x0.95
  assert.equal(q.calcTargets({ ...base, goal: "cut" }).kcal, 2150); // x0.8
  assert.equal(q.calcTargets({ ...base, goal: "bulk" }).kcal, 2950); // x1.1
  // women: -161 instead of +5 -> 1614 * 1.5 * 0.95 = 2299.95
  assert.equal(q.calcTargets({ ...base, sex: "f" }).kcal, 2300);
});

test("calcTargets falls back to 75 kg / 175 cm / 30 y / 3 days", () => {
  assert.deepEqual(plain(q.calcTargets({})), { kcal: 2350, proteinMin: 135, proteinMax: 165 });
});

test("templatePlan sets the squat boss goal from bodyweight and experience", () => {
  assert.equal(q.templatePlan({ weight: 80, daysPerWeek: 3 }).bossGoal, 140); // 1.75x
  assert.equal(q.templatePlan({ weight: 80, daysPerWeek: 3, experience: "beginner" }).bossGoal, 100); // 1.25x
  assert.equal(q.templatePlan({ weight: 40, daysPerWeek: 3, experience: "beginner" }).bossGoal, 60); // floor
});

test("templatePlan carries start and goal weight and a coach note per goal", () => {
  const p = q.templatePlan({ weight: 90, goalWeight: 82, daysPerWeek: 3, goal: "cut" });
  assert.equal(p.startWeight, 90);
  assert.equal(p.goalWeight, 82);
  assert.match(p.coachNote, /^Cut phase/);
  assert.match(q.templatePlan({ weight: 70, goal: "bulk" }).coachNote, /^Build phase/);
  assert.equal(q.templatePlan({ weight: 70 }).goalWeight, 70);
});

test("sanitizePlan returns the fallback for junk", () => {
  const fb = q.templatePlan({ weight: 80, daysPerWeek: 3 });
  for (const junk of [null, "plan", {}, { days: {} }, { days: { Mon: [] } }, { days: { Mon: "x" } }]) {
    assert.equal(q.sanitizePlan(junk, fb), fb, JSON.stringify(junk));
  }
});

test("sanitizePlan clamps and trims an AI plan", () => {
  const fb = q.templatePlan({ weight: 80, daysPerWeek: 3 });
  const ten = Array.from({ length: 10 }, (_, i) => ({ key: "Ex " + i, sets: 3, target: "8 reps" }));
  const p = q.sanitizePlan({
    days: {
      Heavy: [{ key: "Squat", sets: 12, target: "5x5" }, { key: "Bench", sets: -2 }, { key: "Row", sets: "abc" }, { key: "Dip", sets: 0 }, { sets: 3 }, null],
      Volume: ten,
      Empty: [],
    },
    dayOrder: ["Volume", "Ghost", "Heavy"],
    kcal: 9000,
    proteinMin: 160,
    proteinMax: 10,
    coachNote: "x".repeat(500),
  }, fb);
  assert.deepEqual(plain(p.days.Heavy.map((e) => [e.key, e.sets, e.muscle])), [["Squat", 6, "other"], ["Bench", 1, "other"], ["Row", 3, "other"], ["Dip", 3, "other"]]); // 0 or junk -> 3
  assert.equal(p.days.Volume.length, 8);
  assert.ok(!("Empty" in p.days));
  assert.deepEqual(plain(p.dayOrder), ["Volume", "Heavy"]);
  assert.equal(p.kcal, fb.kcal); // out of range
  assert.equal(p.proteinMin, 160);
  assert.equal(p.proteinMax, fb.proteinMax); // too low
  assert.equal(p.coachNote.length, 300);
  assert.equal(p.bossKey, fb.bossKey); // untouched fallback fields survive
});

test("nextDay rotates through the plan after the last trained day", () => {
  q.S.plan = q.templatePlan({ weight: 80, daysPerWeek: 4 });
  assert.equal(q.nextDay(), "Upper A");
  q.S.workouts = byId([workout("2026-01-05", "Upper A", { "Barbell bench press": [[60, 8]] })]);
  assert.equal(q.nextDay(), "Lower A");
  q.S.workouts = byId([...Object.values(q.S.workouts), workout("2026-01-07", "Lower B", { "Leg press": [[100, 10]] })]);
  assert.equal(q.nextDay(), "Upper A"); // wraps around
});

test("nextDay ignores sessions with no sets logged", () => {
  q.S.plan = q.templatePlan({ weight: 80, daysPerWeek: 4 });
  q.S.workouts = byId([workout("2026-01-05", "Upper A", { "Barbell bench press": [[60, 8]] }), { date: "2026-01-06", day: "Lower A", exercises: [] }]);
  assert.equal(q.nextDay(), "Lower A");
});

test("a manual next day holds until a later workout is logged", () => {
  q.S.plan = { ...q.templatePlan({ weight: 80, daysPerWeek: 4 }), nextDay: "Upper B", nextDayAt: "2026-01-05" };
  q.S.workouts = byId([workout("2026-01-05", "Upper A", { "Barbell bench press": [[60, 8]] })]);
  assert.equal(q.nextDay(), "Upper B");
  q.S.workouts = byId([...Object.values(q.S.workouts), workout("2026-01-06", "Upper B", { "Lat pulldown": [[50, 10]] })]);
  assert.equal(q.nextDay(), "Lower B");
});

test("normDay matches loose day names", () => {
  q.S.plan = q.templatePlan({ weight: 80, daysPerWeek: 5 });
  assert.equal(q.normDay("legs day"), "Legs");
  assert.equal(q.normDay("PUSH"), "Push");
  assert.equal(q.normDay("leg"), "Legs");
  assert.equal(q.normDay("arms"), null);
});
