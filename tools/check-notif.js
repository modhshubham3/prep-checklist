#!/usr/bin/env node
/* Checks the notification server logic (api/_notif.js, api/push.js, api/cron.js) against an in-memory Redis and a fake
   web-push, so no keys, network or phone are needed. Usage: node tools/check-notif.js */
const path = require("path");
const Module = require("module");

/* ---- fakes ---- */
const store = { str: {}, hash: {}, list: {} };
const redis = async cmd => {
  const [c, k, a, b, ...rest] = cmd;
  if (c === "SET") { if ([b, ...rest].includes("NX") && store.str[k] !== undefined) return null; store.str[k] = a; return "OK"; }
  if (c === "GET") return store.str[k] ?? null;
  if (c === "DEL") { delete store.str[k]; delete store.list[k]; return 1; }
  if (c === "HSET") { (store.hash[k] = store.hash[k] || {})[a] = b; return 1; }
  if (c === "HGET") return (store.hash[k] || {})[a] ?? null;
  if (c === "HDEL") { delete (store.hash[k] || {})[a]; return 1; }
  if (c === "HGETALL") return Object.entries(store.hash[k] || {}).flat();
  if (c === "LPUSH") { (store.list[k] = store.list[k] || []).unshift(a); return 1; }
  if (c === "LTRIM") { store.list[k] = (store.list[k] || []).slice(a, b + 1); return 1; }
  if (c === "LRANGE") return (store.list[k] || []).slice(a, b + 1);
  throw new Error("unexpected redis " + c);
};
const webpush = { setVapidDetails() {}, sendNotification: async sub => { if (/gone/.test(sub.endpoint)) { const e = new Error("gone"); e.statusCode = 410; throw e; } } };
const load = Module._load;
Module._load = function (req, ...rest) {
  if (req === "web-push") return webpush;
  if (/_redis$/.test(req)) return { redis, configured: () => true };
  return load.call(this, req, ...rest);
};
process.env.CRON_SECRET = "s"; process.env.VAPID_PUBLIC_KEY = "k"; process.env.VAPID_PRIVATE_KEY = "p";
const api = f => require(path.join(__dirname, "..", "api", f));
const N = api("_notif.js"), push = api("push.js"), cron = api("cron.js");

