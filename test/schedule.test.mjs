import test from "node:test";
import assert from "node:assert/strict";
import { JUZ } from "../app/quran.mjs";
import * as setup from "../app/setup.mjs";
import * as sc from "../app/schedule.mjs";
const all = JUZ.map((_, i) => i + 1);
const make = part => ({ ...setup.blank(), strength: "fair", goal: "maintain", ...part });
const take = (s, n, start = "2026-12-24") => sc.upcoming(s, start, start, n);

test("every setup revises each page exactly once a round, in order, within the session size", () => {
  const picks = [{ juz: all }, { juz: [30] }, { juz: [6, 7, 30] }, { surahs: [18, 36, 67] }, { surahs: [112] }, { juz: [1], surahs: [18, 114] }];
  let checked = 0;
  for (const p of picks) for (const goal of setup.GOALS) for (const minutes of [5, 20, 60, 240]) for (const strength of ["strong", "weak"]) {
    const base = make({ ...p, goal, minutes, strength }), ids = setup.portions(base);
    for (const weak of [[], ids.slice(0, 1), ids.slice(-1), ids]) for (const days of [[1], setup.EVERY_DAY]) {
      const s = { ...base, weak, days }, size = setup.dailyPages(s), pages = setup.memorizedPages(s), weakSet = new Set(setup.weakPages(s));
      const n = sc.fullRound(s).sessions, list = take(s, n * 2);
      const round = list.slice(0, n);
      assert.deepEqual(round.flatMap(x => x.main), pages);
      assert.ok(round.at(-1).last); assert.equal(list[n].round, 2); assert.equal(list[n].number, 1);
      for (const x of list) {
        const day = [...x.main, ...x.weak];
        assert.ok(day.length >= 1 && day.length <= size);
        assert.equal(new Set(day).size, day.length);
        assert.ok(x.weak.every(q => weakSet.has(q)));
        assert.ok(days.includes(sc.toDate(x.day).getDay()));
      }
      checked++;
    }
  }
  assert.equal(checked, 6 * 3 * 4 * 2 * 4 * 2);
});
test("weak portions come up more often than the rest", () => {
  const s = make({ juz: [1, 2, 3, 4, 5], weak: ["j2"], goal: "strengthen", pagesPerDay: 9 });
  const seen = {};
  for (const x of take(s, sc.fullRound(s).sessions)) for (const p of [...x.main, ...x.weak]) seen[p] = (seen[p] || 0) + 1;
  const weak = setup.weakPages(s).map(p => seen[p]);
  assert.ok(Math.min(...weak) >= 2); assert.ok(weak.reduce((a, b) => a + b) / weak.length >= 3); assert.equal(seen[1], 1);
  const first = take(s, 20).find(x => x.weak.length);
  assert.equal(first.weak.length, 3);
});
test("extra practice is never just the next few pages in order", () => {
  // Reported by a tester: Juz 2 marked as weak gave pages 22-30 with 31-32 as "extra"
  const s = make({ juz: Array.from({ length: 29 }, (_, i) => i + 2), weak: ["j2"], pagesPerDay: 11 });
  assert.deepEqual(take(s, 1).map(x => [x.main[0], x.main.at(-1), x.weak.length]), [[22, 32, 0]]);
  const list = take(s, 60);
  assert.ok(list.some(x => x.weak.length));
  list.forEach((x, i) => {
    const soon = new Set(list.slice(i, i + 3).filter(y => y.round === x.round).flatMap(y => y.main));
    assert.ok(x.weak.every(p => !soon.has(p)));
  });
});
test("coming back after a break starts gently", () => {
  const s = make({ juz: all, goal: "rebuild", pagesPerDay: 20, days: [1, 3, 5] });
  assert.deepEqual(take(s, 8).map(sc.pageCount), [10, 10, 10, 15, 15, 15, 20, 20]);
});
test("the plan skips rest days and survives month, year and clock changes", () => {
  const s = make({ juz: [30], days: [5, 0] });
  assert.deepEqual(take(s, 4, "2026-12-30").map(x => x.day), ["2027-01-01", "2027-01-03", "2027-01-08", "2027-01-10"]);
  for (const day of ["2026-03-08", "2026-03-29", "2026-10-25", "2026-11-01", "2028-02-28"]) {
    const next = sc.addDays(day, 1); assert.ok(next > day); assert.equal(sc.addDays(next, -1), day);
  }
});
test("tomorrow's view agrees with today's", () => {
  const s = make({ juz: [28, 29, 30], weak: ["j29"] });
  assert.deepEqual(sc.upcoming(s, "2026-12-24", "2026-12-26", 5), sc.upcoming(s, "2026-12-24", "2026-12-24", 7).slice(2));
});
test("portions are named by the surahs that were chosen", () => {
  const juz = make({ juz: [30] });
  assert.deepEqual(sc.describe(juz, [582, 583, 584, 585]).map(r => [r.name, r.pages, r.juz]), [["An-Naba to ’Abasa", "Pages 582–585", "Juz 30"]]);
  assert.equal(sc.describe(make({ surahs: [112] }), [604])[0].name, "Al-Ikhlas");
  assert.equal(sc.describe(make({ juz: [6] }), [121])[0].juz, "Juz 6");
  assert.equal(sc.describe(make({ juz: [1, 30] }), [21, 582]).length, 2);
});
