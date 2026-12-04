#!/usr/bin/env node
/* Draws the three posters of the Python tab as PNG images (py/posters/*.png, 1080x1350, shareable):
     csharp-to-python.png  C# / LINQ / xUnit next to the Python way
     roadmap.png           the 7 weeks, with lesson counts and what each week unlocks (read from content/py-lessons)
     pipeline.png          the grocery pipeline: fetch, checkpoint, validate, pandas, report, plus the performance matrix
   Usage: node tools/make-py-posters.js    (needs playwright; the PNGs are committed) */
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const root = path.join(__dirname, "..");
const outDir = path.join(root, "py", "posters");
fs.mkdirSync(outDir, { recursive: true });
const lessons = fs.readdirSync(path.join(root, "content", "py-lessons")).filter(f => f.endsWith(".json")).map(f => JSON.parse(fs.readFileSync(path.join(root, "content", "py-lessons", f), "utf8")));
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const CSS = `*{box-sizing:border-box}body{margin:0;width:1080px;height:1350px;background:#fbf7ef;color:#1b1f27;font:28px/1.35 "Inter","Segoe UI",system-ui,sans-serif;padding:56px 60px}
h1{font-size:60px;line-height:1.05;margin:0 0 8px;letter-spacing:-.02em}.sub{font-size:27px;color:#5a6270;margin:0 0 30px}
.mono{font-family:"JetBrains Mono","SFMono-Regular",Consolas,monospace}.foot{position:absolute;left:60px;right:60px;bottom:40px;font-size:22px;color:#7a8190;display:flex;justify-content:space-between}
.tag{display:inline-block;background:#1b1f27;color:#fff;border-radius:999px;padding:4px 16px;font-size:22px;margin-bottom:14px}`;
const page = body => `<!doctype html><meta charset="utf-8"><style>${CSS}</style>${body}`;

/* ---- 1. C# -> Python ---- */
const MAP = [
  ["var x = 5;", "x = 5", "type likhna zaroori nahi"],
  ["null  /  x == null", "None  /  x is None", "`is None`, == nahi"],
  ["$\"Hi {name}\"", "f\"Hi {name}\"", "f-string"],
  ["a ? b : c", "b if a else c", "ternary"],
  ["&&   ||   !", "and   or   not", ""],
  ["List<int>  .Count", "list   len(xs)", "negative index xs[-1]"],
  ["Dictionary  TryGetValue", "dict   d.get(k, default)", "d[k] -> KeyError"],
  ["xs.Where().Select().ToList()", "[f(x) for x in xs if c(x)]", "LINQ = comprehension"],
  ["foreach (var x in xs)", "for x in xs:", "index chahiye: enumerate"],
  ["try / catch / finally", "try / except / finally", "throw -> raise"],
  ["using var f = ...", "with open(p) as f:", "band khud hota hai"],
  ["record Person(string Name)", "@dataclass class Person", "pydantic: validate bhi"],
  ["decimal price = 10.5m", "Decimal(\"10.5\")", "paise: float nahi"],
  ["NuGet / .csproj", "pip, uv / pyproject.toml", "har project ka .venv"],
  ["xUnit [Fact] / [Theory]", "pytest: def test_x(): assert", "parametrize"],
];
const poster1 = page(`<div class="tag">.NET + Angular se aa rahe ho</div><h1>C# se Python<br>ek page mein</h1><p class="sub">Programming tumhe aati hai. Bas ye tareeke badalte hain.</p>
<table style="width:100%;border-collapse:collapse;font-size:23px"><tr style="color:#5a6270;font-size:20px;text-align:left"><th style="padding:6px 0">C#</th><th>Python</th><th>dhyan</th></tr>
${MAP.map(([c, p, n]) => `<tr style="border-top:2px solid #e6dfd0"><td class="mono" style="padding:8px 10px 8px 0;color:#7a5c00;width:36%">${esc(c)}</td><td class="mono" style="color:#0b5cd6;width:40%;font-weight:600">${esc(p)}</td><td style="font-size:19px;color:#5a6270">${esc(n)}</td></tr>`).join("")}</table>
<div class="foot"><span>Python tab: C# se Python (46 rows, search ke saath)</span><span>prep.</span></div>`);

/* ---- 2. roadmap ---- */
const WEEKS = [
  ["Python core", "Script padhna aur likhna", "#0b5cd6"], ["APIs", "Finance aur grocery API se data, retry, resume", "#c77a00"],
  ["pandas aur data", "7 saal ka data: profit, margin, validation", "#1a9d5a"], ["logging, metrics, pytest", "Performance matrix aur bharosemand code", "#7b3fc4"],
  ["Git aur Docker", "Server par chalane aur review hone layak", "#0b5cd6"], ["LLM", "Transactions classify, safe tareeke se", "#c77a00"],
  ["Job-ready", "Handover, runbook, interview, joining", "#1a9d5a"],
];
const byWeek = w => lessons.filter(l => l.week === w + 1);
const hours = Math.round(lessons.reduce((a, l) => a + l.minutes, 0) / 60);
const poster2 = page(`<div class="tag">${lessons.length} lessons · ~${hours} ghante</div><h1>7 hafte ka roadmap</h1><p class="sub">Har hafte ke baad tum job ka ek hissa kar sakte ho.</p>
${WEEKS.map(([t, g, c], i) => { const ls = byWeek(i).sort((a, b) => a.n - b.n); return `<div style="display:flex;gap:22px;align-items:center;border-left:10px solid ${c};background:#fff;border-radius:0 18px 18px 0;padding:9px 20px;margin-bottom:10px">
<div style="font-size:46px;font-weight:800;color:${c};width:62px">${i + 1}</div><div style="flex:1"><div style="font-size:31px;font-weight:700">${esc(t)} <span style="font-size:22px;color:#5a6270;font-weight:500">· ${ls.length} lessons</span></div>
<div style="font-size:23px;color:#1b1f27">${esc(g)}</div><div style="font-size:18px;color:#7a8190;margin-top:1px">${esc(ls.slice(0, 3).map(l => l.title.split(":")[0]).join("  ·  "))}</div></div></div>`; }).join("")}
<div class="foot"><span>Hafte ka kaam: lesson padho, code chalao, exercise khud karo</span><span>prep.</span></div>`);

