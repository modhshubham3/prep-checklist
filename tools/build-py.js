#!/usr/bin/env node
/* Builds py/academy.html (the Python Academy tab) from content/py-lessons/*.json + py/academy-template.html.
   Usage: node tools/build-py.js
   Every lesson is validated first; an invalid lesson is reported and the build fails, so a broken file never ships.
   Lesson shape (see the keys below): n, week 1-7, title, minutes, why, explain[], code, runnable, output, exercise{task,hint,solution},
   quiz[3] of {q, options[4], answer 0-3, why}, takeaway. */
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const dir = path.join(root, "content", "py-lessons");
const tplFile = path.join(root, "py", "academy-template.html");
const outFile = path.join(root, "py", "academy.html");
const KEYS = ["n", "week", "title", "minutes", "why", "explain", "code", "runnable", "output", "exercise", "quiz", "takeaway"];
const TOTAL = 100;

const lessons = [], bad = [];
for (const f of fs.readdirSync(dir).filter(x => x.endsWith(".json")).sort()) {
  try {
    const d = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    const miss = KEYS.filter(k => !(k in d));
    if (miss.length) throw new Error("missing keys: " + miss.join(", "));
    if (!Number.isInteger(d.n) || d.n < 1 || d.n > TOTAL) throw new Error("bad n");
    if (!Number.isInteger(d.week) || d.week < 1 || d.week > 7) throw new Error("bad week");
    const wk = d.n <= 16 ? 1 : d.n <= 30 ? 2 : d.n <= 46 ? 3 : d.n <= 62 ? 4 : d.n <= 76 ? 5 : d.n <= 88 ? 6 : 7;   // curriculum ranges
    if (d.week !== wk) throw new Error("week " + d.week + " does not match lesson " + d.n + " (expected " + wk + ")");
    if (!Array.isArray(d.explain) || !d.explain.length) throw new Error("explain must be a non-empty array");
    if (!d.exercise || !["task", "hint", "solution"].every(k => typeof d.exercise[k] === "string")) throw new Error("bad exercise");
    if (!Array.isArray(d.quiz) || d.quiz.length !== 3) throw new Error("quiz must have 3 questions");
    for (const q of d.quiz) {
      if (!Array.isArray(q.options) || q.options.length !== 4) throw new Error("quiz question needs 4 options");
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) throw new Error("quiz answer must be 0-3");
    }
    d.runnable = !!d.runnable;
    lessons.push(d);
  } catch (e) { bad.push(f + ": " + e.message); }
}
lessons.sort((a, b) => a.n - b.n);

// "C# / Angular se Python" reference (content/py-bridge.json): sections of { cs, py, note, run, out? } rows
const bridge = JSON.parse(fs.readFileSync(path.join(root, "content", "py-bridge.json"), "utf8"));
const readJson = (f, dflt) => { try { return JSON.parse(fs.readFileSync(path.join(root, "content", f), "utf8")); } catch (e) { return dflt; } };

// Animated explainers (content/py-visuals.json): { id, lesson, title, w, h, items[], steps[{cap, set}] }; a video, when py/videos/<id>.mp4 exists
const visuals = readJson("py-visuals.json", []);
visuals.forEach(v => {
  const ids = (v.items || []).map(i => i.id);
  if (!v.id || !Number.isInteger(v.lesson) || !v.w || !v.h || !ids.length || !Array.isArray(v.steps) || !v.steps.length) { bad.push("py-visuals.json: bad visual " + v.id); return; }
  if (new Set(ids).size !== ids.length) bad.push("py-visuals.json: duplicate item id in " + v.id);
  v.steps.forEach((s, k) => {
    if (typeof s.cap !== "string" || !s.cap) bad.push("py-visuals.json: " + v.id + " step " + k + " has no caption");
    Object.keys(s.set || {}).forEach(id => { if (!ids.includes(id)) bad.push("py-visuals.json: " + v.id + " step " + k + " sets unknown item " + id); });
  });
  if (fs.existsSync(path.join(root, "py", "videos", v.id + ".mp4"))) v.video = "videos/" + v.id + ".mp4";
});

