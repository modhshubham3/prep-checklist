# Learning platform + interview prep

Home (`#/home`) leads to five areas: **Seekho** (animated lessons, predict-first), **Code Lab** (write JavaScript in the
browser, tests run in a Web Worker, approach-first and a hint ladder), **Logic Gym** (daily problem, dry-run, approach
drills), **Decision Lab** (pick an option and write your reason before seeing the expert's), and **Interview Prep**
(everything below, the original app, unchanged).

Content lives in `js/lab-data.js` (`window.LAB`), `js/learn-data.js` (`LEARN`), `js/decide-data.js` (`DECIDE`).
After editing run `node tools/check-lab.js` — it runs every reference solution against its tests and checks lesson
frames, predict answers and scenario fields. Progress is stored in `localStorage` (`prep-platform-v1`; no cross-device
sync yet). `api/tutor.js` gives optional AI hints (same keys as the judge) and never returns the solution.

## Notifications (bell opens `#/alerts`)

One question every hour and a 2-question quiz every 4th hour, even with the app closed (Web Push). The **Alerts**
screen is the control center: a plain status sentence (why it will or will not arrive, with the button that fixes it),
devices / last sent / next due, pause, how often, quiz cadence, quiet hours, this phone's test and off buttons,
the other phones (remove) and a history of the last sends.

| Part | File | Does |
|---|---|---|
| Sender | `.github/workflows/notify.yml` | calls `/api/cron` every 10 minutes (GitHub's scheduler is best-effort); the run turns red when no phone received the push |
| Cron | `api/cron.js` | obeys the settings, sends at most once per IST hour (`cron_slot:<hour>` in Redis), logs every attempt |
| Settings, log, phone info | `api/_notif.js` | `notif_settings`, `notif_log`, `pushmeta` in Redis; allowed values only |
| Push + control API | `api/push.js`, `api/_push.js` | subscribe / test / `status` `settings` `remove` `clear-log`; only a registered phone may read or change anything (no login: its own subscription endpoint is the key) |
| Subscription code | `js/push-client.js` | `window.prepPush`: enable, disable, test, register |
| Screen | `js/alerts.js` | the control center |
| Bell, deep links | `js/notify.js` | bell opens the screen; `/?q=` and `/?quiz=` links; re-registers this phone on every open |
| Service worker | `sw.js` | shows the push, opens the tapped card, re-subscribes on `pushsubscriptionchange` |

**Buttons on the notification** (they work without opening the app): a question has *Aata hai* / *Nahi aata*, which mark it in the
synced progress (`api/push.js` action `mark`, merged into `prep:<sync>` by the app's own newest-timestamp-wins rule, notes and records
kept; with no sync code the button opens the card instead). A quiz has *Quiz kholo* / *1 ghanta chup*. The Alerts screen has the same
pause ("Abhi ke liye chup": 1, 3 or 6 hours; `snoozeUntil` in `notif_settings`).

**The timer is the weak point.** GitHub Actions' `schedule` is best-effort: the old hourly one ran only about 2 to 3 times a day (5 to 12 hour
gaps in the workflow's own run list), and every hour it misses is a notification lost. The 10-minute schedule is newer and may do better; the
Alerts screen shows when the timer last ran, so you can see. To not depend on it, the real timer should be an outside pinger on `https://<your-site>/api/cron?tick=1` every 10 minutes: cron-job.org, UptimeRobot, or a Google Apps
Script trigger. That URL needs no secret. A tick only asks "send what is due": it can never force or pick a kind (that needs the secret), the
once-per-IST-hour claim stops a second send in the same hour, and at most one real run happens per 45 seconds. The Alerts screen has a
**Server ka timer** card: when the timer last ran (`tickat`), green / amber / red, and the link with the steps. Keep the GitHub workflow as a backup.

`node tools/check-notif.js` checks the server logic with a fake Redis and fake web-push (no keys or phone needed).
Env: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, Redis (see above), `CRON_SECRET`; `QUIET_FROM` / `QUIET_TO` only set the
starting quiet hours. Repo secrets for the workflow: `APP_URL`, `CRON_SECRET`.

## Python Academy (tab "Python", `#/py`, Alt+6)

A 100-lesson Python path (7 weeks: core, APIs, pandas, logging/metrics/pytest, Git/Docker, LLM, job-ready) with
runnable code, an exercise and a 3-question quiz per lesson, plus a joining checklist and a study-hours log.
Lessons live in `content/py-lessons/NN.json`; the page `py/academy.html` is built from them and
`py/academy-template.html`:

```
node tools/build-py.js
```

The build validates every lesson (keys, 3 quiz questions with 4 options, answer 0-3) and fails on a bad one;
commit the JSON and the built page. The page also has **C# se Python** (`content/py-bridge.json`: 46 side-by-side rows for a .NET / Angular developer, built in by the same script;
Python snippets are run when the file is written, C# / TypeScript ones are text only) and a **Level check** (placement test).
Each lesson also has three short boxes (`content/py-enrich.json`: simple explanation, what happens under the hood, an example from the
grocery / finance job; the build requires all 100), and every lesson has an **animated explainer** (`content/py-visuals.json`: 20 hand-placed ones, 81 made from three templates, flow / compare / trace; regenerate with `python3 tools/py-visuals/build.py`): a data-driven
SVG player (boxes, text, arrows; each step sets a few properties and CSS transitions animate it; respects reduced motion). Each explainer
is also an mp4 in `py/videos/` (`node tools/record-py-videos.js`, needs playwright and ffmpeg) and the page links it for download.
Three shareable posters (`py/posters/*.png`) are drawn by `node tools/make-py-posters.js`. Order after editing a visual: `record-py-videos`, then `build-py`.

**Lesson data integrity.** Every lesson marked `runnable` has its `output` produced by really running its `code` (checked by re-running all of them; none may differ). Lessons whose code cannot run in the browser (`browser: false`, e.g. tenacity, pytest) show real output as comments and no Run button. Comparisons use C# / ASP.NET / Angular, not JavaScript.

**Project walkthrough.** `py/project/` is the runnable 7-year grocery pipeline (plus performance matrix and finance API scripts; its code comments are still JS-flavoured). `python3 tools/py-walkthrough/build.py` really runs it (`python -m grocery_pipeline.run_pipeline`, `pytest -q`), cuts the code excerpts out of the source with `ast`, and writes `py/walkthrough.html`; `node tools/record-py-walkthrough.js` records `py/videos/walkthrough.mp4`.
The tab shows the page in an iframe (`js/py.js`), so it keeps its own progress
(`localStorage` key `python-academy-v1`, not synced across devices; use its Export backup). The "Run" button loads
Pyodide from the jsDelivr CDN on first use, so it needs internet; lessons marked "sirf padho" are not runnable there
(Docker, GitHub Actions, real LLM or SSH snippets).

# Interview prep checklist

C#, ASP.NET Core, Angular and PostgreSQL topics with a three-state checklist
(haan / thoda / naa) and two searchable cheatsheets. Progress is saved in the
browser's `localStorage`.

Plain static site — no framework, no build step.

## Run locally

Open `index.html` in a browser, or serve the folder with any static server:

```
npx serve .
```

## Editing content

**Answers** (the main page) are written in markdown under `content/answers/`,
one file per topic, read in filename order. After editing, rebuild:

```
node tools/build-answers.js
```

That regenerates `js/answers.js` — commit both. The markdown format (tables,
bullets, code blocks, `? practice prompt`, `! interview trap`, `> memory hook`) is described at the
top of `tools/build-answers.js`. The build fails on a question with no answer
or a duplicated question.

Give a question a `? ...` line when its title is just a term ("CLR") — practice
mode shows that line instead, phrased the way an interviewer would ask.

The **checklist** (`DATA`) and **Cheatsheet 1** (`CHEAT`) are still plain
arrays in `js/data.js`.

Progress is keyed by the **text** of each item, so reordering is safe. Editing
an item's text (the question, term or topic) starts its tick fresh; editing
only an answer keeps it.

## Sync between devices

`api/progress.js` is a Vercel function that stores progress in Redis.
No accounts: one device creates a random sync code, other devices enter it.
Marks, notes and user records (interview diary entries, own questions, daily
practice counts) merge per item by timestamp; a clear or delete wins over an
older copy. Record shapes are documented in `api/progress.js`.

Needs a Redis store connected to the Vercel project (Storage). Either works:
- Redis Cloud (`REDIS_URL`, a redis:// connection string) — uses the `redis` package in package.json
- Upstash (`KV_REST_API_URL`/`KV_REST_API_TOKEN` or `UPSTASH_REDIS_REST_*`) — plain REST, preferred if both are set
Without it the site still works, and the Sync panel says storage is missing.

## Answer judge (practice mode)

Practice answers (typed, or spoken via the browser's speech recognition) are
graded by `api/judge.js`: Claude compares the answer with the card's notes and
returns a score, right/partial/wrong, what was covered and missed, mistakes,
feedback and a model answer. Mock interview mode asks 8 mixed questions and
ends with a hire / next round / not selected verdict from the scores.

Setup — add one key to the Vercel project's environment variables and redeploy:
- `GEMINI_API_KEY` (free tier from Google AI Studio; Google may use free-tier
  content to improve its products). Model: `GEMINI_MODEL`, default
  `gemini-3.8-flash`.
- or `ANTHROPIC_API_KEY` (paid). Model: `JUDGE_MODEL`, default `claude-opus-5`.
With both set, Claude is used unless `JUDGE_PROVIDER=gemini`. Limits:
`JUDGE_PER_HOUR` (per IP, default 60) and `JUDGE_PER_DAY` (site-wide, default
400), kept in the sync Redis. Without a key the page falls back to a rough
keyword check and says so; "AI app ke liye copy" puts a grading prompt on the
clipboard for any chat app.

## PDF of all answers

```
node tools/print.js out/answers.html
chrome --headless=new --no-pdf-header-footer --user-data-dir=out/profile --print-to-pdf=out/answers.pdf out/answers.html
```

Every card in full (written order, tables, code, trap, hook) grouped with a
clickable index, plus the cheatsheet as an appendix. Diagrams are left out.
`--user-data-dir` keeps it from handing off to an already-open Chrome.

The full PDF is ~9.5 MB — too big for uploads capped near 11 MB once
encoded. `node tools/print.js out/part1.html 1/3` (then `2/3`, `3/3`) splits
it at group boundaries into ~3 MB parts; numbering continues across parts and
the cheatsheet goes in the last one.

## Deploy

Hosted on Vercel as a static site: import the repo, framework preset
**Other**, no build command, output directory = repo root.

`robots.txt` and a `noindex` meta tag keep it out of search results. Remove
both if it should be findable.

## Android app (pinned card)

`android-app/` is a thin Capacitor shell around the site (it loads the live site, so every web change reaches it at once) plus what a web
page cannot do: a **notification that stays pinned**. It shows today's practice against a target (5), how much is known, the question to
revise next ("Nahi aata" first, then "Thoda", then never marked), the two weakest topics, the streak and the next follow-up, with buttons
*Aata hai* / *Nahi aata* that mark the question without opening the app.

| Part | File | Does |
|---|---|---|
| Card data | `api/_pin.js` | computes it from `prep:<sync code>` and the question list; the sync code is the key |
| Endpoints | `api/push.js` | `GET ?pin=1&code=` (status), `POST {action:"pinmark", code, qid, v}` (mark, answers with the fresh card) |
| Page side | `js/native.js`, `js/alerts.js` | the Alerts screen shows the card's switch inside the app, a download link in a browser; `native.js` keeps the card on the right sync code and offers in-app updates |
| Service | `android-app/.../PinService.java` | foreground service, redraws every 5 minutes and on every button; swiped away on Android 14 it comes back |
| Build | `.github/workflows/apk.yml` | builds on every change under `android-app/`, publishes `PrepChecklist.apk` + `apk.json` (build number, sha256) on the site |

Install once from `/PrepChecklist.apk`, then put the sync code in the app (Me, Sync) and press *Chalu karo* in Alerts. After that the app offers
every new build itself (apk.json is compared with the installed version on open); Android still asks for one tap to install. The hourly
questions and quizzes stay on browser push (Chrome / the installed site): a WebView has none. Signing uses the committed `prepchecklist.p12`
so a new build installs over the old one.
