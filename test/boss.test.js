"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadApp } = require("./load-app");
const { plain, reset, workout, byId } = require("./helpers");

let app, q;
test.before(async () => { app = await loadApp(); q = app.iq; });
test.after(() => app.close());
test.beforeEach(() => reset(q.S));

const log = (...ws) => { q.S.workouts = byId(ws); };

test("a lift boss asks for 2 more reps below 10 reps", () => {
  log(workout("2026-01-05", "Legs", { "Back squat": [[100, 5]] }));
  const b = q.makeBoss({ kind: "lift", key: "Back squat" }, 0);
  assert.deepEqual(plain([b.kind, b.name, b.start, b.goal]), ["lift", "Iron Golem", { w: 100, r: 5 }, { w: 100, r: 7 }]);
});

test("a lift boss at 10+ reps adds weight (2.5 kg barbell, 2 kg otherwise) and drops 2 reps", () => {
  log(workout("2026-01-05", "Push", { "Barbell bench press": [[80, 10]], "Incline DB press (kg each)": [[30, 12]] }));
  assert.deepEqual(plain(q.makeBoss({ kind: "lift", key: "Barbell bench press" }).goal), { w: 82.5, r: 8 });
  assert.deepEqual(plain(q.makeBoss({ kind: "lift", key: "Incline DB press (kg each)" }).goal), { w: 32, r: 10 });
});

test("a bodyweight lift boss asks for 2 more reps", () => {
  log(workout("2026-01-05", "Pull", { "Pull-ups (bodyweight)": [[0, 8], [0, 6]] }));
  const b = q.makeBoss({ kind: "lift", key: "Pull-ups (bodyweight)" });
  assert.deepEqual(plain([b.name, b.goal]), ["Row Reaper", { w: 0, r: 10 }]);
  assert.equal(q.bossGoalText(b), "Pull-ups (bodyweight): BW × 10");
});

test("no boss for a lift with no history", () => {
  assert.equal(q.makeBoss({ kind: "lift", key: "Back squat" }), null);
});

test("lift boss progress: none, partial, then defeated on the day the goal set is hit", () => {
  const boss = { kind: "lift", key: "Back squat", start: { w: 100, r: 5 }, goal: { w: 100, r: 7 }, created: "2026-01-06" };
  log(workout("2026-01-05", "Legs", { "Back squat": [[100, 9]] })); // before the boss existed
  assert.deepEqual(plain(q.bossState(boss)), { frac: 0, done: null, cur: "no attempt yet" });

  log(workout("2026-01-08", "Legs", { "Back squat": [[100, 6]] }));
  let st = q.bossState(boss);
  assert.equal(st.done, null);
  assert.ok(Math.abs(st.frac - 0.5) < 1e-9); // e1rm 120 of 116.67 -> 123.33
  assert.equal(st.cur, "120.0 kg e1RM");

  log(workout("2026-01-08", "Legs", { "Back squat": [[100, 6]] }), workout("2026-01-12", "Legs", { "Back squat": [[100, 7]] }));
  st = q.bossState(boss);
  assert.deepEqual([st.frac, st.done], [1, "2026-01-12"]);
});

test("lift boss progress stops at 99% until the goal set is actually done", () => {
  const boss = { kind: "lift", key: "Back squat", start: { w: 100, r: 5 }, goal: { w: 100, r: 7 }, created: "2026-01-06" };
  log(workout("2026-01-08", "Legs", { "Back squat": [[110, 5]] })); // higher e1rm, but not 100x7
  const st = q.bossState(boss);
  assert.deepEqual([st.frac, st.done], [0.99, null]);
});

test("count boss: sessions since it appeared", () => {
  const b = q.makeCount("sessions", 3, 0);
  assert.equal(q.countText(b), "Complete 3 workouts");
  b.created = "2026-01-06";
  log(
    workout("2026-01-05", "A", { "Back squat": [[100, 5]] }), // too early
    workout("2026-01-07", "B", { "Back squat": [[100, 5]] }),
    workout("2026-01-09", "C", { "Back squat": [[100, 5]] }),
  );
  assert.deepEqual(plain(q.bossState(b)), { frac: 2 / 3, done: null, cur: "2 / 3" });
  log(...Object.values(q.S.workouts), workout("2026-01-11", "D", { "Back squat": [[60, 5, "wu"]] })); // warm-ups only: no
  assert.equal(q.bossState(b).cur, "2 / 3");
  log(...Object.values(q.S.workouts), workout("2026-01-12", "E", { "Back squat": [[100, 5]] }));
  assert.deepEqual(plain(q.bossState(b)), { frac: 1, done: "2026-01-12", cur: "3 / 3" });
});

