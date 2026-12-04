#!/usr/bin/env node
/* Records each animated explainer of the Python tab as an mp4 (py/videos/<id>.mp4): opens py/academy.html#v=<id> (the explainer
   alone, autoplaying), records the page with Playwright, converts with ffmpeg (H.264). Needs playwright and ffmpeg.
   Usage: node tools/record-py-videos.js [id ...]     (no ids = all)    then:  node tools/build-py.js   (adds the download links)
   The mp4 files are committed, so this only has to run when a visual changes. */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { chromium } = require("playwright");

const root = path.join(__dirname, "..");
const outDir = path.join(root, "py", "videos");
const tmp = fs.mkdtempSync(path.join(require("os").tmpdir(), "pyvid-"));
const visuals = JSON.parse(fs.readFileSync(path.join(root, "content", "py-visuals.json"), "utf8"));
const want = process.argv.slice(2);
const list = visuals.filter(v => !want.length || want.includes(v.id));
fs.mkdirSync(outDir, { recursive: true });

async function record(browser, v) {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 600 }, recordVideo: { dir: tmp, size: { width: 800, height: 600 } } });
  const page = await ctx.newPage();
  await page.goto("file://" + path.join(root, "py", "academy.html") + "#v=" + v.id);
  await page.reload();                                                   // hash set before load: make sure video mode starts clean
  await page.waitForTimeout(800 + v.steps.length * (v.ms || 2600) + 2200);   // autoplay starts at 800 ms; hold the last frame
  const src = await page.video().path();
  await ctx.close();                                                     // flushes the webm
  const dst = path.join(outDir, v.id + ".mp4");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", src, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "30", "-preset", "veryfast", "-movflags", "+faststart", "-an", dst]);
  fs.unlinkSync(src);
  return dst;
}

(async () => {
  const browser = await chromium.launch();
  const par = +process.env.PARALLEL || 4;
  for (let i = 0; i < list.length; i += par) {                           // a few at a time: the recordings run in real time
    const done = await Promise.all(list.slice(i, i + par).map(v => record(browser, v)));
    done.forEach(f => console.log("wrote " + path.relative(root, f) + " (" + Math.round(fs.statSync(f).size / 1024) + " KB)"));
  }
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
})().catch(e => { console.error(e); process.exit(1); });
