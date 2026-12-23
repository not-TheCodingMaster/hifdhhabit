import { JUZ, SURAHS } from "./quran.mjs";
import * as setup from "./setup.mjs";
import * as schedule from "./schedule.mjs";

const KEY = "hifdhhabit.setup";
const $ = id => document.getElementById(id);
const count = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const DAYS = [[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [0, "Sun"]];
const VIEWS = [...setup.STEPS, "plan", "setup"];
const GOAL = { maintain: "Keep it all strong", strengthen: "Fix my weak parts", rebuild: "Come back after a break" };
const STRENGTH = { strong: "Strong", fair: "Fair", weak: "Weak" };

let state = setup.blank(), view = "memorized", shown = 7;
const today = () => schedule.dayOf(new Date());
let drawnOn = today();
try { state = setup.restore(JSON.parse(localStorage.getItem(KEY))); } catch { /* nothing usable was saved */ }
const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(state)); $("notice").hidden = true; }
  catch { $("notice").hidden = false; }
};
// Setups saved before there was a plan have no start day yet
if (state.done && !state.start) { state.start = today(); save(); }
const toggle = (list, value) => list.includes(value) ? list.filter(v => v !== value) : [...list, value];
const sorted = list => list.sort((a, b) => a - b);

// Build the lists once. draw() only updates them, so focus and scroll stay put.
$("juz").innerHTML = JUZ.map((_, i) => `<button type="button" id="juz-${i + 1}" aria-label="Juz ${i + 1}">${i + 1}</button>`).join("");
$("surahs").innerHTML = SURAHS.map(([name], i) =>
  `<label id="row-${i + 1}"><input type="checkbox" id="surah-${i + 1}"><span>${i + 1}. ${name}</span><small></small></label>`).join("");
$("days").innerHTML = DAYS.map(([d, name]) => `<button type="button" id="day-${d}">${name}</button>`).join("");

const LEAF = "M0-108C17-140 25-172 21-204C17-228 6-240 0-252C-6-240-17-228-21-204C-25-172-17-140 0-108Z";
const turn = i => `rotate(${i * 12})`;
$("flower").innerHTML = JUZ.map((_, i) => `<path class="bed" transform="${turn(i)}" d="${LEAF}"/>`).join("")
  + JUZ.map((_, i) => {
    const a = i * Math.PI / 15;
    return `<g transform="${turn(i)}"><path id="leaf-${i + 1}" d="${LEAF}" style="transform-origin:0 -108px"/></g><text x="${Math.sin(a) * 276}" y="${-Math.cos(a) * 276}">${i + 1}</text>`;
  }).join("") + `<circle r="98" fill="#fdf3dc"/><text id="n" y="-10"></text><text id="u" y="36"></text>`;

function drawFlower(pages) {
  const have = new Set(pages), weak = new Set(setup.weakPages(state));
  const session = view === "plan" ? schedule.upcoming(state, state.start, today(), 1)[0] : null;
  const due = new Set(session?.day === today() ? [...session.main, ...session.weak] : []);
  JUZ.forEach(([from, to], i) => {
    // Count the pages that belong to this juz alone, so a shared page doesn't light up its neighbour
    const last = i < 29 ? Math.min(to, JUZ[i + 1][0] - 1) : to;
    let known = 0, soft = 0, now = 0;
    for (let p = from; p <= last; p++) { known += have.has(p); soft += weak.has(p); now += due.has(p); }
    const leaf = $(`leaf-${i + 1}`);
    leaf.style.transform = `scale(${known ? Math.max(.25, known / (last - from + 1)) : 0})`;
    leaf.style.fill = now ? "#e3b04f" : soft ? "#e2703a" : "#fdf3dc";
  });
  const n = due.size || pages.length;
  $("n").textContent = n;
  $("u").textContent = (n === 1 ? "page" : "pages") + (due.size ? " today" : "");
  $("key").textContent = pages.length
    ? `One petal for each juz.${due.size ? " Gold is today’s revision." : ""}${weak.size ? " Orange petals need the most work." : ""}`
    : "Your memorization will fill in here, one petal for each juz.";
}