test("count boss: protein days use the plan's protein target", () => {
  q.S.plan = { proteinMin: 120 };
  const b = { ...q.makeCount("protein", 2, 0), created: "2026-01-01" };
  q.S.meals = {
    "2026-01-02": { date: "2026-01-02", items: [{ kcal: 900, protein: 130 }] },
    "2026-01-03": { date: "2026-01-03", items: [{ kcal: 900, protein: 100 }] },
  };
  assert.equal(q.bossState(b).cur, "1 / 2");
});

test("weight boss: progress from the trend, defeated on the first weigh-in at the goal", () => {
  const b = { kind: "weight", key: "Bodyweight", start: 85, goal: 83.5, created: "2026-01-01" };
  q.S.body = { "2026-01-02": { date: "2026-01-02", weight: 84.5 } };
  let st = q.bossState(b);
  assert.ok(Math.abs(st.frac - 1 / 3) < 1e-9);
  assert.deepEqual([st.done, st.cur], [null, "84.5 kg"]);
  q.S.body["2026-01-09"] = { date: "2026-01-09", weight: 83.4 };
  st = q.bossState(b);
  assert.deepEqual([st.frac, st.done], [1, "2026-01-09"]);
});

test("makeBoss weight: 1.5 kg down when cutting", () => {
  q.S.body = { "2026-01-02": { date: "2026-01-02", weight: 84.6 } };
  const b = q.makeBoss({ kind: "weight" });
  assert.deepEqual(plain([b.name, b.start, b.goal]), ["Scale Slime", 84.6, 83.1]);
});

test("final boss for a lift targets about +7.5% on estimated max, as a 1-rep goal", () => {
  log(workout("2026-01-05", "Legs", { "Back squat": [[100, 5]] }));
  const f = q.makeFinal({ kind: "lift", key: "Back squat" }, 0);
  assert.deepEqual(plain([f.e1, f.long, f.goal]), [true, true, { w: 127.5, r: 1 }]); // 116.67 * 1.075 = 125.4 -> 127.5
  assert.equal(q.finalGoalText(f), "Back squat: 127.5 kg for 1 rep (or the same estimated max)");
});

test("final boss counts an equal estimated max as a win", () => {
  log(workout("2026-01-05", "Legs", { "Back squat": [[100, 5]] }));
  const f = { ...q.makeFinal({ kind: "lift", key: "Back squat" }, 0), created: "2026-01-06" };
  // 127.5 x 1 has an estimated max of 131.75
  log(workout("2026-01-05", "Legs", { "Back squat": [[100, 5]] }), workout("2026-02-01", "Legs", { "Back squat": [[112.5, 5]] })); // 131.25
  assert.equal(q.bossState(f).done, null);
  log(...Object.values(q.S.workouts), workout("2026-02-05", "Legs", { "Back squat": [[115, 5]] })); // 134.17
  assert.equal(q.bossState(f).done, "2026-02-05");
});

test("defeated bosses add XP: 100 each, 500 for long-term ones", () => {
  q.S.plan = { bossesBeaten: [{ name: "a", date: "2026-01-01" }, { name: "b", date: "2026-01-02" }], finalBeaten: [{ name: "c", date: "2026-01-03" }] };
  assert.equal(q.computeGame().xp, 700);
});

test("the active boss pays out once it is done", () => {
  log(workout("2026-01-12", "Legs", { "Back squat": [[100, 7]] }));
  q.S.plan = { boss: { kind: "lift", name: "Iron Golem", key: "Back squat", start: { w: 100, r: 5 }, goal: { w: 100, r: 7 }, created: "2026-01-06" } };
  const g = q.computeGame();
  assert.equal(g.xp, 10 + 100);
  assert.ok(g.feed.some((f) => f.t === "Boss defeated: Iron Golem" && f.d === "2026-01-12"));
});
