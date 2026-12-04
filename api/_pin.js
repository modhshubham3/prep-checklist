// What the pinned card of the Android app shows, from the synced record (prep:<sync code>) and the question list:
//   today's practice against a small target + the streak, how much is known, the weakest topics, the next question to revise
//   (what is marked "Nahi aata" first, then "Thoda", then what was never marked), and the next follow-up date of a job.
// The sync code is the key (it is the password of the progress record already); nothing here is readable without it.
const { redis } = require("./_redis");
const QUESTIONS = require("./_questions.json");
const LESSONS = require("./_pylessons.json");          // [n, title, minutes, week, why] (built by tools/build-py.js)
const WEEKS = { 1: "Week 1: Python core", 2: "Week 2: APIs", 3: "Week 3: pandas aur data", 4: "Week 4: logging, metrics, tests", 5: "Week 5: Git aur Docker", 6: "Week 6: LLM", 7: "Week 7: Job-ready" };

const CODE_RE = /^[A-Za-z0-9_-]{20,64}$/;
const TARGET = 5;                                   // practice target per day (the bar on the card)
const IST = 5.5 * 3600 * 1000;
const parse = v => { try { return v ? JSON.parse(v) : null; } catch (e) { return null; } };
const istDay = ms => new Date(ms + IST).toISOString().slice(0, 10);
const clip = (s, n) => (String(s || "").length > n ? String(s).slice(0, n - 1) + "…" : String(s || ""));

async function load(code) {
  if (!CODE_RE.test(String(code || ""))) return null;
  const raw = parse(await redis(["GET", "prep:" + code]));
  if (!raw) return null;
  const isNew = typeof raw.e === "object" && !Array.isArray(raw.e);
  return { e: (isNew ? raw.e : raw) || {}, x: (isNew ? raw.x : null) || {} };
}

/* Python Academy progress lives on the device that studied it (the academy page keeps it in localStorage, not synced), so each device that has
   the sync code sends a small summary: py:<code> is a hash device -> summary. The card uses the one furthest along (ties: the newest). */
async function loadPy(code) {
  try {
    const flat = (await redis(["HGETALL", "py:" + code])) || [], arr = Array.isArray(flat) ? flat : Object.entries(flat).flat();
    let best = null;
    for (let i = 0; i < arr.length; i += 2) {
      const v = parse(arr[i + 1]); if (!v || !Array.isArray(v.d)) continue;
      if (!best || v.d.length > best.d.length || (v.d.length === best.d.length && v.at > best.at)) best = v;
    }
    return best;
  } catch (e) { return null; }
}
function pyCard(v, now) {
  if (!v) return null;
  const done = new Set(v.d), nx = LESSONS.find(l => !done.has(l[0]));
  const days = /^\d{4}-\d{2}-\d{2}$/.test(v.jd || "") ? Math.round((Date.parse(v.jd) - Date.parse(istDay(now))) / 86400000) : null;
  const wk = nx ? nx[3] : 7, inWeek = LESSONS.filter(l => l[3] === wk);
  return { done: v.d.filter(n => LESSONS.some(l => l[0] === n)).length, total: LESSONS.length, hrs: Math.round((v.hrs || 0) * 10) / 10, qc: v.qc || 0, qt: v.qt || 0, days,
    week: WEEKS[wk] || "", weekDone: inWeek.filter(l => done.has(l[0])).length, weekTotal: inWeek.length,
    next: nx ? { n: nx[0], title: clip(nx[1], 60), minutes: nx[2], why: nx[4] || "" } : null };
}

function compute(rec, now, py) {
  const e = rec.e, x = rec.x;
  const mark = q => e["a:" + q.id] && e["a:" + q.id].v || null;
  const groups = {};
  let haan = 0, thoda = 0, naa = 0;
  for (const q of QUESTIONS) {
    const v = mark(q), g = groups[q.g] || (groups[q.g] = { g: q.g, total: 0, haan: 0, thoda: 0, naa: 0 });
    g.total++;
    if (v === "haan") { g.haan++; haan++; } else if (v === "thoda") { g.thoda++; thoda++; } else if (v === "naa") { g.naa++; naa++; }
  }
  const total = QUESTIONS.length;

  // the weakest topics: where the most is still "Nahi aata" / "Thoda" (only topics he has touched)
  const weak = Object.values(groups).filter(g => g.naa + g.thoda > 0)
    .sort((a, b) => (b.naa * 2 + b.thoda) - (a.naa * 2 + a.thoda) || a.haan / a.total - b.haan / b.total)
    .slice(0, 2).map(g => ({ g: clip(g.g, 44), naa: g.naa, thoda: g.thoda, haan: g.haan, total: g.total, pct: Math.round(g.haan * 100 / g.total) }));

  // the next question: "Nahi aata" first (the one left alone longest), then "Thoda", then never marked; what he knows is skipped
  const order = { naa: 0, thoda: 1, none: 2 };
  const pool = QUESTIONS.map((q, i) => ({ q, i, v: mark(q) || "none", t: (e["a:" + q.id] && e["a:" + q.id].t) || 0 })).filter(c => c.v !== "haan");
  pool.sort((a, b) => order[a.v] - order[b.v] || a.t - b.t || a.i - b.i);
  const n = pool[0];
  const next = n ? { id: n.q.id, g: clip(n.q.g, 44), q: clip(n.q.q, 110), p: clip(n.q.p || "", 110), v: n.v === "none" ? "" : n.v } : null;

  // practice: one record per day per device (p:<yyyy-mm-dd>:<device>); the day is the Indian day
  const days = {};
  for (const k in x) { const r = x[k]; if (k.startsWith("p:") && r && !r.del) { const d = k.split(":")[1]; days[d] = (days[d] || 0) + (r.n || 0); } }
  const today = days[istDay(now)] || 0;
  let streak = 0; const cur = new Date(now + IST); if (!days[istDay(now)]) cur.setUTCDate(cur.getUTCDate() - 1);
  while (days[cur.toISOString().slice(0, 10)]) { streak++; cur.setUTCDate(cur.getUTCDate() - 1); }

  // the nearest follow-up of a job that is still alive
  const t0 = istDay(now); let follow = null;
  for (const k in x) {
    const r = x[k];
    if (!k.startsWith("j:") || !r || r.del || !r.fu || /^(Rejected|Ghosted|Joined)$/.test(r.st || "")) continue;
    if (!follow || r.fu < follow.fu) follow = { c: clip(r.c || "?", 30), fu: r.fu, st: r.st || "" };
  }
  if (follow) follow.days = Math.round((Date.parse(follow.fu) - Date.parse(t0)) / 86400000);

  return { at: new Date(now).toISOString(), target: TARGET, today, streak, total, haan, thoda, naa, weak, next, follow, py: pyCard(py, now) };
}

async function status(code, now) { const rec = await load(code); return rec ? compute(rec, now || Date.now(), await loadPy(code)) : null; }

module.exports = { status, compute, load, loadPy, CODE_RE };
