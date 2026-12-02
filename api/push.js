// The site's own notifications (one question an hour, a 2-question quiz every 4 hours).
//   GET  /api/push                                 -> { configured, publicKey }
//   POST /api/push { subscription }                -> remember this phone (at most 10)
//   POST /api/push { unsubscribe: true, endpoint } -> forget it
//   POST /api/push { test: true, subscription }    -> send a test to THAT phone only
//   POST /api/push { action: "status" | "settings" | "remove" | "clear-log", subscription, ... }
//        the Alerts screen. Only a phone that is registered here may read or change anything (its own subscription
//        endpoint is the key; there is no login). status -> { registered, settings, nextAt, devices[], log[] }.
// There is no login on this site, so nothing here can notify anyone but the phone that asks.
const crypto = require("crypto");
const { redis, configured: redisOk } = require("./_redis");
const { sendPush, configured, devices } = require("./_push");
const N = require("./_notif");

const MAX_DEVICES = 10;
const key = endpoint => crypto.createHash("sha256").update(String(endpoint)).digest("hex").slice(0, 24);
const valid = s => s && typeof s.endpoint === "string" && /^https:\/\//.test(s.endpoint) && s.keys && s.keys.p256dh && s.keys.auth;

const ACTIONS = ["status", "settings", "remove", "clear-log"];

// Everything the Alerts screen shows, and the few things it may change.
async function control(body, sub, res) {
  if (!ACTIONS.includes(body.action)) return res.status(400).json({ error: "action pata nahi" });
  const me = key(sub.endpoint), have = await devices();
  if (!have.some(d => d.key === me)) return res.status(200).json({ registered: false });   // not a registered phone: nothing to show or change
  if (body.action === "settings") await N.saveSettings(body.settings);
  if (body.action === "clear-log") await N.clearLog();
  if (body.action === "remove") {                       // another phone; this phone turns itself off with { unsubscribe }
    const id = String(body.id || "");
    if (/^[a-f0-9]{24}$/.test(id) && id !== me && have.some(d => d.key === id)) { await redis(["HDEL", "pushsubs", id]); await N.dropDevice(id); }
  }
  const [settings, meta, log] = [await N.getSettings(), await N.deviceMeta(), await N.readLog(20)];
  const now = Date.now(), left = body.action === "remove" ? await devices() : have;
  return res.status(200).json({
    registered: true, settings, now, nextAt: N.nextAt(now, settings), log,
    devices: left.map(d => { const m = meta[d.key] || {}; return { id: d.key, label: m.label || N.labelOf(d.sub.endpoint), added: m.added || null, seen: m.seen || null, current: d.key === me }; }),
  });
}

module.exports = async function (req, res) {
  try {
    if (req.method === "GET") return res.status(200).json({ configured: configured() && redisOk(), publicKey: process.env.VAPID_PUBLIC_KEY || "" });
    if (req.method !== "POST") return res.status(405).json({ error: "method" });
    if (!redisOk()) return res.status(503).json({ error: "storage set nahi hai" });
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});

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
