/* F.R.I.D.A.Y. — the assistant's brain (no DOM here; UI is js/friday-ui.js).
   - snapshot()/report(): reads the REAL app data (progress, jobs, answers marks) — never invents numbers.
   - local(): an offline command engine in Hinglish (works with no server and no API key).
   - ask(): local first; unknown free-form text goes to /api/friday (an LLM) when it is configured, else a polite offline reply.
   - exec(): the only place that writes to the app (jobs, interviews, questions, tasks, notes, theme, navigation).
   Persona: Boss/Sir, dry wit, honest. House rule: "Pehle khud. Phir AI." — for coding/learning questions Friday asks for YOUR attempt first. */
(() => {
  "use strict";
  const KEY = "prep-friday-v1";
  const F = window.Friday = { msgs: [], tasks: [], memory: [], briefDay: "", tts: false, remote: "unknown" };   // remote: unknown | on | off

  /* ---------------- storage ---------------- */
  try{
    const r = JSON.parse(localStorage.getItem(KEY));
    if(r && typeof r === "object"){
      const strs = a => Array.isArray(a) ? a.filter(x => typeof x === "string").map(x => x.slice(0, 600)) : [];
      F.msgs = Array.isArray(r.msgs) ? r.msgs.filter(m => m && (m.who === "u" || m.who === "f") && typeof m.t === "string").map(m => ({ who: m.who, t: m.t.slice(0, 3000) })).slice(-60) : [];
      F.tasks = Array.isArray(r.tasks) ? r.tasks.filter(x => x && typeof x.t === "string").map(x => ({ t: x.t.slice(0, 200), done: !!x.done })).slice(-50) : [];
      F.memory = strs(r.memory).slice(-40); F.briefDay = typeof r.briefDay === "string" ? r.briefDay : ""; F.tts = !!r.tts;
    }
  }catch(e){}
  F.save = () => { try{ localStorage.setItem(KEY, JSON.stringify({ msgs: F.msgs.slice(-60), tasks: F.tasks.slice(-50), memory: F.memory.slice(-40), briefDay: F.briefDay, tts: F.tts })); }catch(e){} };

  /* ---------------- helpers ---------------- */
  const P = () => window.P || null;
  const today = () => new Date().toLocaleDateString("en-CA");
  const addDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString("en-CA"); };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const boss = () => pick(["Boss", "Boss", "Sir"]);
  const ACK = () => pick(["Right away, " + boss() + ".", "On it, " + boss() + ".", "Samajh gayi, " + boss() + ".", "Done, " + boss() + "."]);
  const cap = (s, n) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
  const id6 = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const STAGES = ["Saved", "Applied", "Screening", "Tech", "HR", "Offer", "Joined", "Rejected", "Ghosted"];
  const ACTIVE = ["Saved", "Applied", "Screening", "Tech", "HR", "Offer"];
  const greeting = () => { const h = new Date().getHours(); return h < 5 ? "Late night, " + boss() : h < 12 ? "Good morning, " + boss() : h < 17 ? "Good afternoon, " + boss() : "Good evening, " + boss(); };
  const jobsAll = () => { try{ return typeof liveRecs === "function" ? liveRecs("j:") : []; }catch(e){ return []; } };

  /* ---------------- snapshot: the real state of the app ---------------- */
  F.snapshot = () => {
    const p = P(); if(!p) return { ready: false };
    const S = p.S, LAB = window.LAB || [], LEARN = window.LEARN || [], DEC = window.DECIDE || [], t = today();
    const labS = x => S.lab[x.id] || {}, learnS = l => S.learn[l.id] || {};
    const solved = LAB.filter(x => labS(x).solved), clean = solved.filter(x => labS(x).clean);
    const stuck = LAB.filter(x => labS(x).runs && !labS(x).solved).map(x => ({ id: x.id, title: x.title, topic: x.topic, runs: labS(x).runs })).sort((a, b) => b.runs - a.runs);
    const topics = {};
    LAB.forEach(x => { const o = topics[x.topic] || (topics[x.topic] = { total: 0, solved: 0, runs: 0 }); o.total++; if(labS(x).solved) o.solved++; o.runs += labS(x).runs || 0; });
    const weakTopics = Object.entries(topics).filter(([, v]) => v.runs > 0 && v.solved < v.total).sort((a, b) => (a[1].solved / a[1].total) - (b[1].solved / b[1].total) || b[1].runs - a[1].runs).slice(0, 3).map(([k, v]) => ({ topic: k, solved: v.solved, total: v.total, runs: v.runs }));
    const jobs = jobsAll(), byStage = {};
    jobs.forEach(j => { byStage[j.st || "Applied"] = (byStage[j.st || "Applied"] || 0) + 1; });
    const due = jobs.filter(j => ACTIVE.includes(j.st) && j.fu && j.fu <= t).map(j => ({ company: j.c, stage: j.st, fu: j.fu }));
    const week = addDays(-6);
    const marks = { haan: 0, thoda: 0, naa: 0 };
    try{ if(typeof state === "object") Object.values(state).forEach(v => { if(marks[v] != null) marks[v]++; }); }catch(e){}
    const days = (S.days || []).slice().sort(), last = days[days.length - 1] || "";
    const gap = last ? Math.round((new Date(t + "T12:00:00") - new Date(last + "T12:00:00")) / 864e5) : null;
    const dec = DEC.filter(d => S.decide[d.id]);
    return {
      ready: true, date: t, streak: p.streak(), today: p.actOf(t), goals: p.GOALS, gapDays: gap, everActive: days.length > 0,
      lessons: { done: LEARN.filter(l => learnS(l).done).length, total: LEARN.length, next: (LEARN.find(l => !learnS(l).done) || {}).title || null, nextId: (LEARN.find(l => !learnS(l).done) || {}).id || null },
      code: { solved: solved.length, clean: clean.length, total: LAB.length, stuck: stuck.slice(0, 3), weakTopics, next: (LAB.find(x => !labS(x).solved) || {}).title || null, nextId: (LAB.find(x => !labS(x).solved) || {}).id || null },
      decisions: { done: dec.length, matched: dec.filter(d => S.decide[d.id].right).length, total: DEC.length, next: (DEC.find(d => !S.decide[d.id]) || {}).title || null, nextId: (DEC.find(d => !S.decide[d.id]) || {}).id || null },
      jobs: { total: jobs.length, byStage, due, appliedThisWeek: jobs.filter(j => j.st !== "Saved" && (j.dt || "") >= week).length },
      revise: marks, tasks: F.tasks.filter(x => !x.done).map(x => x.t).slice(0, 10), memory: F.memory.slice(-10),
    };
  };

  /* ---------------- analysis (real numbers + an honest verdict) ---------------- */
  function verdict(s){
    if(!s.everActive) return "Record abhi khaali hai. Pehla kadam aaj hi: ek lesson ya ek problem.";
    if(s.gapDays >= 3) return s.gapDays + " din se koi activity nahi. Streak toot chuka hai — ginti dobara shuru karte hain, bas aaj ek chhota kadam.";
    const tot = s.today.learn + s.today.code + s.today.mind;
    if(tot === 0) return "Aaj abhi tak zero. 30 minute ka plan ready hai — bas 'haan' bol dijiye.";
    if(s.code.solved >= 4 && s.code.clean / Math.max(1, s.code.solved) < .5) return "Solve kiye hue mein aadhe se zyada help ke saath hain. Asli ginti bina-hint wale solves ki hai.";
    if(s.jobs.total === 0 && s.code.solved >= 5) return "Padhai chal rahi hai, par applications zero. Interviews applications se aate hain, " + boss() + ".";
    if(s.jobs.due.length) return s.jobs.due.length + " follow-up due hain — leads thande ho rahe hain.";
    return "Raftaar theek hai. Niyam wahi: roz bina hint ek problem.";
  }
  F.report = () => {
    const s = F.snapshot(); if(!s.ready) return "Systems abhi load ho rahe hain, " + boss() + ". Ek second.";
    const L = [];
    L.push("**Status report, " + boss() + ".**");
    L.push("Streak **" + s.streak + " din** · aaj: Seekho " + Math.min(s.today.learn, s.goals.learn) + "/" + s.goals.learn + ", Code " + Math.min(s.today.code, s.goals.code) + "/" + s.goals.code + ", Mind " + Math.min(s.today.mind, s.goals.mind) + "/" + s.goals.mind + ".");
    L.push("Lessons **" + s.lessons.done + "/" + s.lessons.total + "** · Code Lab **" + s.code.solved + "/" + s.code.total + "** (bina help ke ★ " + s.code.clean + ") · Faisle " + s.decisions.done + "/" + s.decisions.total + (s.decisions.done ? " (" + s.decisions.matched + " expert se match)" : "") + ".");
    if(s.code.stuck.length) L.push("Atka hua: " + s.code.stuck.slice(0, 2).map(x => "**" + x.title + "** (" + x.runs + " koshish)").join(", ") + ".");
    if(s.code.weakTopics.length) L.push("Kamzor topic: " + s.code.weakTopics.map(x => x.topic + " " + x.solved + "/" + x.total).join(", ") + ".");
    const m = s.revise; if(m.haan + m.thoda + m.naa) L.push("Revise marks: haan " + m.haan + ", thoda " + m.thoda + ", naa " + m.naa + " — ye aapke apne mark hain, test nahi.");
    L.push(s.jobs.total ? "Applications **" + s.jobs.total + "** (is hafte " + s.jobs.appliedThisWeek + "/10)" + (s.jobs.due.length ? ", follow-up due: **" + s.jobs.due.length + "**" : "") + "." : "Applications: **0**. Hafte ka target 10.");
    L.push("");
    L.push("**Verdict:** " + verdict(s));
    return L.join("\n");
  };
  F.brief = () => {
    const s = F.snapshot(); if(!s.ready) return greeting() + ". Systems online.";
    const bits = [];
    if(s.streak) bits.push("streak " + s.streak + " din");
    const tot = s.today.learn + s.today.code + s.today.mind;
    bits.push(tot ? "aaj " + tot + " point" : "aaj abhi zero");
    if(s.jobs.due.length) bits.push(s.jobs.due.length + " follow-up due");
    const openTasks = F.tasks.filter(x => !x.done).length; if(openTasks) bits.push(openTasks + " task pending");
    return greeting() + ". " + bits.join(" · ") + ". " + verdict(s);
  };
  F.oneLiner = () => { const s = F.snapshot(); return s.ready ? greeting() + ". " + verdict(s) : greeting() + "."; };

  function planReply(){
    const s = F.snapshot(), chips = [], L = ["**Aaj ka plan, " + boss() + ":**"];
    if(s.lessons.next){ L.push("1. Seekho — **" + s.lessons.next + "**"); chips.push({ label: "Lesson kholo", action: { type: "nav", target: "learn:" + s.lessons.nextId } }); }
    if(s.code.next){ L.push((chips.length + 1) + ". Code Lab — **" + s.code.next + "** (pehle approach likhiye, bina hint)"); chips.push({ label: "Problem kholo", action: { type: "nav", target: "lab:" + s.code.nextId } }); }
    if(s.decisions.next){ L.push((chips.length + 1) + ". Decision Lab — **" + s.decisions.next + "**"); chips.push({ label: "Faisla kholo", action: { type: "nav", target: "decide:" + s.decisions.nextId } }); }
    if(!chips.length) L.push("Teeno khatam! Revise karke din band kijiye.");
    if(s.jobs.due.length){ L.push("Aur " + s.jobs.due.length + " follow-up bhi due hain."); chips.push({ label: "Jobs kholo", action: { type: "nav", target: "career" } }); }
    return { text: L.join("\n"), chips };
  }
  function jobsReply(){
    const s = F.snapshot(), jobs = jobsAll();
    if(!jobs.length) return { text: "Pipeline khaali hai, " + boss() + ". Bolein: **add job <company>** aur main darj kar dungi (follow-up +5 din automatically).", chips: [{ label: "Career kholo", action: { type: "nav", target: "career" } }] };
    const rank = j => (ACTIVE.includes(j.st) ? 0 : 1) * 10 + (j.fu && j.fu <= today() ? 0 : 1);
    const list = jobs.slice().sort((a, b) => rank(a) - rank(b) || (a.fu || "9").localeCompare(b.fu || "9")).slice(0, 6);
    const L = ["**Pipeline, " + boss() + ":** " + Object.entries(s.jobs.byStage).map(([k, v]) => k + " " + v).join(" · ")];
    list.forEach(j => L.push("• **" + (j.c || "?") + "** — " + (j.st || "Applied") + (j.fu ? " · follow-up " + j.fu + (j.fu <= today() && ACTIVE.includes(j.st) ? " ⚠ due" : "") : "")));
    return { text: L.join("\n"), chips: [{ label: "Career kholo", action: { type: "nav", target: "career" } }] };
  }
  function weeklyReply(){
    const p = P(); if(!p) return { text: "Systems load ho rahe hain.", chips: [] };
    const days = p.lastDays(7), tot = days.map(d => { const o = p.actOf(d); return o.learn + o.code + o.mind; }), active = tot.filter(x => x > 0).length, sum = tot.reduce((a, b) => a + b, 0), s = F.snapshot();
    const L = ["**Weekly review, " + boss() + ":**", "Active din: **" + active + "/7** · kul points: **" + sum + "** · ek din ka best: " + Math.max(...tot) + ".",
      "Applications is hafte: **" + s.jobs.appliedThisWeek + "/10**."];
    L.push(active >= 5 ? "Consistency achhi hai. Ab difficulty badhaiye — Level 2 problems." : active >= 3 ? "Beech ka raasta: 3-4 din. Target 5/7 rakhiye — streak nahi, frequency." : "Kamzor hafta. Agle hafte ka ek hi goal: roz 15 minute, bina hint ek problem.");
    return { text: L.join("\n"), chips: [{ label: "Aaj ka plan", action: { type: "cmd", text: "aaj ka plan" } }] };
  }
  function weakReply(){
    const s = F.snapshot(), L = ["**Kahan atke hain, " + boss() + ":**"];
    if(s.code.stuck.length) s.code.stuck.forEach(x => L.push("• **" + x.title + "** — " + x.runs + " koshish, solve nahi (" + x.topic + ")"));
    if(s.code.weakTopics.length) L.push("Topics: " + s.code.weakTopics.map(x => x.topic + " " + x.solved + "/" + x.total).join(", "));
    if(s.revise.naa) L.push("Revise mein **" + s.revise.naa + "** cards 'Naa bhai' mark hain.");
    if(L.length === 1) L.push("Abhi data kam hai — kuch problems try kijiye, phir main bata paungi.");
    const chips = s.code.stuck[0] ? [{ label: "Wahi problem kholo", action: { type: "nav", target: "lab:" + s.code.stuck[0].id } }] : [];
    return { text: L.join("\n"), chips };
  }

  /* ---------------- actions (the only writers) ---------------- */
  const NAV = { home: "#/home", aaj: "#/home", learn: "#/learn", seekho: "#/learn", lab: "#/lab", code: "#/lab", logic: "#/logic", decide: "#/decide", decision: "#/decide", revise: "#/answers", answers: "#/answers", practice: "#/practice", mock: "#/practice", cheat: "#/cheat", checklist: "#/checklist", plan: "#/plan", career: "#/career", jobs: "#/career", diary: "#/career", interviews: "#/career" };
  function navHash(target){
    target = String(target || "").toLowerCase().trim();
    let m = /^(learn|lab|decide):([a-z0-9-]+)$/.exec(target);
    if(m){ const src = m[1] === "learn" ? window.LEARN : m[1] === "lab" ? window.LAB : window.DECIDE; return (src || []).some(x => x.id === m[2]) ? "#/" + m[1] + "/" + m[2] : null; }
    return NAV[target] || null;
  }
  const findJob = name => { const n = cap(name, 80).toLowerCase(); if(!n) return null; const all = jobsAll(); return all.find(j => (j.c || "").toLowerCase() === n) || all.find(j => (j.c || "").toLowerCase().includes(n) || n.includes((j.c || "").toLowerCase()) && (j.c || "").length > 2) || null; };
  const dueBadge = () => { try{ window.prepJobsDue = jobsAll().filter(j => ACTIVE.includes(j.st) && j.fu && j.fu <= today()).length; document.dispatchEvent(new Event("prep:jobs")); }catch(e){} };
  function dateFrom(w){
    w = String(w || "").toLowerCase().trim(); let m;
    if(/^\d{4}-\d{2}-\d{2}$/.test(w)) return w;
    if(w === "aaj" || w === "today") return today(); if(w === "kal" || w === "tomorrow") return addDays(1); if(w === "parso") return addDays(2);
    if((m = /^(\d{1,3})\s*(?:din|days?|d)$/.exec(w))) return addDays(+m[1]);
    return null;
  }
  const LABELS = {
    nav: a => "Kholo: " + String(a.target || "").replace(/^(learn|lab|decide):/, "").replace(/-/g, " "),
    add_job: a => "Job add karo: " + cap(a.company, 40), set_job_stage: a => cap(a.company, 30) + " → " + cap(a.stage, 12), set_followup: a => "Follow-up: " + cap(a.company, 30) + " " + cap(a.date, 12),
    add_interview: a => "Interview log karo: " + cap(a.company, 40), add_question: () => "Sawaal save karo", add_task: a => "Task add: " + cap(a.text, 36), done_task: a => "Task done: " + cap(a.text || a.n, 30),
    remember: () => "Yaad rakho", theme: a => "Theme: " + cap(a.mode, 8), cmd: a => cap(a.text, 30),
  };
  F.labelOf = a => (LABELS[a && a.type] ? LABELS[a.type](a) : "Chalao");

  // Returns a Friday sentence describing what happened (or why it could not).
  F.exec = a => {
    if(!a || typeof a !== "object") return "Ye action samajh nahi aaya, " + boss() + ".";
    const p = P();
    switch(a.type){
      case "nav": {
        const h = navHash(a.target); if(!h || !p) return "Wo screen mujhe mili nahi, " + boss() + ".";
        if(a.target === "settings") return "Settings Me button se khulti hain.";
        p.nav(h); return ACK() + " " + a.target.replace(/^(learn|lab|decide):/, "").replace(/-/g, " ") + " khol di.";
      }
      case "add_job": {
        const c = cap(a.company, 100); if(!c || typeof putRec !== "function") return "Company ka naam chahiye, " + boss() + ".";
        const ex = findJob(c); if(ex && (ex.c || "").toLowerCase() === c.toLowerCase() && ACTIVE.includes(ex.st)) return "**" + ex.c + "** pehle se pipeline mein hai (" + ex.st + "). Stage badalni hai to bolein: '" + ex.c + " screening'.";
        putRec("j:" + id6(), { c, g: cap(a.role, 80), s: cap(a.source, 60) || "Other", st: "Applied", dt: today(), fu: addDays(5), no: "Friday ne add kiya" }); dueBadge(); p && p.route && p.route({ nav: true });
        return ACK() + " **" + c + "** pipeline mein daal diya — Applied, follow-up " + addDays(5) + ".";
      }
      case "set_job_stage": {
        const j = findJob(a.company), st = STAGES.find(x => x.toLowerCase() === String(a.stage || "").toLowerCase());
        if(!j) return "'" + cap(a.company, 40) + "' pipeline mein nahi mila. Pehle: add job " + cap(a.company, 40) + ".";
        if(!st) return "Stage in mein se ek chahiye: " + STAGES.join(", ") + ".";
        const patch = { st }; if(!ACTIVE.includes(st)) patch.fu = ""; else if(st === "Applied" && !j.fu) patch.fu = addDays(5);
        putRec(j.key, Object.assign({}, recs[j.key], patch)); dueBadge();
        return ACK() + " **" + j.c + "** → **" + st + "**." + (st === "Rejected" || st === "Ghosted" ? " Debrief ka waqt: Career > Interviews mein likhiye kya poochha gaya — wahi agla drill banega." : st === "Offer" ? " Offer likhit mein aane se pehle resign mat kijiye." : "");
      }
      case "set_followup": {
        const j = findJob(a.company), d = dateFrom(a.date);
        if(!j) return "'" + cap(a.company, 40) + "' pipeline mein nahi mila."; if(!d) return "Date samajh nahi aayi — 'kal', '3 din' ya YYYY-MM-DD likhiye.";
        putRec(j.key, Object.assign({}, recs[j.key], { fu: d })); dueBadge(); return ACK() + " **" + j.c + "** ka follow-up " + d + " pe set.";
      }
      case "add_interview": {
        const c = cap(a.company, 100); if(!c || typeof putRec !== "function") return "Company ka naam chahiye.";
        const key = "d:" + id6(); putRec(key, { c, dt: today(), r: "Technical 1", res: "Pending", no: "Friday ne log kiya" });
        const qs = String(a.questions || "").split(/\s*[;|\n]\s*/).map(x => cap(x, 500)).filter(Boolean).slice(0, 12); qs.forEach(q => putRec("u:" + id6(), { q, g: "Baaki", s: key }));
        return ACK() + " **" + c + "** ka interview diary mein log kar diya" + (qs.length ? " — " + qs.length + " sawaal Practice 'Mere sawaal' mein aa gaye." : ". Sawaal baad mein jod sakte hain.");
      }
      case "add_question": { const q = cap(a.text, 500); if(!q || typeof putRec !== "function") return "Sawaal likhiye."; putRec("u:" + id6(), { q, g: "Baaki", s: "Friday" }); return ACK() + " Sawaal Practice > 'Mere sawaal' mein save."; }
      case "add_task": { const t = cap(a.text, 200); if(!t) return "Task ka text chahiye."; F.tasks.push({ t, done: false }); F.save(); return ACK() + " Task #" + F.tasks.length + " add: **" + t + "**."; }
      case "done_task": {
        const open = F.tasks.map((x, i) => [x, i + 1]); let hit = null;
        if(a.n != null && F.tasks[+a.n - 1]) hit = [F.tasks[+a.n - 1], +a.n]; else if(a.text) hit = open.find(([x]) => x.t.toLowerCase().includes(String(a.text).toLowerCase())) || null;
        if(!hit) return "Wo task mila nahi. 'tasks' bolein, list dikhaungi."; hit[0].done = true; F.save(); return ACK() + " Task #" + hit[1] + " done ✓ — **" + hit[0].t + "**.";
      }
      case "remember": { const t = cap(a.text, 300); if(!t) return "Kya yaad rakhna hai?"; F.memory.push(t); F.save(); return ACK() + " Yaad rakh liya: _" + t + "_."; }
      case "theme": {
        const m = String(a.mode || "").toLowerCase(); if(!/^(dark|light|auto)$/.test(m)) return "Theme dark, light ya auto hoti hai.";
        const b = document.querySelector('[data-theme-set="' + m + '"]'); if(b) b.click(); return ACK() + " Theme **" + m + "**.";
      }
      default: return "Ye action mere protocol mein nahi hai, " + boss() + ".";
    }
  };
  F.WRITE = new Set(["add_job", "set_job_stage", "set_followup", "add_interview", "add_question", "add_task", "done_task", "remember", "theme"]);

  /* ---------------- the offline command engine ---------------- */
  const norm = s => String(s || "").toLowerCase().replace(/[“”"`]/g, "").replace(/\s+/g, " ").trim();
  function tasksReply(){
    if(!F.tasks.length) return { text: "Task list khaali hai, " + boss() + ". Bolein: **add task <kaam>**.", chips: [] };
    return { text: "**Tasks:**\n" + F.tasks.map((x, i) => (i + 1) + ". " + (x.done ? "~~" + x.t + "~~ ✓" : x.t)).join("\n") + "\n\nKhatam karne ke liye: **done <number>**.", chips: [] };
  }
  const STAGE_WORDS = { applied: "Applied", screening: "Screening", tech: "Tech", "tech round": "Tech", hr: "HR", "hr round": "HR", offer: "Offer", "offer aaya": "Offer", joined: "Joined", rejected: "Rejected", ghosted: "Ghosted" };
  function exerciseFor(text){
    const words = new Set(norm(text).split(/[^a-z0-9]+/).filter(w => w.length > 2));
    let best = null, score = 0;
    (window.LAB || []).forEach(x => { const t = (x.id + " " + x.title + " " + x.fn).toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 2); const sc = t.filter(w => words.has(w)).length; if(sc > score){ score = sc; best = x; } });
    return score ? best : null;
  }

  // -> { text, chips[] } or null when nothing matches (the caller may then try the LLM)
  F.local = raw => {
    const q = norm(raw); let m;
    if(!q) return null;
    // --- direct commands that write ---
    if(/^(?:tasks?|todo list|todos|meri tasks|task list|tasks list|kaam list|my tasks)$/.test(q)) return tasksReply();
    if((m = /^(?:add task|task add|task:|todo:?|add todo|new task)\s*:?\s+(.+)$/.exec(q))) return { text: F.exec({ type: "add_task", text: raw.trim().replace(/^\S+(?:\s+(?:task|todo))?\s*:?\s*/i, "") }), chips: [] };
    if((m = /^(?:done|complete|completed|khatam)\s+(?:task\s*)?#?(\d+)$/.exec(q))) return { text: F.exec({ type: "done_task", n: +m[1] }), chips: [] };
    if((m = /^(?:remove|delete|hata do)\s+task\s+#?(\d+)$/.exec(q))){ const i = +m[1] - 1; if(F.tasks[i]){ const t = F.tasks.splice(i, 1)[0]; F.save(); return { text: ACK() + " Task hata diya: " + t.t, chips: [] }; } return { text: "Wo task number nahi hai.", chips: [] }; }
    if((m = /^(?:remember|yaad rakh(?:o|na)?|note kar(?:o)?|note:)\s*:?\s*(.+)$/.exec(q))) return { text: F.exec({ type: "remember", text: raw.trim().replace(/^(?:remember|yaad rakh(?:o|na)?|note kar(?:o)?|note:)\s*:?\s*/i, "") }), chips: [] };
    if(/^(?:memory|what do you remember|kya yaad hai|yaad kya hai)/.test(q)) return { text: F.memory.length ? "**Meri yaaddasht:**\n" + F.memory.slice(-10).map((x, i) => (i + 1) + ". " + x).join("\n") : "Abhi kuch yaad rakhne ko nahi bola, " + boss() + ". Bolein: **yaad rakho <baat>**.", chips: [] };
    if((m = /^(?:add job|job add|add application|application add|applied(?: to| at)?|apply kiya|apply kar diya)\s*[:\-]?\s*(.+)$/.exec(q)) || (m = /^(?:maine\s+)?(.+?)\s+(?:mein|me|ko|pe|par)\s+apply\s*(?:kiya|kar diya|ho gaya)$/.exec(q))){
      const orig = cap(raw, 200).replace(/^(?:add job|job add|add application|application add|applied(?: to| at)?|apply kiya|apply kar diya)\s*[:\-]?\s*/i, "").replace(/^maine\s+/i, "").replace(/\s+(?:mein|me|ko|pe|par)\s+apply\s*(?:kiya|kar diya|ho gaya)\s*$/i, "");
      const parts = orig.split(/\s+(?:as|role)\s+|\s+-\s+/i); return { text: F.exec({ type: "add_job", company: parts[0] || m[1], role: parts[1] || "" }), chips: [{ label: "Career kholo", action: { type: "nav", target: "career" } }] };
    }
    if((m = /^follow ?up\s+(.+?)\s+(?:on\s+|date\s+|ko\s+)?(\d{4}-\d{2}-\d{2}|kal|tomorrow|parso|aaj|today|\d+\s*(?:din|days?))$/.exec(q))) return { text: F.exec({ type: "set_followup", company: m[1], date: m[2] }), chips: [] };
    if((m = /^(.+?)\s+(?:ka\s+)?(?:stage|status)\s+(?:ab\s+)?(applied|screening|tech|hr|offer|joined|rejected|ghosted)$/.exec(q)) || (m = /^(.+?)\s+(rejected|ghosted|offer aaya|offer|screening|tech round|hr round|joined)$/.exec(q))){
      if(findJob(m[1])) return { text: F.exec({ type: "set_job_stage", company: m[1], stage: STAGE_WORDS[m[2]] || m[2] }), chips: [{ label: "Career kholo", action: { type: "nav", target: "career" } }] };
    }
    if((m = /^(?:log interview|interview (?:add|log)|add interview)\s*:?\s*(.+)$/i.exec(raw.trim())) || (m = /^interview\s+([^:]{2,60})\s*:\s*(.+)$/i.exec(raw.trim()))){
      const bits = (m[2] != null ? [m[1], m[2]] : m[1].split(/\s*:\s*/)); const company = bits[0], qs = bits.slice(1).join(";");
      return { text: F.exec({ type: "add_interview", company, questions: qs }), chips: [{ label: "Career kholo", action: { type: "nav", target: "career" } }] };
    }
    if((m = /^(?:question|sawaal|q)\s*(?:add)?\s*:\s*(.+)$/.exec(q)) || (m = /^add (?:question|sawaal)\s+(.+)$/.exec(q))) return { text: F.exec({ type: "add_question", text: raw.replace(/^[^:]*:\s*|^add\s+\S+\s+/i, "") }), chips: [] };
    if((m = /(?:theme|mode)\s*(dark|light|auto)/.exec(q)) || (m = /\b(dark|light)\s*(?:theme|mode)/.exec(q))) return { text: F.exec({ type: "theme", mode: m[1] }), chips: [] };

    // --- navigation ---
    if((m = /^(?:open|kholo|khol do|khol|go to|jao|chalo|show|dikhao|le chalo)\s+(?:mujhe\s+)?(?:the\s+)?(.+)$/.exec(q)) || (m = /^(home|aaj|seekho|learn|lab|code lab|logic|decide|decision lab|revise|answers|practice|mock|cheat|checklist|plan|career|jobs|diary|interviews|settings|sync)$/.exec(q))){
      const w = m[1].replace(/\s+(?:screen|tab|page)$/, "").replace(/^code lab$/, "code").replace(/^decision lab$/, "decision");
      if(w === "settings" || w === "sync"){ const b = document.getElementById(w === "sync" ? "syncbtn" : "mebtn"); if(b) b.click(); return { text: ACK() + " " + w + " khol di.", chips: [] }; }
      const ex = exerciseFor(w); if(ex && !NAV[w]) return { text: F.exec({ type: "nav", target: "lab:" + ex.id }), chips: [] };
      if(NAV[w]) return { text: F.exec({ type: "nav", target: w }), chips: [] };
    }

    // --- analysis & plans ---
    if(/\b(status|report|analy[sz]e|analysis|progress|kaisa chal|kaise chal|how am i|scorecard|summary|dashboard|kitna hua)\b/.test(q)) return { text: F.report(), chips: [{ label: "Aaj ka plan", action: { type: "cmd", text: "aaj ka plan" } }, { label: "Kahan atka", action: { type: "cmd", text: "kahan atka" } }] };
    if(/\b(weekly|week|hafte|hafta|review)\b/.test(q)) return weeklyReply();
    if(/\b(weak|kamzor|atk|atka|stuck|kahan atk)/.test(q)) return weakReply();
    if(/\b(jobs?|applications?|pipeline|follow ?ups?|due)\b/.test(q)) return jobsReply();
    if(/(aaj ka|today|plan|kya karu|kya karna|what next|what should i|agla|next kya)/.test(q)) return planReply();

    // --- the house rule: do not solve it for them ---
    if(/\b(solve|solution|answer de|answer do|code (?:likh|de|do|bana)|likh (?:ke|kar) (?:de|do)|bata do code|write (?:a|the|me)|implement|hint)\b/.test(q) && !/^(?:hint|help)$/.test(q) || /^hint/.test(q)){
      const ex = exerciseFor(raw), chips = [{ label: ex ? "Problem kholo: " + ex.title : "Code Lab kholo", action: { type: "nav", target: ex ? "lab:" + ex.id : "lab" } }];
      return { text: "Boss, protocol yaad dilana mera farz hai: **Pehle khud. Phir AI.**\n\nIs sawaal ka poora jawab main seedha nahi dungi — wahi aadat to hum tod rahe hain. Pehle **3 line mein apna approach** likhiye: input kya, steps kya, edge case kya. Uske baad bhi atke to main **ek hint** dungi, solution nahi.\n\nLab mein approach box wahi kaam karta hai.", chips };
    }
    // --- people stuff ---
    if(/\b(thak|tired|bored|demotiv|motivat|nahi ho raha|give up|chhod du|mann nahi)\b/.test(q)){
      const s = F.snapshot(); return { text: "Samajh sakti hoon, " + boss() + ". Par thakna theek hai, rukna nahi. **15 minute ka mode:** ek chhota problem, bina hint. Itna kar liya to din count hoga" + (s.ready && s.streak ? " aur " + s.streak + " din ka streak bachega." : "."), chips: [{ label: "Aaj ka plan", action: { type: "cmd", text: "aaj ka plan" } }] };
    }
    if(/^(?:thanks|thank you|thx|shukriya|dhanyavaad|thanks friday)\b/.test(q)) return { text: pick(["Always, " + boss() + ".", "Mera farz hai, " + boss() + ".", "Anytime, " + boss() + "."]), chips: [] };
    if(/(help|kya kar sakti|kya kar sakte|commands|features|capabilities|kya kya)/.test(q)) return { text: "**Main ye kar sakti hoon, " + boss() + ":**\n• **status** / weekly review / kahan atka — aapke asli numbers ka analysis\n• **aaj ka plan** — lesson, problem, faisla\n• **add job <company>**, **<company> rejected**, **followup <company> 3 din** — pipeline update\n• **interview <company>: q1; q2** — diary mein log\n• **add task …**, **tasks**, **done 1**, **yaad rakho …**\n• **open lab / jobs / revise …** — screens kholna\n• **theme dark/light**\n• Voice: mic dabaiye. Alt+F se kahin se bhi bulaiye.\n\nCoding jawab main seedha nahi deti — pehle aapka attempt.", chips: [] };
    if(/^(?:hi|hello|hey|namaste|yo|friday|jarvis|hey friday|hi friday|good (?:morning|evening|afternoon|night)|gm|sup|kya haal)\b/.test(q)) return { text: F.brief(), chips: [{ label: "Status report", action: { type: "cmd", text: "status" } }, { label: "Aaj ka plan", action: { type: "cmd", text: "aaj ka plan" } }] };
    return null;
  };

  /* ---------------- ask: local first, then the LLM (if the server has a key) ---------------- */
  const ACTION_TYPES = new Set(["nav", "add_job", "set_job_stage", "set_followup", "add_interview", "add_question", "add_task", "done_task", "remember", "theme"]);
  const clean = a => {
    if(!a || !ACTION_TYPES.has(a.type)) return null;
    const o = { type: a.type };
    ["target", "company", "role", "stage", "date", "mode", "text", "questions", "source"].forEach(k => { if(typeof a[k] === "string") o[k] = cap(a[k], k === "questions" ? 1500 : 300); });
    if(typeof a.n === "number" && a.n > 0 && a.n < 500) o.n = Math.floor(a.n);
    if(o.type === "nav" && !navHash(o.target)) return null;
    return o;
  };
  F.offlineReply = () => ({ text: "Boss, ye mere offline protocols ke bahar hai. Khuli baatcheet ke liye server link (API key) chahiye — abhi wo connect nahi ho paaya.\n\nTab tak main ye kar sakti hoon: **status**, **aaj ka plan**, **jobs**, **add job …**, **tasks**, **open lab**. 'help' bolein, poori list dikhaungi.", chips: [{ label: "Help", action: { type: "cmd", text: "help" } }, { label: "Status", action: { type: "cmd", text: "status" } }] });

  F.ask = async text => {
    const loc = F.local(text);
    if(loc) return Object.assign({ via: "local" }, loc);
    if(F.remote === "off") return Object.assign({ via: "offline" }, F.offlineReply());
    try{
      const history = F.msgs.slice(-12).map(m => ({ role: m.who === "u" ? "user" : "assistant", content: m.t.slice(0, 1500) }));
      if(!history.length || history[history.length - 1].role !== "user" || history[history.length - 1].content !== text.slice(0, 1500)) history.push({ role: "user", content: text.slice(0, 1500) });
      const r = await fetch("/api/friday", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: history, snapshot: F.snapshot(), memory: F.memory.slice(-10), tasks: F.tasks.filter(x => !x.done).map(x => x.t).slice(0, 10) }) });
      const j = await r.json().catch(() => ({}));
      if(!r.ok || typeof j.reply !== "string"){ if([404, 405, 501, 503].includes(r.status)) F.remote = "off"; return Object.assign({ via: "offline" }, F.offlineReply()); }
      F.remote = "on";
      const chips = (Array.isArray(j.actions) ? j.actions : []).map(clean).filter(Boolean).slice(0, 4).map(a => ({ label: F.labelOf(a), action: a }));
      return { via: "llm", text: String(j.reply).slice(0, 3000), chips };
    }catch(e){ return Object.assign({ via: "offline" }, F.offlineReply()); }
  };
})();
