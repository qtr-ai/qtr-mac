const test = require("node:test");
const assert = require("node:assert/strict");
const { displayStreams, systemAudioMode } = require("../meeting");

const app = url => url.startsWith("https://app.qtr.ai");
const frame = { url: "https://app.qtr.ai/" };
const screen = { id: "screen:1" };
const ask = ({ request, ...over }) => displayStreams({
  isAppUrl: app,
  mode: "loopback",
  getSources: async () => [screen],
  ...over,
  request: { securityOrigin: "https://app.qtr.ai", audioRequested: true, frame, ...request },
});

test("call audio is heard on Windows and on macOS 14.2 or later", () => {
  assert.equal(systemAudioMode("win32", "10.0.26100"), "loopback");
  assert.equal(systemAudioMode("darwin", "14.2.1"), "loopback");
  assert.equal(systemAudioMode("darwin", "15.0"), "loopback");
  assert.equal(systemAudioMode("darwin", "14.1"), null);
  assert.equal(systemAudioMode("darwin", "13.6.7"), null);
  assert.equal(systemAudioMode("linux", "6.1"), null);
});

test("QTR's own page gets its frame and the system audio, with no screen picker", async () => {
  assert.deepEqual(await ask({}), { video: frame, audio: "loopback" });
});

test("without a frame it falls back to the screen", async () => {
  assert.deepEqual(await ask({ request: { frame: null } }), { video: screen, audio: "loopback" });
});

test("other pages, requests without audio, and Macs that can't hear the call are refused", async () => {
  assert.deepEqual(await ask({ request: { securityOrigin: "https://evil.example" } }), {});
  assert.deepEqual(await ask({ request: { audioRequested: false } }), {});
  assert.deepEqual(await ask({ mode: null }), {});
});
