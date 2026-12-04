// The site's own notifications (one question an hour, a 2-question quiz every 4 hours).
//   GET  /api/push                                 -> { configured, publicKey }
//   POST /api/push { subscription }                -> remember this phone (at most 10)
//   POST /api/push { unsubscribe: true, endpoint } -> forget it
//   POST /api/push { action:"pypush", code, device, py:{d:[done lesson numbers], qc, qt, hrs, jd} } -> this device's Python Academy summary (py:<code>)
//   GET  /api/push?pin=1&code=<sync code>          -> the Android app's pinned card (api/_pin.js); POST { action:"pinmark", code, qid, v } marks from it
//   POST /api/push { test: true, subscription }    -> send a test to THAT phone only
//   POST /api/push { action: "status" | "settings" | "remove" | "clear-log" | "snooze" | "unsnooze" | "mark", subscription, ... }
//        the Alerts screen and the buttons on a notification. Only a phone that is registered here may read or change anything
//        (its own subscription endpoint is the key; there is no login). status -> { registered, settings, nextAt, tick, devices[], log[] }.
//        snooze { hours: 1-12 } pauses for a while; unsnooze ends it; mark { qid, v: "haan" | "thoda" | "naa" } marks a question in the
//        synced progress (the "Aata hai" / "Nahi aata" buttons), by the same newest-wins rule the app uses.
// There is no login on this site, so nothing here can notify anyone but the phone that asks.
const crypto = require("crypto");
const { redis, configured: redisOk } = require("./_redis");
const { sendPush, configured, devices } = require("./_push");
const N = require("./_notif");
const QUESTIONS = require("./_questions.json");
const PIN = require("./_pin");

const MAX_DEVICES = 10;
const key = endpoint => crypto.createHash("sha256").update(String(endpoint)).digest("hex").slice(0, 24);
const valid = s => s && typeof s.endpoint === "string" && /^https:\/\//.test(s.endpoint) && s.keys && s.keys.p256dh && s.keys.auth;

const ACTIONS = ["status", "settings", "remove", "clear-log", "snooze", "unsnooze", "mark"];
const SYNC_RE = /^[A-Za-z0-9_-]{20,64}$/;
const parse = v => { try { return v ? JSON.parse(v) : null; } catch (e) { return null; } };

// A mark from a notification button, merged into the record the app syncs: the newer timestamp wins, notes and records are kept.
async function markInSync(code, qid, v, now) {
  const rk = "prep:" + code, raw = parse(await redis(["GET", rk])) || {};
  const isNew = raw && typeof raw.e === "object" && !Array.isArray(raw.e);
  const rec = isNew ? raw : { e: (raw && typeof raw === "object") ? raw : {}, n: {}, x: {} };       // a bare marks map is the old shape
  const k = "a:" + qid;
  if (!rec.e[k] || rec.e[k].t < now) rec.e[k] = { v: v, t: now };
  await redis(["SET", rk, JSON.stringify(rec)]);
}

// Everything the Alerts screen shows, and the few things it may change.
async function control(body, sub, res) {
  if (!ACTIONS.includes(body.action)) return res.status(400).json({ error: "action pata nahi" });
  const me = key(sub.endpoint), have = await devices();
  if (!have.some(d => d.key === me)) return res.status(200).json({ registered: false });   // not a registered phone: nothing to show or change
  if (body.action === "settings") await N.saveSettings(body.settings);
  if (body.action === "snooze") await N.saveSettings({ snoozeUntil: Date.now() + Math.max(1, Math.min(12, parseInt(body.hours, 10) || 1)) * 3600000 });
  if (body.action === "unsnooze") await N.saveSettings({ snoozeUntil: 0 });
  if (body.action === "mark") {
    const q = QUESTIONS.find(x => x.id === body.qid);
    if (!q || !["haan", "thoda", "naa"].includes(body.v)) return res.status(400).json({ error: "mark theek nahi hai" });
    const code = await redis(["GET", "prep_sync"]);
    if (!code || !SYNC_RE.test(code)) return res.status(200).json({ registered: true, ok: false, nosync: true });   // no sync code: the button opens the card instead
    await markInSync(code, q.id, body.v, Date.now());
    return res.status(200).json({ registered: true, ok: true });
  }
  if (body.action === "clear-log") await N.clearLog();
  if (body.action === "remove") {                       // another phone; this phone turns itself off with { unsubscribe }
    const id = String(body.id || "");
    if (/^[a-f0-9]{24}$/.test(id) && id !== me && have.some(d => d.key === id)) { await redis(["HDEL", "pushsubs", id]); await N.dropDevice(id); }
  }
  const [settings, meta, log] = [await N.getSettings(), await N.deviceMeta(), await N.readLog(20)];
  const now = Date.now(), left = body.action === "remove" ? await devices() : have;
  let tick = 0; try { tick = parseInt(await redis(["GET", "tickat"]), 10) || 0; } catch (e) {}      // when the timer last ran (any caller)
  return res.status(200).json({
    registered: true, settings, now, nextAt: N.nextAt(now, settings), tick, log,
    devices: left.map(d => { const m = meta[d.key] || {}; return { id: d.key, label: m.label || N.labelOf(d.sub.endpoint), added: m.added || null, seen: m.seen || null, current: d.key === me }; }),
  });
}

