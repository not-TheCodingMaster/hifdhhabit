import test from "node:test";
import assert from "node:assert/strict";
import * as setup from "../app/setup.mjs";
import * as sc from "../app/schedule.mjs";
import * as pr from "../app/progress.mjs";
const make = part => ({ ...setup.blank(), strength: "fair", goal: "maintain", ...part });
const D = "2026-12-24";

test("portions to tick cover the session exactly, a few pages at a time", () => {
  for (const pagesPerDay of [1, 4, 5, 6, 11, 20, 47, 300]) {
    const s = make({ juz: Array.from({ length: 30 }, (_, i) => i + 1), weak: ["j7"], pagesPerDay });
    for (const x of sc.upcoming(s, D, D, 8)) for (const pages of [x.main, x.weak]) {
      const c = pr.chunks(s, pages);
      assert.deepEqual(c.flatMap(q => q.list), pages);
      assert.ok(c.every(q => q.name && q.list.length <= Math.max(5, Math.ceil(pages.length / 6))));
    }
  }
});
test("ticking and unticking move a day between none, some and all", () => {
  const due = [1, 2, 3, 293]; let log = pr.blankLog();
  assert.equal(pr.dayStatus(log, D), "none");
  log = pr.mark(log, D, [1, 2, 3], true, due); assert.equal(pr.dayStatus(log, D), "some"); assert.equal(pr.finishedSessions(log), 0);
  log = pr.mark(log, D, [293], true, due); assert.equal(pr.dayStatus(log, D), "all"); assert.equal(pr.finishedSessions(log), 1);
  log = pr.mark(log, D, [293], false, due); assert.equal(pr.dayStatus(log, D), "some");
  log = pr.mark(log, D, [1, 2, 3], false, due); assert.deepEqual(log, pr.blankLog());
});
test("finishing every session fills the round, then a new round starts empty", () => {
  const s = make({ juz: [30], weak: [], pagesPerDay: 5 }); let log = pr.blankLog();
  const list = sc.upcoming(s, D, D, sc.fullRound(s).sessions + 1);
  for (const x of list.slice(0, -1)) { const p = [...x.main, ...x.weak]; log = pr.mark(log, x.day, p, true, p); }
  assert.equal(pr.revisedBetween(s, log, pr.roundBegan(s, D, 1), list.at(-2).day).size, setup.memorizedPages(s).length);
  assert.equal(pr.roundBegan(s, D, 2), list.at(-1).day);
  assert.equal(pr.revisedBetween(s, log, list.at(-1).day, list.at(-1).day).size, 0);
});
test("pages no longer memorized don't count, and damaged logs are repaired", () => {
  const log = pr.mark(pr.blankLog(), D, [1, 2, 582], true, [1, 2, 582]);
  assert.equal(pr.revisedBetween(make({ juz: [30] }), log, D, D).size, 1);
  assert.deepEqual(pr.restoreLog(JSON.parse(JSON.stringify(log))), log);
  for (const bad of [null, 3, {}, { v: 1, days: { x: { done: [1] }, [D]: { done: ["1", 700] }, "2026-12-25": null } }]) assert.deepEqual(pr.restoreLog(bad), pr.blankLog());
});