/* ---- 3. pipeline (inline SVG: the mechanism, arrows labelled) ---- */
const box = (x, y, w, h, t, s, c) => `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="${c}22" stroke="${c}" stroke-width="3"/><text x="${x + w / 2}" y="${y + h / 2 - (s ? 4 : -9)}" text-anchor="middle" font-size="${t.length > 11 ? 24 : 28}" font-weight="700" fill="#1b1f27">${esc(t)}</text>${s ? `<text x="${x + w / 2}" y="${y + h / 2 + 28}" text-anchor="middle" font-size="${s.length > 16 ? 18 : 20}" fill="#5a6270">${esc(s)}</text>` : ""}</g>`;
const arrow = (x1, y1, x2, y2, t, c = "#5a6270", dx = 0, dy = -10) => { const a = Math.atan2(y2 - y1, x2 - x1), bx = x2 - Math.cos(a) * 16, by = y2 - Math.sin(a) * 16; return `<g><line x1="${x1}" y1="${y1}" x2="${bx}" y2="${by}" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/><polygon points="${x2},${y2} ${bx - Math.sin(a) * 9},${by + Math.cos(a) * 9} ${bx + Math.sin(a) * 9},${by - Math.cos(a) * 9}" fill="${c}"/>${t ? `<text x="${(x1 + x2) / 2 + dx}" y="${(y1 + y2) / 2 + dy}" text-anchor="middle" font-size="20" fill="${c}">${esc(t)}</text>` : ""}</g>`; };
const poster3 = page(`<div class="tag">Grocery job ka naksha</div><h1>7 saal ka data,<br>bina toote</h1><p class="sub">Har pada alag, har pade ke baad nishaan, galat data par report nahi.</p>
<svg viewBox="0 0 960 800" width="960" height="800" role="img" aria-label="Pipeline: API, fetch with retry, raw files as checkpoints, validate, pandas, report; events go to SQLite and become the performance matrix">
${box(10, 30, 160, 96, "API", "2015 se 2021", "#5a6270")}${box(250, 30, 190, 96, "fetch", "saal ba saal", "#0b5cd6")}${box(500, 30, 190, 96, "raw/2015.json", "checkpoint", "#c77a00")}
${arrow(170, 78, 250, 78, "GET", "#0b5cd6", 0, -12)}${arrow(440, 78, 500, 78, "save", "#c77a00", 0, -12)}
${box(250, 190, 190, 96, "retry", "503/429: ruko, double", "#c77a00")}${arrow(345, 126, 345, 190, "fail", "#d03b3b", 26, 0)}${arrow(440, 226, 520, 126, "dobara", "#c77a00", 14, 34)}
${box(500, 250, 190, 96, "validate", "rows, totals", "#0b5cd6")}${arrow(595, 126, 595, 250, "file hai: skip", "#5a6270", 78, 18)}
${box(500, 410, 190, 96, "pandas", "profit, margin", "#1a9d5a")}${arrow(595, 346, 595, 410, "theek", "#1a9d5a", 34, 0)}
${box(770, 250, 180, 96, "RUKO", "report nahi banegi", "#d03b3b")}${arrow(690, 298, 770, 298, "galat", "#d03b3b", 0, -12)}
${box(500, 570, 190, 96, "report", "margin, top 5", "#1a9d5a")}${arrow(595, 506, 595, 570, "", "#1a9d5a")}
${box(10, 410, 190, 96, "events", "kisne, kab, sahi?", "#7b3fc4")}${box(10, 570, 170, 96, "SQLite", "tasks table", "#7b3fc4")}${box(250, 570, 190, 96, "matrix", "median, p90", "#7b3fc4")}
${arrow(105, 506, 105, 570, "insert", "#7b3fc4", 38, 0)}${arrow(180, 618, 250, 618, "SQL", "#7b3fc4", 0, -12)}
<text x="480" y="740" text-anchor="middle" font-size="22" fill="#5a6270">Toote to wahin se resume: jin saalon ki file maujood hai wo dobara nahi kheenchi jaati.</text></svg>
<div class="foot"><span>Lessons 24, 26, 28, 29, 37, 46, 52, 89</span><span>prep.</span></div>`);

(async () => {
  const browser = await chromium.launch();
  for (const [name, html] of [["csharp-to-python", poster1], ["roadmap", poster2], ["pipeline", poster3]]) {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
    await page.setContent(html);
    await page.screenshot({ path: path.join(outDir, name + ".png") });
    await page.close();
    console.log("wrote py/posters/" + name + ".png (" + Math.round(fs.statSync(path.join(outDir, name + ".png")).size / 1024) + " KB)");
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
