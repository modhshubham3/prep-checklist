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
const pushed = [];                       // the payloads that reached a phone, for the button checks
const webpush = { setVapidDetails() {}, sendNotification: async (sub, payload) => { if (/gone/.test(sub.endpoint)) { const e = new Error("gone"); e.statusCode = 410; throw e; } pushed.push(JSON.parse(payload)); } };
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

  /* ---- a pause of a few hours ("1 ghanta chup") ---- */
  const soon = Date.now() + 2 * 3600000;
  ok("snoozeUntil: within 12 hours accepted, further ignored, 0 clears", N.clean({ snoozeUntil: soon }, base).snoozeUntil === soon && N.clean({ snoozeUntil: Date.now() + 20 * 3600000 }, base).snoozeUntil === 0 && N.clean({ snoozeUntil: 0 }, Object.assign({}, base, { snoozeUntil: soon })).snoozeUntil === 0);
  ok("nextAt after a snooze starts from its end (snooze to 15:20 IST, hourly -> 16:00 IST)", N.istHour(N.nextAt(T("2026-12-02T07:45:00Z"), Object.assign({}, base, { snoozeUntil: T("2026-12-02T09:50:00Z") }))) === 16);
  store.hash.pushsubs = {}; store.hash.pushmeta = {};
  const P = sub("ok-P"); await post({ subscription: P });
  await reset({ snoozeUntil: T("2026-12-02T09:50:00Z") }); pushed.length = 0;
  r = await fire("2026-12-02T07:45:00Z");
  ok("snoozed: nothing sent", /^snoozed/.test(r.skipped) && pushed.length === 0);
  r = await fire("2026-12-02T10:15:00Z");                 // after the snooze ended (15:45 IST)
  ok("after the snooze ends it sends again", r.push && r.push.sent === 1);
  let sn = await post({ action: "snooze", subscription: P, hours: 99 });
  ok("snooze button: pauses for at most 12 hours", sn.settings.snoozeUntil > Date.now() && sn.settings.snoozeUntil <= Date.now() + 12 * 3600000 + 1000);
  ok("unsnooze clears it", (await post({ action: "unsnooze", subscription: P })).settings.snoozeUntil === 0);
  ok("a stranger cannot snooze", (await post({ action: "snooze", subscription: sub("stranger"), hours: 1 })).registered === false && (await N.getSettings()).snoozeUntil === 0);

  /* ---- the timer: anyone may ask "send what is due" (tick), and nothing more ---- */
  const tickCall = async (iso, query) => { const real = Date.now; Date.now = () => T(iso); try { return await call(cron, { headers: {}, query: query || { tick: "1" } }); } finally { Date.now = real; } };
  await reset({});
  ok("no secret and no tick: locked", (await call(cron, { headers: {}, query: {} }))._c === 401);
  ok("a wrong secret is still locked", (await call(cron, { headers: { authorization: "Bearer nope" }, query: {} }))._c === 401);
  r = await tickCall("2026-12-02T07:45:00Z");
  ok("tick: sends what is due (13 IST question)", r.push && r.push.sent === 1 && r.kind === "question");
  ok("tick records when the timer ran", store.str.tickat === String(T("2026-12-02T07:45:00Z")));
  ok("a second tick inside 45 seconds does nothing", (await tickCall("2026-12-02T07:45:10Z")).skipped === "abhi-abhi chala");
  delete store.str["tick:lock"];
  ok("a later tick in the same hour: already sent (no double send)", (await tickCall("2026-12-02T07:55:00Z")).skipped === "already sent this hour");
  await reset({ on: false });
  ok("a tick cannot force: still paused", (await tickCall("2026-12-02T07:45:00Z", { tick: "1", force: "1" })).skipped === "paused");
  await reset({});
  ok("a tick cannot choose a kind (13 IST is not a quiz hour)", (await tickCall("2026-12-02T07:45:00Z", { tick: "1", kind: "quiz" })).kind === "question");
  await reset({});
  r = await fire("2026-12-02T07:45:00Z");
  ok("the secret route records the timer too and needs no lock", store.str.tickat === String(T("2026-12-02T07:45:00Z")) && r.push.sent === 1);
  ok("status shows when the timer last ran", (await post({ action: "status", subscription: P })).tick === T("2026-12-02T07:45:00Z"));

  /* ---- buttons on the notification ---- */
  await reset({}); pushed.length = 0;
  await fire("2026-12-02T07:45:00Z");
  const qmsg = pushed[0], QS = require(path.join(__dirname, "..", "api", "_questions.json"));
  ok("question carries its id and two buttons: Aata hai / Nahi aata", QS.some(x => x.id === qmsg.qid) && qmsg.actions.map(a => a.action).join() === "haan,naa" && qmsg.kind === "question");
  await reset({}); pushed.length = 0;
  await fire("2026-12-02T06:45:00Z");
  ok("quiz carries two buttons: open / 1 ghanta chup", pushed[0].kind === "quiz" && pushed[0].actions.map(a => a.action).join() === "open,snooze");

  /* ---- a mark from a button: into the synced progress, newest wins, nothing else touched ---- */
  const SYNC = "S".repeat(24), q0 = QS[0].id, q1 = QS[1].id;
  ok("without a sync code the button says so (it opens the card instead)", (await post({ action: "mark", subscription: P, qid: q0, v: "haan" })).nosync === true);
  await post({ subscription: P, sync: SYNC });
  store.str["prep:" + SYNC] = JSON.stringify({ e: { ["a:" + q1]: { v: "haan", t: 5 }, ["a:" + q0]: { v: "thoda", t: 1 } }, n: { x: { s: "my note", t: 3 } }, x: { "j:1": { t: 2, c: "Acme" } } });
  ok("mark: ok", (await post({ action: "mark", subscription: P, qid: q0, v: "naa" })).ok === true);
  let rec = JSON.parse(store.str["prep:" + SYNC]);
  ok("mark: the question is marked, newer than before", rec.e["a:" + q0].v === "naa" && rec.e["a:" + q0].t > 1);
  ok("mark: other marks, notes and records untouched", rec.e["a:" + q1].v === "haan" && rec.n.x.s === "my note" && rec.x["j:1"].c === "Acme");
  rec.e["a:" + q0] = { v: "haan", t: Date.now() + 60000 }; store.str["prep:" + SYNC] = JSON.stringify(rec);
  await post({ action: "mark", subscription: P, qid: q0, v: "naa" });
  ok("mark: a newer mark made in the app is not overwritten", JSON.parse(store.str["prep:" + SYNC]).e["a:" + q0].v === "haan");
  ok("mark: an unknown question or value is refused", (await post({ action: "mark", subscription: P, qid: "nosuchid", v: "haan" }))._c === 400 && (await post({ action: "mark", subscription: P, qid: q0, v: "x" }))._c === 400);
  ok("mark: a stranger cannot mark", (await post({ action: "mark", subscription: sub("stranger"), qid: q0, v: "naa" })).registered === false);
  store.str["prep:" + SYNC] = JSON.stringify({ ["a:" + q1]: { v: "haan", t: 5 } });          // the old shape: a bare marks map
  await post({ action: "mark", subscription: P, qid: q0, v: "naa" });
  rec = JSON.parse(store.str["prep:" + SYNC]);
  ok("mark: an old-shape record is upgraded without losing marks", rec.e["a:" + q1].v === "haan" && rec.e["a:" + q0].v === "naa");

  /* ---- the Android app's pinned card (api/_pin.js) ---- */
  const qa = QS[0], qb = QS[1], qc = QS[2];
  const sameG = QS.filter(x => x.g === qa.g).slice(0, 3);
  const todayIST = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10), yIST = new Date(Date.now() + 5.5 * 3600000 - 86400000).toISOString().slice(0, 10);
  const PC = "pinpinpinpinpinpinpinpinpin1";
  store.str["prep:" + PC] = JSON.stringify({
    e: { ["a:" + qa.id]: { v: "naa", t: 10 }, ["a:" + qb.id]: { v: "naa", t: 5 }, ["a:" + qc.id]: { v: "haan", t: 7 } },
    n: {}, x: { ["p:" + todayIST + ":d1"]: { t: 1, n: 3 }, ["p:" + yIST + ":d1"]: { t: 1, n: 2 }, "j:1": { t: 1, c: "Acme", fu: "2999-01-01", st: "Tech" }, "j:2": { t: 1, c: "Dead", fu: "2020-01-01", st: "Rejected" } } });
  let pn = await call(push, { method: "GET", query: { pin: "1", code: PC } });
  ok("pin: status needs a real sync code", (await call(push, { method: "GET", query: { pin: "1", code: "short" } }))._c === 404 && (await call(push, { method: "GET", query: { pin: "1", code: "x".repeat(30) } }))._c === 404);
  ok("pin: counts (known, practised today, streak)", pn.haan === 1 && pn.naa === 2 && pn.today === 3 && pn.streak === 2 && pn.total === QS.length);
  ok("pin: next question is the 'Nahi aata' one left alone longest", pn.next && pn.next.id === qb.id && pn.next.v === "naa");
  ok("pin: weakest topic listed with its numbers", pn.weak.length >= 1 && pn.weak[0].naa >= 1 && pn.weak[0].total >= 1);
  ok("pin: follow-up is the live job, not the rejected one", pn.follow && pn.follow.c === "Acme" && pn.follow.st === "Tech");
  let pm = await post({ action: "pinmark", code: PC, qid: qb.id, v: "haan" });
  ok("pinmark: marks, and answers with the fresh card (next moves on)", pm.ok === true && pm.status.haan === 2 && pm.status.next.id === qa.id);
  ok("pinmark: wrong code / question / value refused", (await post({ action: "pinmark", code: "x".repeat(30), qid: qa.id, v: "haan" }))._c === 404 && (await post({ action: "pinmark", code: PC, qid: "nosuchid", v: "haan" }))._c === 400 && (await post({ action: "pinmark", code: PC, qid: qa.id, v: "x" }))._c === 400);
  /* ---- Python Academy on the card: a device sends its summary, the furthest-along one is used ---- */
  ok("pin: no python summary yet -> null", (await call(push, { method: "GET", query: { pin: "1", code: PC } })).py === null);
  ok("pypush: needs a real sync code and a sane body", (await post({ action: "pypush", code: "x".repeat(30), device: "abc", py: { d: [1] } }))._c === 404 && (await post({ action: "pypush", code: PC, device: "BAD!", py: { d: [1] } }))._c === 400 && (await post({ action: "pypush", code: PC, device: "abc", py: {} }))._c === 400);
  await post({ action: "pypush", code: PC, device: "dev1", py: { d: [1, 2, 3, 3, 999, "x"], qc: 4, qt: 9, hrs: 3.46, jd: "2999-01-10" } });
  await post({ action: "pypush", code: PC, device: "dev2", py: { d: [], qc: 0, qt: 0, hrs: 0, jd: "2999-01-10" } });          // a fresh device with nothing must not hide real progress
  pn = await call(push, { method: "GET", query: { pin: "1", code: PC } });
  ok("pin: python card from the furthest-along device (3 lessons, junk dropped, next is lesson 4)", pn.py && pn.py.done === 3 && pn.py.total === 100 && pn.py.next.n === 4 && pn.py.hrs === 3.5 && pn.py.qc === 4 && pn.py.days > 0);
  ok("pin: python card names the week, its progress and why the next lesson matters", pn.py.week === "Week 1: Python core" && pn.py.weekTotal === 16 && pn.py.weekDone === 3 && typeof pn.py.next.why === "string" && pn.py.next.why.length > 10);

  console.log(bad ? "\n" + bad + " check(s) FAILED" : "\nOK — all notification checks passed");
  process.exit(bad ? 1 : 0);
};
run().catch(e => { console.error(e); process.exit(1); });
