const test = require("node:test");
const assert = require("node:assert/strict");
const { cleanAgenda, trayMenu, trayTitle, setupTray } = require("../tray");

const NOW = Date.parse("2026-12-04T09:00:00Z");
const item = over => ({ id: "t1", kind: "event", title: "Standup", time: "10:00", startsAt: "2026-12-04T10:00:00Z", endsAt: "2026-12-04T10:30:00Z", ...over });

test("the title shows the next item and when it starts", () => {
  assert.equal(trayTitle({ items: [item()], recording: false, hidden: false }, NOW), "Standup • in 1 hr");
  assert.equal(trayTitle({ items: [item({ startsAt: "2026-12-04T09:05:00Z" })], recording: false, hidden: false }, NOW), "Standup • in 5 min");
  assert.equal(trayTitle({ items: [item({ startsAt: "2026-12-04T08:50:00Z" })], recording: false, hidden: false }, NOW), "Standup • now");
});

test("the title skips what has ended and untimed tasks, and clips long names", () => {
  const ended = item({ id: "a", startsAt: "2026-12-04T08:00:00Z", endsAt: "2026-12-04T08:30:00Z" });
  const untimed = item({ id: "b", kind: "task", startsAt: null, endsAt: null });
  const long = item({ id: "c", title: "Quarterly planning with the whole design team", startsAt: "2026-12-04T11:00:00Z" });
  assert.equal(trayTitle({ items: [ended, untimed, long], recording: false, hidden: false }, NOW), "Quarterly planning with… • in 2 hr");
  assert.equal(trayTitle({ items: [ended, untimed], recording: false, hidden: false }, NOW), "");
});

test("hiding the next item clears the title; recording always shows", () => {
  assert.equal(trayTitle({ items: [item()], recording: false, hidden: true }, NOW), "");
  assert.match(trayTitle({ items: [item()], recording: true, hidden: true }, NOW), /Recording$/);
});

test("the agenda from the page is cleaned before use", () => {
  const got = cleanAgenda([item(), { id: "x", kind: "meeting", title: "Bad kind" }, { kind: "task", title: "No id" }, item({ id: "y", startsAt: "soon", time: 5 }), null]);
  assert.deepEqual(got.map(i => i.id), ["t1", "y"]);
  assert.equal(got[1].startsAt, null);
  assert.equal(got[1].time, null);
  assert.deepEqual(cleanAgenda("nope"), []);
  assert.equal(cleanAgenda(Array.from({ length: 50 }, (_, n) => item({ id: `t${n}` }))).length, 20);
});

test("the menu groups today's items, then the notetaker, QTR, hiding and quitting", () => {
  const opened = [];
  const act = { open: id => opened.push(id), notetaker() {}, show() {}, toggleHidden() {}, quit() {} };
  const items = [item(), item({ id: "t2", kind: "task", title: "Send the deck", time: null }), item({ id: "t3", kind: "routine", title: "Gym", time: "18:00" })];
  const menu = trayMenu({ items, recording: false, hidden: false, notetaker: true }, act);
  assert.deepEqual(menu.map(m => m.label ?? "—"), ["Events", "10:00   Standup", "Tasks", "Send the deck", "Routines", "18:00   Gym", "—", "Start Notetaker", "Open QTR", "Hide next item", "—", "Quit QTR"]);
  menu[1].click();
  assert.deepEqual(opened, ["t1"]);
  assert.equal(trayMenu({ items: [], recording: true, hidden: true }, act)[0].label, "Nothing else today");
  assert.equal(trayMenu({ items: [], recording: true, hidden: true, notetaker: false }, act).some(m => m.label === "Open Notetaker"), true);
  assert.equal(trayMenu({ items, recording: false, hidden: false, notetaker: false }, act).some(m => /Notetaker/.test(m.label ?? "")), false);
});

test("setupTray draws a template icon on a Mac and keeps the hidden choice", () => {
  const calls = { title: [], saved: [] };
  let template = false;
  class Tray {
    setTitle(t) { calls.title.push(t); }
    setToolTip() {}
    setContextMenu() {}
    destroy() {}
  }
  const image = { setTemplateImage: on => { template = on; }, resize: () => image };
  const menus = [];
  const tray = setupTray({
    Tray,
    Menu: { buildFromTemplate: t => { menus.push(t); return t; } },
    nativeImage: { createFromPath: () => image },
    iconPath: "trayTemplate.png",
    platform: "darwin",
    readHidden: () => false,
    writeHidden: hidden => calls.saved.push(hidden),
    act: { open() {}, notetaker() {}, show() {}, quit() {} },
    now: () => NOW,
  });
  tray.setAgenda({ items: [item()], notetaker: true });
  assert.equal(template, true);
  assert.equal(calls.title.at(-1), "Standup • in 1 hr");
  menus.at(-1).find(m => m.label === "Hide next item").click();
  assert.deepEqual(calls.saved, [true]);
  assert.equal(calls.title.at(-1), "");
  tray.destroy();
});
