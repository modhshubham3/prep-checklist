// POST /api/mark { id, v: "haan"|"thoda"|"naa", exp, sig }  -> { ok }
// Called by the buttons under a study notification, so a question can be marked without opening the app.
// The mark is written into the same sync record the app uses (key "a:<id>"), so it shows up on every device.
const { redis, configured } = require("./_redis");
const { check } = require("./_act");

const VALID = new Set(["haan", "thoda", "naa"]);

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!configured()) return res.status(503).json({ error: "storage set nahi hai" });
  try {
    const b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    if (typeof b.id !== "string" || !/^[a-z0-9]{1,40}$/.test(b.id) || !VALID.has(b.v)) return res.status(400).json({ error: "bad request" });
    if (!check(b.id, Number(b.exp), b.sig)) return res.status(401).json({ error: "token theek nahi ya expire ho gaya" });

    const code = await redis(["GET", "prep_sync"]);
    if (!code) return res.status(409).json({ error: "pehle app me sync chalu karo" });
    const rk = "prep:" + code;
    const raw = JSON.parse((await redis(["GET", rk])) || "{}");
    const isNew = raw && typeof raw.e === "object" && !Array.isArray(raw.e);
    const rec = isNew ? raw : { e: raw && typeof raw === "object" ? raw : {}, n: {}, x: {} };
    rec.e["a:" + b.id] = { v: b.v, t: Date.now() };
    await redis(["SET", rk, JSON.stringify(rec)]);
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
};
