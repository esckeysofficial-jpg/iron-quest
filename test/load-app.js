// Loads index.html into jsdom with a mocked window.claude and hands back the
// app's internal state (S) and pure helpers. index.html is not changed: all the
// app code lives in one closure, so the loader appends a line inside that
// closure, at test time only, that copies the names below onto window.__iq.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM, VirtualConsole } = require("jsdom");

const HTML_PATH = path.join(__dirname, "..", "index.html");

const EXPOSE = [
  "S", "today", "isoDate", "dateObj", "isoShift", "weekStart", "wtxt", "r25",
  // plan generation
  "EX", "SPLITS", "exs", "suggestSplit", "calcTargets", "templatePlan", "sanitizePlan",
  "dayList", "planList", "nextDay", "normDay", "muscleOf",
  // lifting math
  "work", "e1rm", "metric", "cmp", "setsTxt", "plates", "isBarbell", "history", "bestMetric",
  // food, streaks, xp
  "foodTotals", "streak", "trend", "need", "RANKS", "computeGame",
  // bosses
  "bestRecent", "makeBoss", "makeCount", "countText", "bossState", "bossGoalText",
  "makeFinal", "finalGoalText",
];

const CLOSE = "})();\n</script>";

function instrument(html) {
  const at = html.lastIndexOf(CLOSE);
  if (at < 0) throw new Error("load-app: could not find the end of the app closure in index.html");
  const hook = `\n;window.__iq={${EXPOSE.map((n) => `${n}:typeof ${n}==="undefined"?undefined:${n}`).join(",")}};\n`;
  return html.slice(0, at) + hook + html.slice(at);
}

// A stand-in for the host API the artifact runs in. By default every capability
// is missing, which sends boot() down its "Offline" path without any network.
// Pass { use: { db: ..., user: ... } } to provide fakes.
function mockClaude(opts = {}) {
  const provided = opts.use || {};
  const calls = [];
  return {
    calls,
    use: async (name) => {
      calls.push(name);
      return name in provided ? provided[name] : null;
    },
  };
}

async function loadApp(opts = {}) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => {
    // jsdom has no canvas; the pixel-art hero just draws nothing.
    if (/Not implemented: HTMLCanvasElement/.test(e.message)) return;
    errors.push(e);
  });
  vc.on("error", (...a) => errors.push(new Error(a.join(" "))));

  const claude = opts.claude === undefined ? mockClaude(opts) : opts.claude;
  const dom = new JSDOM(instrument(fs.readFileSync(HTML_PATH, "utf8")), {
    url: "https://iron-quest.test/",
    runScripts: "dangerously",
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(window) {
      window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
      window.scrollTo = () => {};
      if (claude) window.claude = claude;
    },
  });
  // let boot()'s awaits settle
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
  const iq = dom.window.__iq;
  if (!iq) throw new Error("load-app: app script did not run" + (errors[0] ? ": " + errors[0].message : ""));
  return { dom, window: dom.window, iq, S: iq.S, claude, errors, close: () => dom.window.close() };
}

module.exports = { loadApp, mockClaude };
