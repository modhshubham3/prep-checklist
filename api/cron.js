// Sends the study notifications. A GitHub Action calls this every hour (on the IST hour) with
// "Authorization: Bearer <CRON_SECRET>".
//   - an ordinary hour: one question; tapping it opens that question's card
//   - every 4th hour (8, 12, 16, 20 IST): a quiz of 2 questions instead; tapping it opens the quiz
//   - quiet hours (default 23:00 to 07:00 IST): nothing
// Frequency, quiz cadence, quiet hours and pause come from the Alerts screen (api/_notif.js); every send is logged there.
// ?kind=question|quiz forces one for a test; ?force=1 ignores quiet hours (both need the secret).
// ?tick=1 needs no secret, for an outside pinger (cron-job.org, UptimeRobot, a Google Apps Script trigger): GitHub's scheduler runs a few times
// a day, not every 10 minutes, so the real timer should be one of those. A tick only asks "send what is due now": it cannot force or choose
// anything, the once-per-IST-hour claim below keeps it from sending twice, and at most one real run happens per 45 seconds.
const { redis, configured: redisOk } = require("./_redis");
const { sendPush, configured: pushOk } = require("./_push");
const QUESTIONS = require("./_questions.json");
const N = require("./_notif");

const RECENT = 220;                                  // do not repeat a question for this many sends
const NO_QUIZ = /coding round/i;                     // hand-written code is hard to answer in a quick quiz
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

// Spaced repetition: what you marked "Naa bhai" comes up most, "Thoda thoda" next, unmarked normally,
// and what you already know ("Haan bhai") rarely. With no marks every question has the same chance.
const WEIGHT = { naa: 6, thoda: 3, haan: 0.4 };
const weightOf = (q, marks) => { const m = marks && marks["a:" + q.id]; return (m && WEIGHT[m.v]) || 1; };

function pick(n, avoid, filter, marks) {
  const pool = QUESTIONS.filter(q => !avoid.has(q.id) && (!filter || filter(q)));
  const list = pool.length >= n ? pool : QUESTIONS.filter(q => !filter || filter(q));   // everything was asked recently: start over
  const out = [];
  while (out.length < n && list.length) {
    let r = Math.random() * list.reduce((s, q) => s + weightOf(q, marks), 0), i = 0;
    while (i < list.length - 1 && (r -= weightOf(list[i], marks)) > 0) i++;
    const q = list.splice(i, 1)[0];
    if (!out.some(o => o.g === q.g) || list.length < n) out.push(q);   // two quiz questions from different topics
  }
  return out;
}

async function loadMarks() {
  try {
    const code = await redis(["GET", "prep_sync"]);
    if (!code) return null;
    const raw = JSON.parse((await redis(["GET", "prep:" + code])) || "{}");
    return (raw && raw.e && typeof raw.e === "object") ? raw.e : null;
  } catch (e) { return null; }
}

module.exports = async function (req, res) {
  const secret = process.env.CRON_SECRET;
  const authed = !!secret && (req.headers.authorization || "") === "Bearer " + secret;
  const tick = !authed && ((req.query || {}).tick === "1" || (req.query || {}).tick === "true");
  if (!authed && !tick) return res.status(401).json({ error: "locked" });
  if (!redisOk() || !pushOk()) return res.status(503).json({ error: "storage ya VAPID keys set nahi hain" });

  const q = authed ? (req.query || {}) : {};              // a tick never forces and never picks a kind
  if (tick && !(await redis(["SET", "tick:lock", "1", "NX", "EX", "45"]))) return res.status(200).json({ ok: true, skipped: "abhi-abhi chala" });
  try { await redis(["SET", "tickat", String(Date.now())]); } catch (e) {}   // the Alerts screen shows when the timer last ran
  const cfg = await N.getSettings();                       // set from the Alerts screen; QUIET_FROM / QUIET_TO env give the defaults
  const hour = N.istHour(Date.now());
  if (!q.force) {
    if (!cfg.on) return res.status(200).json({ ok: true, skipped: "paused", istHour: hour });
    if (N.isSnoozed(cfg, Date.now())) return res.status(200).json({ ok: true, skipped: "snoozed until " + new Date(cfg.snoozeUntil).toISOString(), istHour: hour });
    if (N.isQuiet(hour, cfg)) return res.status(200).json({ ok: true, skipped: "quiet hours", istHour: hour });
    if (hour % cfg.every !== 0) return res.status(200).json({ ok: true, skipped: "not this hour (every " + cfg.every + " h)", istHour: hour });
  }

  const kind = q.kind === "quiz" || q.kind === "question" ? q.kind : (cfg.quizEvery > 0 && hour % cfg.quizEvery === 0 ? "quiz" : "question");
  // GitHub's scheduler is best-effort (runs arrive late or get dropped), so the workflow calls this every 10 minutes and
  // the first call in each IST hour wins; the rest answer "already sent". A manual test (?kind= / ?force=1) never uses up the hour.
  const test = !!(q.force || q.kind);
  const slot = "cron_slot:" + new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 13);
  let claimed = false;
  try {
    if (!test) {
      claimed = !!(await redis(["SET", slot, "1", "NX", "EX", "7200"]));
      if (!claimed) return res.status(200).json({ ok: true, skipped: "already sent this hour", istHour: hour });
    }
    const recent = new Set((await redis(["LRANGE", "recent", 0, RECENT - 1])) || []);
    const marks = await loadMarks();
    let msg, ids;
    if (kind === "quiz") {
      const two = pick(2, recent, x => !NO_QUIZ.test(x.g), marks);
      ids = two.map(x => x.id);
      msg = { title: "Quiz time: 2 sawaal", body: two.map((x, i) => (i + 1) + ") " + clip(x.p || x.q, 90)).join("\n"), url: "/?quiz=" + ids.join(","), tag: "quiz", kind: "quiz",
        actions: [{ action: "open", title: "Quiz kholo" }, { action: "snooze", title: "1 ghanta chup" }] };
    } else {
      const one = pick(1, recent, null, marks)[0];
      ids = [one.id];
      // the buttons mark the question without opening the app ("Aata hai" / "Nahi aata": what the hourly pick already favours or avoids)
      msg = { title: "Prep: " + clip(one.g, 40), body: clip(one.p || one.q, 140), url: "/?q=" + one.id, tag: "question", kind: "question", qid: one.id,
        actions: [{ action: "haan", title: "Aata hai \u2713" }, { action: "naa", title: "Nahi aata" }] };
    }
    const r = await sendPush(msg);
    await N.logSend({ t: Date.now(), src: test ? "manual" : "cron", kind, istHour: hour, title: msg.title, sent: r.sent, failed: r.failed, removed: r.removed, total: r.total, err: r.errors && r.errors[0] });
    if (r.sent > 0) { await redis(["LPUSH", "recent", ...ids]); await redis(["LTRIM", "recent", 0, RECENT - 1]); }
    else if (claimed && r.total > 0) await redis(["DEL", slot]);   // phones exist but every send failed: the next run retries this hour
    return res.status(200).json({ ok: true, kind, istHour: hour, ids, push: r });
  } catch (e) {
    if (claimed) { try { await redis(["DEL", slot]); } catch (x) {} }
    return res.status(500).json({ error: e.message });
  }
};