function draw() {
  const pages = setup.memorizedPages(state), inJuz = setup.juzPages(state.juz);
  for (let j = 1; j <= 30; j++) $(`juz-${j}`).setAttribute("aria-pressed", state.juz.includes(j));
  $("all").textContent = state.juz.length === 30 ? "Clear all" : "Select all";
  SURAHS.forEach(([, from, to], i) => {
    const covered = setup.isCovered(i + 1, inJuz), box = $(`surah-${i + 1}`);
    box.checked = covered || state.surahs.includes(i + 1);
    box.disabled = covered;
    $(`row-${i + 1}`).querySelector("small").textContent = covered ? "In your juz" : from === to ? `Page ${from}` : `Pages ${from}–${to}`;
  });

  for (const r of document.querySelectorAll("[name=strength]")) r.checked = r.value === state.strength;
  const chosen = setup.portions(state).join();
  if ($("weak").dataset.for !== chosen) {
    $("weak").dataset.for = chosen;
    $("weak").innerHTML = setup.portions(state).map(id => `<button type="button" data-id="${id}">${setup.portionName(id)}</button>`).join("");
  }
  for (const b of $("weak").children) b.setAttribute("aria-pressed", state.weak.includes(b.dataset.id));

  $("minutes").textContent = `${state.minutes} min`;
  $("less").disabled = state.minutes <= 5; $("more").disabled = state.minutes >= 240;
  for (const [d] of DAYS) $(`day-${d}`).setAttribute("aria-pressed", state.days.includes(d));

  for (const r of document.querySelectorAll("[name=goal]")) r.checked = r.value === state.goal;
  if (pages.length) {
    const daily = setup.dailyPages(state), need = setup.minutesNeeded(state), round = schedule.fullRound(state), best = setup.suggestedPages(state);
    const span = `${count(round.sessions, "session")}, about ${count(round.weeks, "week")}`;
    $("pages").textContent = count(daily, "page");
    $("fewer").disabled = daily <= 1; $("extra").disabled = daily >= pages.length;
    const over = need > state.minutes;
    $("fit").className = over ? "over" : "";
    $("fit").textContent = over
      ? `That may take about ${need} minutes, and you have ${state.minutes}. Fewer pages will be easier to keep up.`
      : `About ${count(need, "minute")} a session. You’d go around all ${count(pages.length, "page")} in ${span}.`;
    $("suggest").hidden = daily === best;
    $("suggest").textContent = `Use the suggested ${count(best, "page")}`;
    const parts = [state.juz.length === 30 ? "The whole Quran" : state.juz.length ? count(state.juz.length, "juz", "juz") : "",
      setup.portions(state).filter(id => id[0] === "s").length ? count(setup.portions(state).filter(id => id[0] === "s").length, "surah") : ""].filter(Boolean);
    const days = state.days.length === 7 ? "every day" : DAYS.filter(([d]) => state.days.includes(d)).map(d => d[1]).join(", ");
    $("summary").innerHTML = [
      ["memorized", "Memorized", `${parts.join(" and ")} (${count(pages.length, "page")})`],
      ["strength", "Strength", `${STRENGTH[state.strength] || ""}${state.weak.length ? `. Weak: ${state.weak.map(setup.portionName).join(", ")}` : ""}`],
      ["time", "Time", `${state.minutes} minutes, ${days}`],
      ["goals", "Goal", `${GOAL[state.goal] || ""}, ${count(daily, "page")} a session`],
    ].map(([to, term, text]) => `<div><dt>${term}</dt><dd>${text}</dd><button type="button" class="link" data-edit="${to}" aria-label="Edit ${term.toLowerCase()}">Edit</button></div>`).join("");
  }
  if (state.done && state.start && pages.length && state.days.length) drawPlan();
  drawFlower(pages);
}

const dateText = (day, options) => schedule.toDate(day).toLocaleDateString("en", options);
const shortDay = day => day === today() ? "Today" : day === schedule.addDays(today(), 1) ? "Tomorrow"
  : dateText(day, { weekday: "short", day: "numeric", month: "short" });

