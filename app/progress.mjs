// What the user has revised. Ticks are stored as pages for each day, so they survive changes to the plan.
import { memorizedPages } from "./setup.mjs";
import { describe, plan } from "./schedule.mjs";

export const blankLog = () => ({ v: 1, days: {} });
const sorted = pages => [...new Set(pages)].sort((a, b) => a - b);
const DAY = /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function restoreLog(raw) {
  const log = blankLog();
  if (!raw || raw.v !== 1 || !raw.days || typeof raw.days !== "object") return log;
  const pages = list => Array.isArray(list) ? sorted(list.filter(p => Number.isInteger(p) && p >= 1 && p <= 604)) : [];
  for (const [day, entry] of Object.entries(raw.days)) {
    const done = pages(entry?.done);
    if (DAY.test(day) && done.length) log.days[day] = { done, due: pages(entry.due) };
  }
  return log;
}

// Split a session into portions to tick off: about five pages each, never more than six to a part
export function chunks(s, pages) {
  const size = Math.max(5, Math.ceil(pages.length / 6));
  return describe(s, pages).flatMap(({ from, to }) => {
    const length = to - from + 1, parts = Math.ceil(length / size), out = [];
    for (let i = 0; i < parts; i++) {
      const a = from + Math.floor(i * length / parts), b = from + Math.floor((i + 1) * length / parts) - 1;
      const list = Array.from({ length: b - a + 1 }, (_, k) => a + k);
      out.push({ ...describe(s, list)[0], list });
    }
    return out;
  });
}

// Tick or untick pages on a day. `due` is everything planned that day, kept so the day can be judged later.
export function mark(log, day, pages, on, due) {
  const before = log.days[day]?.done ?? [];
  const done = on ? sorted([...before, ...pages]) : before.filter(p => !pages.includes(p));
  const days = { ...log.days };
  if (done.length) days[day] = { done, due: sorted(due) }; else delete days[day];
  return { ...log, days };
}
export const isDone = (log, day, pages) => { const done = new Set(log.days[day]?.done); return pages.every(p => done.has(p)); };

// "all", "some" or "none" of that day's session
export function dayStatus(log, day) {
  const entry = log.days[day];
  return !entry ? "none" : entry.due.length && isDone(log, day, entry.due) ? "all" : "some";
}
export const finishedSessions = log => Object.keys(log.days).filter(day => dayStatus(log, day) === "all").length;

export function roundBegan(s, start, round) {
  for (const session of plan(s, start)) if (session.round === round) return session.day;
}
// Memorized pages revised from one day to another, each counted once
export function revisedBetween(s, log, from, to) {
  const mine = new Set(memorizedPages(s)), seen = new Set();
  for (const [day, { done }] of Object.entries(log.days)) if (day >= from && day <= to) for (const p of done) if (mine.has(p)) seen.add(p);
  return seen;
}