module.exports = async function (req, res) {
  try {
    if (req.method === "GET" && req.query && req.query.pin) {            // the Android app's pinned card: the sync code is the key
      if (!redisOk()) return res.status(503).json({ error: "storage set nahi hai" });
      const st = await PIN.status(req.query.code);
      return st ? res.status(200).json(st) : res.status(404).json({ error: "Sync code nahi mila" });
    }
    if (req.method === "GET") return res.status(200).json({ configured: configured() && redisOk(), publicKey: process.env.VAPID_PUBLIC_KEY || "" });
    if (req.method !== "POST") return res.status(405).json({ error: "method" });
    if (!redisOk()) return res.status(503).json({ error: "storage set nahi hai" });
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});

    if (body.action === "pinmark") {                                      // "Aata hai" / "Nahi aata" on the pinned card: marks, answers with the fresh card
      const q = QUESTIONS.find(x => x.id === body.qid);
      if (!q || !["haan", "thoda", "naa"].includes(body.v)) return res.status(400).json({ error: "mark theek nahi hai" });
      if (!(await PIN.load(body.code))) return res.status(404).json({ error: "Sync code nahi mila" });
      await markInSync(body.code, q.id, body.v, Date.now());
      return res.status(200).json({ ok: true, status: await PIN.status(body.code) });
    }
    if (body.action === "pypush") {                                      // this device's Python Academy summary, for the Android card
      const code = body.code, py = body.py || {}, dev = String(body.device || "");
      if (!(await PIN.load(code))) return res.status(404).json({ error: "Sync code nahi mila" });
      if (!/^[a-z0-9]{3,12}$/.test(dev) || !Array.isArray(py.d)) return res.status(400).json({ error: "py theek nahi hai" });
      const num = (v, max) => Number.isFinite(v) && v >= 0 && v <= max ? v : 0;
      const d = [...new Set(py.d.filter(n => Number.isInteger(n) && n >= 1 && n <= 100))].sort((a, b) => a - b);
      const row = { d, qc: Math.floor(num(py.qc, 1000)), qt: Math.floor(num(py.qt, 1000)), hrs: num(py.hrs, 5000), jd: /^\d{4}-\d{2}-\d{2}$/.test(py.jd || "") ? py.jd : "", at: Date.now() };
      const flat = (await redis(["HGETALL", "py:" + code])) || [], have = (Array.isArray(flat) ? flat : Object.entries(flat).flat()).filter((_, i) => i % 2 === 0);
      if (have.length >= 10 && !have.includes(dev)) return res.status(409).json({ error: "Bahut zyada devices" });
      await redis(["HSET", "py:" + code, dev, JSON.stringify(row)]);
      return res.status(200).json({ ok: true });
    }
    if (body.unsubscribe) {
      if (typeof body.endpoint === "string") { await redis(["HDEL", "pushsubs", key(body.endpoint)]); await N.dropDevice(key(body.endpoint)); }
      return res.status(200).json({ ok: true });
    }
    const s = body.subscription;
    if (!valid(s)) return res.status(400).json({ error: "subscription theek nahi hai" });
    const sub = { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } };

    if (body.action) return control(body, sub, res);

    if (body.test) {
      const r = await sendPush({ title: "Prep: notification chal rahi hai", body: "Har ghante ek sawaal aayega. Tap karo to wahi sawaal khulega.", url: "/", tag: "test" }, sub);
      if ((await devices()).some(d => d.key === key(sub.endpoint))) await N.logSend({ t: Date.now(), src: "test", kind: "test", title: "Test", sent: r.sent, failed: r.failed, removed: r.removed, total: 1 });
      return res.status(200).json(Object.assign({ ok: r.sent > 0 }, r));
    }

    const have = await devices();
    if (have.length >= MAX_DEVICES && !have.some(d => d.key === key(sub.endpoint))) return res.status(409).json({ error: "Bahut zyada devices jude hain" });
    await redis(["HSET", "pushsubs", key(sub.endpoint), JSON.stringify(sub)]);
    await N.touchDevice(key(sub.endpoint), sub.endpoint);
    // Remember which sync record is yours, so the hourly question can favour what you still get wrong.
    if (typeof body.sync === "string" && /^[A-Za-z0-9_-]{20,64}$/.test(body.sync)) await redis(["SET", "prep_sync", body.sync]);
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
};
