"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadApp } = require("./load-app");

test("boots offline when window.claude offers nothing", async () => {
  const app = await loadApp();
  assert.deepEqual(app.claude.calls, ["sample", "db", "user"]);
  assert.equal(app.window.document.getElementById("sync").textContent, "Offline");
  assert.equal(app.S.loaded, true);
  assert.deepEqual(app.errors, []);
  app.close();
});

test("boots offline when window.claude is missing entirely", async () => {
  const app = await loadApp({ claude: null });
  assert.equal(app.window.document.getElementById("sync").textContent, "Offline");
  assert.deepEqual(app.errors, []);
  app.close();
});

test("shows 'Not signed in' when there is a db but no user", async () => {
  const app = await loadApp({ use: { db: {} } });
  assert.equal(app.window.document.getElementById("sync").textContent, "Not signed in");
  app.close();
});
