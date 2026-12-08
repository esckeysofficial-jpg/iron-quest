"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadApp } = require("./load-app");
const { plain, reset, workout, byId } = require("./helpers");

let app, q;
test.before(async () => { app = await loadApp(); q = app.iq; });
test.after(() => app.close());
test.beforeEach(() => reset(q.S));

const weighIns = (n, from = "2025-01-01", kg = 80) => {
  const o = {};
  for (let i = 0; i < n; i++) { const d = q.isoShift(from, i); o[d] = { date: d, weight: kg }; }
  return o;
};

test("each level needs 50 XP more than the last", () => {
  assert.deepEqual([1, 2, 3, 10].map(q.need), [100, 150, 200, 550]);
});

test("a fresh hero is a level 1 rookie with no XP", () => {
  const g = q.computeGame();
  assert.deepEqual([g.xp, g.lvl, g.rest, g.next, g.rank], [0, 1, 0, 100, "ROOKIE"]);
});

test("work sets give 10 XP and warm-ups 2 XP", () => {
  q.S.workouts = byId([workout("2026-01-05", "Legs", { "Back squat": [[60, 5, "wu"], [100, 5], [100, 5], [100, 5]] })]);
  const g = q.computeGame();
  assert.equal(g.xp, 32);
  assert.deepEqual(plain(g.feed), [{ d: "2026-01-05", t: "Legs day", x: 32 }]);
});

test("beating your best estimated max is a PR worth 50 XP", () => {
  q.S.workouts = byId([
    workout("2026-01-05", "Legs", { "Back squat": [[100, 5]] }),
    workout("2026-01-08", "Legs", { "Back squat": [[100, 5]] }), // same: no PR
    workout("2026-01-12", "Legs", { "Back squat": [[102.5, 5]] }), // PR
  ]);
  const g = q.computeGame();
  assert.equal(g.xp, 30 + 50);
  assert.ok(g.feed.some((f) => f.t === "PR · Back squat" && f.d === "2026-01-12"));
});

test("the first session of a lift is not a PR", () => {
  q.S.workouts = byId([workout("2026-01-05", "Legs", { "Back squat": [[100, 5]] })]);
  assert.ok(!q.computeGame().feed.some((f) => f.t.startsWith("PR")));
});

test("nutrition XP: 30 for protein, 20 for calories within 10%", () => {
  q.S.plan = { proteinMin: 150, kcal: 2000 };
  q.S.meals = {
    "2026-01-05": { date: "2026-01-05", items: [{ name: "a", kcal: 2100, protein: 160 }] }, // both: 50
    "2026-01-06": { date: "2026-01-06", items: [{ name: "b", kcal: 2500, protein: 150 }] }, // protein: 30
    "2026-01-07": { date: "2026-01-07", items: [{ name: "c", kcal: 1850, protein: 100 }] }, // kcal: 20
    "2026-01-08": { date: "2026-01-08", items: [{ name: "d", kcal: 1000, protein: 40 }] }, // none
  };
  assert.equal(q.computeGame().xp, 100);
});

test("plant protein only counts when the profile says so", () => {
  const m = { date: "2026-01-05", items: [{ kcal: 500, protein: 40 }, { kcal: 300, protein: 20, plant: true, sf: 2 }] };
  assert.deepEqual(plain(q.foodTotals(m)), { sf: 2, sfMissing: 1, kcal: 800, prot: 40, plant: 20 });
  q.S.profile = { countPlant: true };
  assert.equal(q.foodTotals(m).prot, 60);
});

test("weigh-ins give 10 XP each and levels roll over", () => {
  q.S.body = weighIns(25); // 250 XP = 100 (lvl 1) + 150 (lvl 2)
  const g = q.computeGame();
  assert.deepEqual([g.xp, g.lvl, g.rest, g.next], [250, 3, 0, 200]);
});

test("ranks follow level thresholds", () => {
  const xpFor = (lvl) => { let x = 0; for (let l = 1; l < lvl; l++) x += q.need(l); return x; };
  for (const [lvl, rank] of [[4, "ROOKIE"], [5, "LIFTER"], [10, "WARRIOR"], [15, "CHAMPION"], [20, "TITAN"], [30, "LEGEND"]]) {
    q.S.body = weighIns(xpFor(lvl) / 10);
    const g = q.computeGame();
    assert.equal(g.lvl, lvl);
    assert.equal(g.rank, rank, `level ${lvl}`);
  }
});

test("a weekly streak counts full weeks and pays 25 XP per week after the first", () => {
  q.S.profile = { daysPerWeek: 3 };
  const mon = q.weekStart(q.today());
  const list = [];
  for (const back of [1, 2, 3]) {
    for (let d = 0; d < 3; d++) {
      const date = q.isoShift(mon, -7 * back + d);
      list.push(workout(date, "Full " + d, { "Back squat": [[100, 5]] }));
    }
  }
  q.S.workouts = byId(list);
  const st = q.streak();
  assert.deepEqual([st.weeks, st.thisWeek, st.target], [3, 0, 3]);
  assert.equal(q.computeGame().xp, 9 * 10 + 2 * 25);
});

test("a short week breaks the streak", () => {
  q.S.profile = { daysPerWeek: 3 };
  const mon = q.weekStart(q.today());
  q.S.workouts = byId([0, 1, 2].map((d) => workout(q.isoShift(mon, -14 + d), "D" + d, { "Back squat": [[100, 5]] })));
  assert.equal(q.streak().weeks, 0); // last week had none
});

test("bodyweight goal progress (cut) runs from start to goal", () => {
  q.S.profile = { startWeight: 90, goalWeight: 80 };
  q.S.body = { "2026-01-05": { date: "2026-01-05", weight: 85 } };
  const g = q.computeGame();
  assert.equal(g.lose, true);
  assert.equal(g.cut, 0.5);
  q.S.body = { "2026-01-05": { date: "2026-01-05", weight: 92 } };
  assert.equal(q.computeGame().cut, 0); // clamped
});

test("bodyweight goal progress also works for gaining", () => {
  q.S.profile = { startWeight: 70, goalWeight: 75 };
  q.S.body = { "2026-01-05": { date: "2026-01-05", weight: 74 } };
  const g = q.computeGame();
  assert.equal(g.lose, false);
  assert.ok(Math.abs(g.cut - 0.8) < 1e-9);
});
