// What the Alerts screen controls, kept in Redis (a leading underscore keeps Vercel from exposing this as a route):
//   notif_settings  one JSON object: { on, every, quizEvery, quietFrom, quietTo, snoozeUntil }   (IST hours; snoozeUntil is epoch ms, 0 = none)
//   notif_log       the last LOG_MAX send attempts, newest first
//   pushmeta        per phone: { added, seen, label }  (the subscription itself lives in "pushsubs")
const { redis } = require("./_redis");

const SETTINGS_KEY = "notif_settings", LOG_KEY = "notif_log", META_KEY = "pushmeta", LOG_MAX = 50;
const EVERY = [1, 2, 3, 4, 6, 12];     // hours between notifications
const QUIZ = [0, 2, 3, 4, 6];          // a quiz instead of a question when the hour is a multiple of this (0 = never)

const int = (v, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : d; };
const isHour = n => Number.isInteger(n) && n >= 0 && n <= 23;
// QUIET_FROM / QUIET_TO env vars still set the starting values
const defaults = () => ({ on: true, every: 1, quizEvery: 4, quietFrom: int(process.env.QUIET_FROM, 23), quietTo: int(process.env.QUIET_TO, 7), snoozeUntil: 0 });

// Only known keys with allowed values get through; everything else is ignored.
function clean(raw, base) {
  const out = Object.assign({}, base), r = raw && typeof raw === "object" ? raw : {};
  if (typeof r.on === "boolean") out.on = r.on;
  if (EVERY.includes(r.every)) out.every = r.every;
  if (QUIZ.includes(r.quizEvery)) out.quizEvery = r.quizEvery;
  if (isHour(r.quietFrom)) out.quietFrom = r.quietFrom;
  if (isHour(r.quietTo)) out.quietTo = r.quietTo;
  // a pause of a few hours (the "1 ghanta chup" button): 0 clears it; nothing further than half a day ahead is accepted
  if (Number.isFinite(r.snoozeUntil) && r.snoozeUntil >= 0 && r.snoozeUntil <= Date.now() + 13 * 3600 * 1000) out.snoozeUntil = Math.floor(r.snoozeUntil);
  return out;
}
async function getSettings() {
  try { const raw = await redis(["GET", SETTINGS_KEY]); return clean(raw ? JSON.parse(raw) : {}, defaults()); }
  catch (e) { return defaults(); }
}
async function saveSettings(patch) {
  const next = clean(patch, await getSettings());
  await redis(["SET", SETTINGS_KEY, JSON.stringify(next)]);
  return next;
}

/* ---- IST schedule ---- */
const HOUR = 3600 * 1000, IST = 5.5 * HOUR;
const istHour = ms => new Date(ms + IST).getUTCHours();
// quietFrom > quietTo wraps midnight (23 to 7); equal means no quiet hours
const isQuiet = (h, s) => (s.quietFrom > s.quietTo ? (h >= s.quietFrom || h < s.quietTo) : (h >= s.quietFrom && h < s.quietTo));
const due = (h, s) => s.on && !isQuiet(h, s) && h % s.every === 0;
const isSnoozed = (s, now) => (s.snoozeUntil || 0) > now;
// Start of the next IST hour at which a notification is due (epoch ms), or null when paused. A snooze moves the start to its end.
function nextAt(now, s) {
  if (!s.on) return null;
  let t = (Math.floor((Math.max(now, s.snoozeUntil || 0) + IST) / HOUR) + 1) * HOUR - IST;
  for (let i = 0; i < 48; i++, t += HOUR) if (due(istHour(t), s)) return t;
  return null;
}

/* ---- send history ---- */
async function logSend(entry) {
  try { await redis(["LPUSH", LOG_KEY, JSON.stringify(entry)]); await redis(["LTRIM", LOG_KEY, 0, LOG_MAX - 1]); } catch (e) {}
}
async function readLog(n) {
  const rows = (await redis(["LRANGE", LOG_KEY, 0, n - 1])) || [];
  return rows.map(r => { try { return JSON.parse(r); } catch (e) { return null; } }).filter(Boolean);
}
const clearLog = () => redis(["DEL", LOG_KEY]);

/* ---- per-phone info ---- */
function labelOf(endpoint) {
  let h = ""; try { h = new URL(endpoint).host; } catch (e) {}
  return /apple/.test(h) ? "iPhone / Safari" : /mozilla/.test(h) ? "Firefox" : /fcm|googleapis/.test(h) ? "Android / Chrome" : /windows/.test(h) ? "Edge / Windows" : (h || "device");
}
async function touchDevice(key, endpoint) {
  let m = {}; try { const old = await redis(["HGET", META_KEY, key]); m = old ? JSON.parse(old) : {}; } catch (e) {}
  await redis(["HSET", META_KEY, key, JSON.stringify({ added: m.added || Date.now(), seen: Date.now(), label: labelOf(endpoint) })]);
}
const dropDevice = key => redis(["HDEL", META_KEY, key]);
async function deviceMeta() {
  const flat = (await redis(["HGETALL", META_KEY])) || [];
  const arr = Array.isArray(flat) ? flat : Object.entries(flat).flat();
  const out = {};
  for (let i = 0; i < arr.length; i += 2) { try { out[arr[i]] = JSON.parse(arr[i + 1]); } catch (e) {} }
  return out;
}

module.exports = { EVERY, QUIZ, defaults, clean, getSettings, saveSettings, istHour, isQuiet, isSnoozed, due, nextAt, logSend, readLog, clearLog, labelOf, touchDevice, dropDevice, deviceMeta };