// Per-lesson enrichment (content/py-enrich.json): { "<n>": { eli5, deep, job } }, shown in the lesson under "Samjho"
const enrich = readJson("py-enrich.json", {});
Object.keys(enrich).forEach(n => {
  const e = enrich[n];
  if (!seen0(n) || !["eli5", "deep", "job"].every(k => typeof e[k] === "string" && e[k].length >= 20)) bad.push("py-enrich.json: bad entry " + n);
});
if (Object.keys(enrich).length !== TOTAL) bad.push("py-enrich.json must have an entry for each of the " + TOTAL + " lessons (has " + Object.keys(enrich).length + ")");
function seen0(n) { return Number.isInteger(+n) && +n >= 1 && +n <= TOTAL; }
bridge.forEach((sec, i) => {
  if (typeof sec.title !== "string" || !Array.isArray(sec.rows) || !sec.rows.length) bad.push("py-bridge.json: bad section " + i);
  (sec.rows || []).forEach((r, j) => {
    if (!["cs", "py", "note"].every(k => typeof r[k] === "string") || typeof r.run !== "boolean") bad.push("py-bridge.json: bad row " + i + "." + j);
    else if (r.run && typeof r.out !== "string") bad.push("py-bridge.json: row " + i + "." + j + " is marked as run but has no output");
  });
});
const seen = new Set();
for (const l of lessons) { if (seen.has(l.n)) bad.push("duplicate lesson number " + l.n); seen.add(l.n); }

// "</" inside the JSON would end the <script> block early; "\/" is the same string in JSON.
const data = JSON.stringify(lessons).replace(/</g, "\\u003c");
const tpl = fs.readFileSync(tplFile, "utf8");
if (["__DATA__", "__BRIDGE__", "__VISUALS__", "__ENRICH__"].some(k => tpl.split(k).length !== 2)) { console.error("template must contain __DATA__, __BRIDGE__, __VISUALS__ and __ENRICH__ exactly once"); process.exit(1); }
const embed = o => JSON.stringify(o).replace(/</g, "\\u003c");
fs.writeFileSync(outFile, tpl.replace("__DATA__", () => data).replace("__BRIDGE__", () => embed(bridge)).replace("__VISUALS__", () => embed(visuals)).replace("__ENRICH__", () => embed(enrich)));
// the lesson index the Android app's pinned card needs on the server (next lesson = first one not done): n, title, minutes, week, the first sentence of why
fs.writeFileSync(path.join(root, "api", "_pylessons.json"), JSON.stringify(lessons.map(l => [l.n, l.title, l.minutes, l.week, String(l.why || "").split(/(?<=[.!?])\s/)[0].slice(0, 150)])));

const missing = [];
for (let n = 1; n <= TOTAL; n++) if (!seen.has(n)) missing.push(n);
["csharp-to-python", "roadmap", "pipeline"].forEach(n => { if (!fs.existsSync(path.join(root, "py", "posters", n + ".png"))) bad.push("py/posters/" + n + ".png is missing (node tools/make-py-posters.js)"); });
console.log("visuals: " + visuals.length + " (" + visuals.filter(v => v.video).length + " with video), enrichment: " + Object.keys(enrich).length + "/" + TOTAL);
console.log("bridge: " + bridge.length + " sections, " + bridge.reduce((n, s) => n + s.rows.length, 0) + " rows");
console.log("built " + lessons.length + "/" + TOTAL + " lessons -> py/academy.html (" + Math.round(fs.statSync(outFile).size / 1024) + " KB)");
if (missing.length) console.log("not written yet: " + missing.join(", "));
if (bad.length) { console.error("INVALID:\n  " + bad.join("\n  ")); process.exit(1); }