function drawPlan() {
  drawnOn = today();
  const list = schedule.upcoming(state, state.start, drawnOn, shown + 1);
  const first = list[0], isToday = first.day === drawnOn;
  const size = session => `${count(schedule.pageCount(session), "page")}, about ${count(schedule.minutesFor(state, session), "minute")}`;
  $("day").textContent = isToday ? "Today’s revision" : "No revision today";
  $("total").textContent = isToday ? `${dateText(drawnOn, { weekday: "long", day: "numeric", month: "long" })}. ${size(first)}.`
    : `Your next session is ${shortDay(first.day) === "Tomorrow" ? "tomorrow" : `on ${dateText(first.day, { weekday: "long", day: "numeric", month: "long" })}`}.`;
  const part = (pages, title, kind) => pages.length ? `<div class="part ${kind}"><h3>${title}</h3>${schedule.describe(state, pages)
    .map(r => `<b>${r.name}</b><span>${r.pages}, ${r.juz}</span>`).join("")}</div>` : "";
  $("today").innerHTML = isToday ? part(first.main, "Next in order", "") + part(first.weak, "Extra practice on a weak part", "extra") : "";
  const line = (pages, kind) => schedule.describe(state, pages).map(r => `<p class="${kind}">${r.name} <small>${r.pages}</small></p>`).join("");
  $("next-days").innerHTML = (isToday ? list.slice(1) : list.slice(0, shown)).map(x =>
    `<li><b>${shortDay(x.day)}</b><div>${line(x.main, "")}${line(x.weak, "extra")}</div></li>`).join("");
  $("round").textContent = `You’re on session ${first.number} of round ${first.round}. You’ll have revised everything ${first.round === 1 ? "once" : "again"} by ${
    dateText(schedule.roundEnds(state, state.start, first.round), { day: "numeric", month: "long", year: "numeric" })}.`;
}

const change = part => { Object.assign(state, part); if (state.done) state.start = today(); state.weak = state.weak.filter(id => setup.portions(state).includes(id)); $("error").textContent = ""; save(); draw(); };

// Each step has its own address, so the browser's Back button works
function show(focus = true) {
  let want = location.hash.slice(1);
  if (!VIEWS.includes(want)) want = state.done ? "plan" : setup.firstUnfinished(state) || "goals";
  const stuck = setup.firstUnfinished(state);
  if (stuck && VIEWS.indexOf(want) > VIEWS.indexOf(stuck)) want = stuck;
  if (["plan", "setup"].includes(want) && !state.done) want = "goals";
  view = want;
  // This entry's screen isn't available any more: step back to one that is, rather than showing a screen twice
  const trail = history.state?.trail ?? [view];
  if (trail.length > 1 && trail.at(-1) !== view) return history.go(-1);
  setEntry([...trail.slice(0, -1), view]);
  for (const v of VIEWS) $(v).hidden = v !== view;
  const n = VIEWS.indexOf(view), ready = n >= setup.STEPS.length;
  document.body.classList.toggle("done", ready);
  $("where").textContent = ready ? "" : `Step ${n + 1} of ${setup.STEPS.length}`;
  $("where").hidden = ready;
  $("bar").hidden = ready;
  $("bar").firstElementChild.style.width = `${(n + 1) / (setup.STEPS.length + 1) * 100}%`;
  $("other").hidden = !ready;
  $("other").href = view === "plan" ? "#setup" : "#plan";
  $("other").textContent = view === "plan" ? "Setup" : "My plan";
  $("nav").hidden = ready;
  $("back").hidden = n === 0 || state.done;
  $("next").textContent = state.done ? "Save changes" : view === "goals" ? "Make my plan" : "Continue";
  $("error").textContent = "";
  drawReset(false);
  draw();
  if (focus) { document.querySelector("main").scrollTop = 0; scrollTo(0, 0); $(view).querySelector("h1").focus({ preventScroll: true }); }
}
// Browser history. Each entry remembers the trail of screens that led to it, and no screen is on a trail twice.
let landing = null;
const setEntry = trail => history.replaceState({ trail }, "", `#${trail.at(-1)}`);
const open = to => { history.pushState({ trail: [...history.state.trail, to] }, "", `#${to}`); show(); };
function backTo(to) {
  const { trail } = history.state, at = trail.indexOf(to);
  if (at >= 0 && at < trail.length - 1) history.go(at - trail.length + 1);
  else { setEntry([...trail.slice(0, -1), to]); show(); }
}
// Finished with everything so far: drop it, so Back from here leaves the app
function startAt(to) {
  const { trail } = history.state;
  if (trail.length > 1) { landing = to; history.go(1 - trail.length); }
  else { setEntry([to]); show(); }
}

