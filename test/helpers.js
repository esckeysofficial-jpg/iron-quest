"use strict";
// Objects made inside jsdom have that window's prototypes, which strict deep
// equality treats as different. Round-trip through JSON to compare plain data.
const plain = (x) => JSON.parse(JSON.stringify(x));

// Clear the app's data between tests.
function reset(S, data = {}) {
  Object.assign(S, { profile: null, plan: null, workouts: {}, meals: {}, body: {}, game: null }, data);
}

// Build a workout as the app stores it. sets: [[w, r], [w, r, "wu"]].
function workout(date, day, exercises) {
  return {
    date,
    day,
    exercises: Object.entries(exercises).map(([key, sets]) => ({
      key,
      sets: sets.map(([w, r, wu]) => (wu ? { w, r, wu: true } : { w, r })),
    })),
  };
}

// Turn a list of workouts into the S.workouts map.
function byId(list) {
  const o = {};
  for (const w of list) o[w.date + "-" + w.day] = w;
  return o;
}

module.exports = { plain, reset, workout, byId };
