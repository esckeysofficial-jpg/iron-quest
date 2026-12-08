"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadApp } = require("./load-app");
const { plain, reset, workout, byId } = require("./helpers");

let app, q;
test.before(async () => { app = await loadApp(); q = app.iq; });
test.after(() => app.close());
test.beforeEach(() => reset(q.S));

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test("e1rm uses the Epley formula", () => {
  close(q.e1rm({ w: 100, r: 5 }), 116.6666667);
  close(q.e1rm({ w: 60, r: 1 }), 62);
  close(q.e1rm({ w: 100, r: 0 }), 100);
});

test("e1rm is 0 for bodyweight sets", () => {
  assert.equal(q.e1rm({ w: 0, r: 12 }), 0);
  assert.equal(q.e1rm({ r: 12 }), 0);
});

test("metric ignores warm-ups and takes the best estimated max", () => {
  const m = q.metric([{ w: 140, r: 3, wu: true }, { w: 100, r: 5 }, { w: 105, r: 3 }]);
  assert.equal(m.kind, "e1rm");
  close(m.v, 116.6666667); // 100x5 beats 105x3 (115.5), the heavier warm-up is ignored
});

test("metric counts reps when every work set is bodyweight", () => {
  assert.deepEqual(plain(q.metric([{ w: 0, r: 8 }, { w: 0, r: 11 }, { w: 0, r: 9 }])), { kind: "reps", v: 11 });
});

test("metric is null with no work sets", () => {
  assert.equal(q.metric([]), null);
  assert.equal(q.metric([{ w: 60, r: 10, wu: true }]), null);
  assert.equal(q.metric(undefined), null);
});

test("cmp reports up, down and flat (within 0.05)", () => {
  const e = (v) => ({ kind: "e1rm", v });
  assert.equal(q.cmp(e(101), e(100)).dir, "up");
  assert.equal(q.cmp(e(99), e(100)).dir, "down");
  assert.equal(q.cmp(e(100.04), e(100)).dir, "flat");
  assert.equal(q.cmp(e(100), { kind: "reps", v: 100 }), null);
  assert.equal(q.cmp(null, e(1)), null);
});

test("plates loads each side heaviest first on a 20 kg bar", () => {
  assert.equal(q.plates(20), "empty bar (20 kg)");
  assert.equal(q.plates(15), "empty bar (20 kg)");
  assert.equal(q.plates(22.5), "1.25");
  assert.equal(q.plates(60), "20");
  assert.equal(q.plates(100), "25 + 15");
  assert.equal(q.plates(142.5), "25 + 25 + 10 + 1.25");
  assert.equal(q.plates(187.5), "25 + 25 + 25 + 5 + 2.5 + 1.25");
});

test("plates shows what is left over when the weight can't be loaded exactly", () => {
  assert.equal(q.plates(61.5), "20 (+0.75)");
});

test("isBarbell spots barbell lifts but not dumbbell or machine variants", () => {
  for (const k of ["Barbell bench press", "Back squat", "Romanian deadlift", "Overhead press"]) assert.ok(q.isBarbell(k), k);
  for (const k of ["Incline DB press (kg each)", "Smith machine bench press", "Leg press", "Dumbbell bench press"]) assert.ok(!q.isBarbell(k), k);
});

test("setsTxt groups consecutive sets at the same weight", () => {
  assert.equal(q.setsTxt([{ w: 60, r: 8, wu: true }, { w: 100, r: 5 }, { w: 100, r: 5 }, { w: 102.5, r: 3 }, { w: 0, r: 10 }]),
    "60 wu kg × 8, 100 kg × 5/5, 102.5 kg × 3, BW × 10");
});

test("history and bestMetric read logged workouts in date order", () => {
  q.S.workouts = byId([
    workout("2026-01-12", "Legs", { "Back squat": [[110, 3]] }),
    workout("2026-01-05", "Legs", { "Back squat": [[60, 5, "wu"], [100, 5]] }),
    workout("2026-01-08", "Push", { "Barbell bench press": [[80, 5]] }),
  ]);
  assert.deepEqual(plain(q.history("Back squat").map((r) => r.date)), ["2026-01-05", "2026-01-12"]);
  close(q.bestMetric("Back squat").v, 121); // 110x3
  close(q.bestMetric("Back squat", "2026-01-12").v, 116.6666667); // only before that date
  assert.equal(q.bestMetric("Deadlift"), null);
});