function drawReset(asking) {
  $("reset").innerHTML = asking
    ? `<span>Erase your setup on this device?</span><button type="button" data-reset="yes">Erase it</button><button type="button" data-reset="no">Keep it</button>`
    : `<button type="button" class="link" data-reset="ask">Start over</button>`;
}

const pressed = (box, fn) => $(box).addEventListener("click", e => { const b = e.target.closest("button"); if (b) fn(b); });
pressed("juz", b => change({ juz: sorted(toggle(state.juz, +b.textContent)) }));
pressed("weak", b => change({ weak: toggle(state.weak, b.dataset.id) }));
pressed("days", b => change({ days: sorted(toggle(state.days, +b.id.slice(4))) }));
pressed("summary", b => open(b.dataset.edit));
pressed("reset", b => {
  if (b.dataset.reset === "yes") { change(setup.blank()); startAt("memorized"); }
  else { drawReset(b.dataset.reset === "ask"); $("reset").querySelector("button").focus(); }
});
$("surahs").addEventListener("change", e => change({ surahs: sorted(toggle(state.surahs, +e.target.id.slice(6))) }));
$("all").addEventListener("click", () => change({ juz: state.juz.length === 30 ? [] : JUZ.map((_, i) => i + 1) }));
const tab = surah => { $("juz").hidden = surah; $("surah").hidden = !surah; $("by-juz").setAttribute("aria-pressed", !surah); $("by-surah").setAttribute("aria-pressed", surah); };
$("by-juz").addEventListener("click", () => tab(false));
$("by-surah").addEventListener("click", () => tab(true));
const plain = text => text.toLowerCase().replace(/[^a-z0-9]/g, "");
$("find").addEventListener("input", () => {
  const q = plain($("find").value);
  let hits = 0;
  SURAHS.forEach(([name], i) => { const hit = /^\d+$/.test(q) ? String(i + 1).startsWith(q) : plain(name).includes(q); $(`row-${i + 1}`).hidden = !hit; hits += hit; });
  $("none").hidden = hits > 0;
});
$("strength").addEventListener("change", e => change({ strength: e.target.value }));
$("goals").addEventListener("change", e => change({ goal: e.target.value }));
const minutes = by => change({ minutes: Math.max(5, Math.min(240, state.minutes + by)) });
$("less").addEventListener("click", () => minutes(-5));
$("more").addEventListener("click", () => minutes(5));
const pagesBy = by => change({ pagesPerDay: Math.max(1, setup.dailyPages(state) + by) });
$("fewer").addEventListener("click", () => pagesBy(-1));
$("extra").addEventListener("click", () => pagesBy(1));
$("suggest").addEventListener("click", () => change({ pagesPerDay: null }));
$("back").addEventListener("click", () => backTo(VIEWS[VIEWS.indexOf(view) - 1]));
$("next").addEventListener("click", () => {
  const why = setup.problem(state, view);
  if (why) { $("error").textContent = why; return; }
  if (state.done) backTo("setup");
  else if (view === "goals") { change({ done: true }); startAt("plan"); }
  else open(VIEWS[VIEWS.indexOf(view) + 1]);
});
$("further").addEventListener("click", () => { shown += 14; draw(); });
$("other").addEventListener("click", e => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return; // opening in a new tab
  e.preventDefault();
  if (view === "plan") open("setup"); else backTo("plan");
});
addEventListener("popstate", () => {
  if (landing) { setEntry([landing]); landing = null; }
  show();
});
// Left open overnight, the page moves on to the new day
document.addEventListener("visibilitychange", () => { if (!document.hidden && drawnOn !== today()) draw(); });
show(false);