let bad = 0;
const ok = (name, cond) => { if (!cond) bad++; console.log((cond ? "ok   " : "FAIL ") + name); };
const call = async (fn, req) => { let out; await fn(req, { status: c => ({ json: j => { out = Object.assign({ _c: c }, j); } }) }); return out; };
const post = body => call(push, { method: "POST", body });
const sub = name => ({ endpoint: "https://fcm.googleapis.com/fcm/send/" + name, keys: { p256dh: "x", auth: "y" } });
const run = async () => {
  /* settings */
  const base = N.defaults();
  ok("defaults: on, hourly, quiz every 4, quiet 23 to 7", base.on && base.every === 1 && base.quizEvery === 4 && base.quietFrom === 23 && base.quietTo === 7);
  const c = N.clean({ every: 5, quizEvery: 3, quietFrom: 25, quietTo: 6, on: "yes", evil: 1 }, base);
  ok("clean: bad values ignored, good kept, unknown keys dropped", c.every === 1 && c.quizEvery === 3 && c.quietFrom === 23 && c.quietTo === 6 && c.on === true && !("evil" in c));
  const T = iso => Date.parse(iso);
  ok("nextAt: 11:30 IST hourly -> 12:00 IST", N.istHour(N.nextAt(T("2026-12-02T06:00:00Z"), base)) === 12);
  ok("nextAt: every 4 at 13:10 IST -> 16:00 IST", N.istHour(N.nextAt(T("2026-12-02T07:40:00Z"), Object.assign({}, base, { every: 4 }))) === 16);
  ok("nextAt: 22:30 IST skips quiet hours -> 08:00 IST (every 4)", N.istHour(N.nextAt(T("2026-12-02T17:00:00Z"), Object.assign({}, base, { every: 4 }))) === 8);
  ok("nextAt: paused -> null", N.nextAt(Date.now(), Object.assign({}, base, { on: false })) === null);

  /* push.js: who may see and change what */
  const A = sub("ok-A"), B = sub("ok-B");
  ok("subscribe A", (await post({ subscription: A })).ok === true);
  ok("unregistered phone gets nothing (no settings leak)", (await post({ action: "status", subscription: sub("stranger") })).registered === false);
  let s = await post({ action: "status", subscription: A });
  ok("status for A: registered, 1 device, current, label", s.registered && s.devices.length === 1 && s.devices[0].current && s.devices[0].label === "Android / Chrome");
  s = await post({ action: "settings", subscription: A, settings: { every: 2, quietFrom: 22, quizEvery: 99 } });
  ok("settings saved and cleaned (quizEvery 99 ignored)", s.settings.every === 2 && s.settings.quietFrom === 22 && s.settings.quizEvery === 4);
  ok("stranger cannot change settings", (await post({ action: "settings", subscription: sub("stranger"), settings: { on: false } })).registered === false && (await N.getSettings()).on === true);
  ok("unknown action rejected", (await post({ action: "nope", subscription: A }))._c === 400);
  await post({ subscription: B });
  s = await post({ action: "remove", subscription: A, id: s.devices.find(d => !d.current) ? s.devices.find(d => !d.current).id : "x" });
  s = await post({ action: "status", subscription: A });
  const other = s.devices.find(d => !d.current);
  s = await post({ action: "remove", subscription: A, id: other.id });
  ok("A can remove B", s.devices.length === 1);
  s = await post({ action: "remove", subscription: A, id: s.devices[0].id });
  ok("A cannot remove itself that way", s.devices.length === 1);
  const t = await post({ test: true, subscription: A });
  ok("test notification sends and is logged", t.ok === true && (await post({ action: "status", subscription: A })).log.some(l => l.src === "test"));
  ok("clear-log empties history", (await post({ action: "clear-log", subscription: A })).log.length === 0);

  /* cron.js: honours the settings, once per IST hour, logs every attempt */
  const fire = async (iso, query) => { const real = Date.now; Date.now = () => T(iso); try { return await call(cron, { headers: { authorization: "Bearer s" }, query: query || {} }); } finally { Date.now = real; } };
  const reset = async settings => { store.str = {}; store.list = {}; await N.saveSettings(Object.assign({ on: true, every: 1, quizEvery: 4, quietFrom: 23, quietTo: 7 }, settings)); };
  await reset({});
  let r = await fire("2026-12-02T07:45:00Z");           // 13:15 IST
  ok("hourly: sends a question at 13 IST", r.push && r.push.sent === 1 && r.kind === "question");
  ok("same hour again: already sent", (await fire("2026-12-02T07:55:00Z")).skipped === "already sent this hour");
  ok("every attempt is logged", (await N.readLog(5))[0].src === "cron" && (await N.readLog(5))[0].sent === 1);
  await reset({});
  ok("quiz at a multiple of quizEvery (12 IST)", (await fire("2026-12-02T06:45:00Z")).kind === "quiz");
  await reset({ quizEvery: 0 });
  ok("quizEvery 0: never a quiz", (await fire("2026-12-02T06:45:00Z")).kind === "question");
  await reset({ every: 2 });
  ok("every 2: skips an odd hour (13 IST)", /not this hour/.test((await fire("2026-12-02T07:45:00Z")).skipped));
  await reset({ every: 2 });
  ok("every 2: sends an even hour (12 IST)", (await fire("2026-12-02T06:45:00Z")).push.sent === 1);
  await reset({ on: false });
  ok("paused: nothing sent", (await fire("2026-12-02T07:45:00Z")).skipped === "paused");
  await reset({ quietFrom: 12, quietTo: 14 });
  ok("custom quiet hours respected", (await fire("2026-12-02T07:45:00Z")).skipped === "quiet hours");
  await reset({ on: false });
  ok("?force=1 ignores pause", (await fire("2026-12-02T07:45:00Z", { force: "1" })).push.sent === 1);
  await reset({});
  store.hash.pushsubs = { x: JSON.stringify(sub("gone-1")) }; store.hash.pushmeta = { x: "{}" };
  r = await fire("2026-12-02T07:45:00Z");
  ok("gone phone (410) is removed with its info", r.push.removed === 1 && !store.hash.pushsubs.x && !store.hash.pushmeta.x);
  store.hash.pushsubs = {};
  await reset({});
  r = await fire("2026-12-02T07:45:00Z");
  ok("no phones: reports total 0 (workflow turns red)", r.push.total === 0 && r.push.sent === 0);

  console.log(bad ? "\n" + bad + " check(s) FAILED" : "\nOK — all notification checks passed");
  process.exit(bad ? 1 : 0);
};
run().catch(e => { console.error(e); process.exit(1); });
