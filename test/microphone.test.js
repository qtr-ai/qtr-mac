const test = require("node:test");
const assert = require("node:assert/strict");
const { decidePermission } = require("../microphone");

const app = url => url.startsWith("https://app.qtr.ai");
const prefs = status => ({
  asked: 0,
  getMediaAccessStatus() { return status; },
  async askForMediaAccess() { this.asked += 1; return true; },
});
const ask = (over, status = "granted") => decidePermission({ permission: "media", mediaTypes: ["audio"], url: "https://app.qtr.ai/", platform: "darwin", systemPreferences: prefs(status), isAppUrl: app, ...over });

test("other permissions keep Electron's default of allowing", async () => {
  assert.equal(await decidePermission({ permission: "notifications", isAppUrl: app }), true);
});

test("the microphone is only for QTR's own pages", async () => {
  assert.equal(await ask({ url: "https://evil.example/" }), false);
});

test("the camera is never given", async () => {
  assert.equal(await ask({ mediaTypes: ["video"] }), false);
  assert.equal(await ask({ mediaTypes: ["audio", "video"] }), false);
});

test("on a Mac, a microphone already allowed in System Settings is granted", async () => {
  assert.equal(await ask({}, "granted"), true);
});

test("on a Mac, a first use asks macOS and follows its answer", async () => {
  const systemPreferences = prefs("not-determined");
  assert.equal(await ask({ systemPreferences }, "not-determined"), true);
  assert.equal(systemPreferences.asked, 1);
});

test("on a Mac, a microphone turned off in System Settings is refused, so the web app can say how to fix it", async () => {
  assert.equal(await ask({}, "denied"), false);
  assert.equal(await ask({}, "restricted"), false);
});

test("off a Mac the web app's own prompt is enough", async () => {
  assert.equal(await ask({ platform: "win32" }, "denied"), true);
});
