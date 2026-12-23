// Turns a setup into revision sessions. The same setup and start date always give the same plan.
//
// Each session has two parts:
//   main: the next pages in mushaf order, until everything has been revised once (a round)
//   weak: a few extra pages from the weak portions, taken in turn, leaving out any that the
//         main part reaches in the next few sessions anyway
import { JUZ, SURAHS } from "./quran.mjs";
import { memorizedPages, weakPages, dailyPages, juzPages, MINUTES_PER_PAGE } from "./setup.mjs";

// How much of a session goes to weak portions
export const WEAK_SHARE = { maintain: 1 / 5, strengthen: 1 / 3, rebuild: 1 / 5 };
export const SOON = 3; // sessions ahead that count as "due soon"
// "Come back after a break" starts at half size, then three quarters, a week at a time
export const RAMP = [.5, .75];

// Dates are local calendar days written as YYYY-MM-DD
export const dayOf = date => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, "0")).join("-");
export const toDate = day => { const [y, m, d] = day.split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (day, n) => { const d = toDate(day); d.setDate(d.getDate() + n); return dayOf(d); };

// An endless run of sessions, starting from the first page
function* sessions(s) {
  const all = memorizedPages(s), weak = weakPages(s), size = dailyPages(s);
  if (!all.length) return;
  const mixed = weak.length > 0 && weak.length < all.length;
  let at = 0, weakAt = 0, round = 1, number = 1;
  for (let i = 0; ; i++) {
    const week = Math.floor(i / Math.max(1, s.days.length));
    const total = Math.ceil(size * (s.goal === "rebuild" ? RAMP[week] ?? 1 : 1));
    // A one-page session can't be split, so every third one goes to a weak page
    let extra = !mixed ? 0 : total === 1 ? Number(i % 3 === 2)
      : Math.min(weak.length, total - 1, Math.max(1, Math.round(total * WEAK_SHARE[s.goal || "maintain"])));
    let main, picks;
    for (; ; extra--) {
      main = all.slice(at, at + total - extra);
      // Pages that are due soon aren't extra practice
      const ahead = Math.min(SOON * total, Math.ceil(all.length / 4));
      const soon = new Set(all.slice(at, at + main.length + ahead));
      picks = [];
      for (let k = 0; k < weak.length && picks.length < extra; k++) {
        const j = (weakAt + k) % weak.length;
        if (!soon.has(weak[j])) picks.push(j);
      }
      if (picks.length === extra) break;
    }
    if (picks.length) weakAt = (picks.at(-1) + 1) % weak.length;
    at += main.length;
    const last = at >= all.length;
    yield { round, number, last, main, weak: picks.map(j => weak[j]).sort((a, b) => a - b) };
    number++;
    if (last) { at = 0; round++; number = 1; }
  }
}

// Sessions with dates, beginning on the first revision day on or after `start`
export function* plan(s, start) {
  if (!s.days.length) return;
  let day = start;
  for (const session of sessions(s)) {
    while (!s.days.includes(toDate(day).getDay())) day = addDays(day, 1);
    yield { ...session, day };
    day = addDays(day, 1);
  }
}

// The next `count` sessions from `today` on
export function upcoming(s, start, today, count) {
  const list = [];
  for (const session of plan(s, start)) {
    if (session.day >= today) list.push(session);
    if (list.length >= count) break;
  }
  return list;
}

export function fullRound(s) {
  let count = 0;
  for (const session of sessions(s)) { count++; if (session.last) break; }
  return { sessions: count, weeks: Math.ceil(count / Math.max(1, s.days.length)) };
}
export function roundEnds(s, start, round) {
  for (const session of plan(s, start)) if (session.last && session.round === round) return session.day;
}

export const pageCount = session => session.main.length + session.weak.length;
export const minutesFor = (s, session) => Math.max(1, Math.round(pageCount(session) * MINUTES_PER_PAGE[s.strength || "fair"]));

// Group pages into unbroken runs and describe each one
export function describe(s, pages) {
  const runs = [];
  for (const p of pages) { const r = runs.at(-1); if (r && r.to === p - 1) r.to = p; else runs.push({ from: p, to: p }); }
  const inJuz = juzPages(s.juz);
  return runs.map(({ from, to }) => {
    const names = [], juz = new Set();
    SURAHS.forEach(([name, first, last], i) => {
      for (let p = Math.max(from, first); p <= Math.min(to, last); p++)
        if (inJuz.has(p) || s.surahs.includes(i + 1)) { names.push(name); break; }
    });
    for (let p = from; p <= to; p++) {
      const holding = JUZ.map((_, i) => i + 1).filter(j => JUZ[j - 1][0] <= p && p <= JUZ[j - 1][1]);
      juz.add(holding.find(j => s.juz.includes(j)) ?? holding.at(-1));
    }
    const j = [...juz];
    return {
      from, to,
      name: names.length < 3 ? names.join(" and ") : `${names[0]} to ${names.at(-1)}`,
      pages: from === to ? `Page ${from}` : `Pages ${from}–${to}`,
      juz: j.length === 1 ? `Juz ${j[0]}` : `Juz ${j[0]}–${j.at(-1)}`,
    };
  });
}
