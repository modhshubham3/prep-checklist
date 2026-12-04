#!/usr/bin/env node
/* Records py/walkthrough.html (the project replay, #v=1 = autoplay without controls) to py/videos/walkthrough.mp4 with Playwright + ffmpeg.
   Usage: node tools/record-py-walkthrough.js        (regenerate the page first: python3 tools/py-walkthrough/build.py) */
const fs = require("fs"), path = require("path"), os = require("os");
const { execFileSync } = require("child_process");
const { chromium } = require("playwright");
const root = path.join(__dirname, "..");
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pywt-"));
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: tmp, size: { width: 1280, height: 720 } } });
  const p = await ctx.newPage();
  await p.goto("file://" + path.join(root, "py", "walkthrough.html") + "#v=1");
  await p.reload();
  await p.waitForFunction(() => window.__done === true, null, { timeout: 180000, polling: 500 });
  await p.waitForTimeout(1800);
  const src = await p.video().path();
  await ctx.close(); await b.close();
  const dst = path.join(root, "py", "videos", "walkthrough.mp4");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", src, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "30", "-preset", "veryfast", "-movflags", "+faststart", dst]);
  console.log("wrote " + dst + " (" + Math.round(fs.statSync(dst).size / 1024) + " KB)");
})();
