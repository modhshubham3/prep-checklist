/* Alerts (#/alerts, opened by the bell): one screen for everything about the study notifications.
   1. Status: one plain sentence that says whether they will arrive, and if not, exactly why and the button that fixes it
   2. At a glance: devices, last sent, next due
   3. Controls: pause, how often, quiz cadence, quiet hours (saved on the server, so the hourly sender obeys them)
   4. This phone: test / turn off, and the other phones (remove)
   5. History of the last sends, and a short "not arriving?" checklist
   Also: a "Server ka timer" card (is the timer that triggers the sends alive, and how to make it reliable), and "abhi ke liye chup" buttons.
   Data: POST /api/push { action: "status" | "settings" | "remove" | "clear-log" | "snooze" | "unsnooze" } (api/push.js). Subscription code: js/push-client.js. */
(() => {
  const { el, btn } = P;
  const PP = () => window.prepPush;
  const EVERY = [[1, "Har ghante"], [2, "Har 2 ghante"], [3, "Har 3 ghante"], [4, "Har 4 ghante"], [6, "Har 6 ghante"], [12, "Har 12 ghante"]];
  const QUIZ = [[0, "Quiz nahi"], [2, "Har 2 ghante"], [3, "Har 3 ghante"], [4, "Har 4 ghante"], [6, "Har 6 ghante"]];
  const HOURS = Array.from({ length: 24 }, (_, h) => [h, (h % 12 || 12) + (h < 12 ? " AM" : " PM")]);
  const KIND = { question: "Sawaal", quiz: "Quiz", test: "Test" };

  const when = ms => ms ? new Date(ms).toLocaleString("en-IN", { weekday: "short", hour: "numeric", minute: "2-digit" }) : "-";
  const day = ms => ms ? new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "-";
  const ago = ms => { const m = Math.max(0, Math.round((Date.now() - ms) / 60000)); return m < 1 ? "abhi" : m < 60 ? m + " min pehle" : m < 1440 ? Math.round(m / 60) + " ghante pehle" : Math.round(m / 1440) + " din pehle"; };

  let host = null;                                          // where the screen currently lives; actions reload into it
  const reload = () => { if(host) load(host); };

  function select(opts, value, onchange, label) {
    const s = el("select", "al-sel"); s.setAttribute("aria-label", label);
    opts.forEach(([v, l]) => { const o = el("option", null, l); o.value = v; if(v === value) o.selected = true; s.appendChild(o); });
    s.addEventListener("change", () => onchange(Number(s.value)));
    return s;
  }
  // a button that runs fn, shows a toast, and refreshes the screen; an error becomes a toast instead of silence
  function act(label, cls, fn, done) {
    const b = btn(label, cls);
    b.addEventListener("click", async () => {
      b.disabled = true;
      try{ await fn(); if(done) P.toast(done); }catch(e){ P.toast((e && e.message) || "Nahi hua", 4500); }
      reload();
    });
    return b;
  }

  /* ---- why it will or will not arrive: first problem wins ---- */
  function diagnose(c) {
    if(!c.supported) return { level: "bad", title: "Is browser mein notification nahi chalti", detail: "iPhone par: Safari mein Share → Add to Home Screen karo, phir wahan se app kholo (iOS 16.4 ya naya chahiye). Android par Chrome use karo." };
    if(c.error || !c.cfg) return { level: "bad", title: "Server se baat nahi ho paayi", detail: "Internet check karo, phir dobara check karo.", action: "reload" };
    if(!c.cfg.configured) return { level: "bad", title: "Server par notification set nahi hai", detail: "Vercel mein VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY aur Redis (storage) set hone chahiye. Ye app ke owner ka kaam hai." };
    if(c.perm === "denied") return { level: "bad", title: "Browser ne notification block kar rakhi hai", detail: "Phone Settings → Apps ya Browser → Notifications mein is site ko Allow karo, phir dobara check karo.", action: "reload" };
    if(!c.sub) return { level: "warn", title: "Is device par notification band hai", detail: "ON karne ke baad app band ho tab bhi sawaal aayenge.", action: "enable" };
    if(!c.data || !c.data.registered) return { level: "bad", title: "Server is phone ko pehchaan nahi raha", detail: "Dobara jodne ki koshish ki par nahi hua. Neeche se band karke phir ON karo.", action: "reset" };
    if(!c.data.settings.on) return { level: "warn", title: "Notification pause hain", detail: "Chalu karne ke liye neeche wala button dabao.", action: "resume" };
    if(c.data.settings.snoozeUntil > c.data.now) return { level: "warn", title: "Thodi der ke liye chup hain", detail: "Chup hai " + when(c.data.settings.snoozeUntil) + " tak. Phir apne aap shuru.", action: "unsnooze" };
    return { level: "ok", title: "Notification chal rahi hain", detail: (c.healed ? "Phone server par dobara jod diya gaya. " : "") + "Agli: " + when(c.data.nextAt) + "." };
  }

  /* Inside the Android app there is no browser push: this screen shows the pinned card instead (the hourly questions still come
     through the installed site / Chrome, which this card tells). */
  async function drawNative(body) {
    body.innerHTML = "";
    const N = window.prepNative, pn = N.pin(), code = N.syncCode();
    let st = {}; try{ st = await pn.state(); }catch(e){}
    const lvl = !code ? "warn" : !st.on ? "warn" : st.notifications === false ? "bad" : st.lastError ? "warn" : "ok";
    const card = el("div", "pbox al-status al-" + lvl), head = el("div", "al-head");
    const title = !code ? "Pehle sync code jodo" : !st.on ? "Atka hua card band hai" : st.notifications === false ? "Phone ne is app ki notification block ki hai" : st.lastError ? "Aakhri update nahi ho paaya (" + st.lastError + ")" : "Atka hua card chalu hai";
    head.append(el("span", "al-dot"), el("strong", null, title)); card.appendChild(head);
    card.appendChild(el("p", "al-detail", !code ? "Card tumhare progress se banta hai. Home par Me (profile) \u2192 Sync me wahi code daalo jo purane phone ya website me hai. Phir yahan aakar Chalu karo." : !st.on ? "Chalu karoge to upar atka rehta hai: aaj ka practice, abhi revise karne wala sawaal, kamzor topic, aur \u201cAata hai / Nahi aata\u201d buttons. App band hone par bhi." : st.notifications === false ? "Phone Settings \u2192 Apps \u2192 Prep \u2192 Notifications \u2192 Allow." : "Aakhri update " + (st.lastAt ? ago(st.lastAt) : "abhi tak nahi") + ". Har 5 minute me khud taaza hota hai; buttons dabane par turant."));
    const acts = el("div", "al-acts");
    if(code && !st.on) acts.appendChild(act("Chalu karo", "pbtn", () => pn.start({ origin: location.origin, key: code }), "Chalu ho gaya"));
    if(code && st.on) acts.append(act("Abhi taaza karo", "pbtn", () => pn.start({ origin: location.origin, key: code }), "Taaza kar raha hoon"), act("Band karo", "pbtn ghost danger", () => pn.stop(), "Band ho gaya"));
    if(!code) { const b = btn("Sync kholo", "pbtn"); b.addEventListener("click", () => { P.nav("#/home"); setTimeout(() => { const s = document.getElementById("syncbtn"); if(s) s.click(); }, 400); }); acts.appendChild(b); }
    if(acts.childNodes.length) card.appendChild(acts);
    body.appendChild(card);
    const info = el("div", "pbox"); info.appendChild(el("h3", null, "Ghante wale sawaal"));
    info.appendChild(el("p", "al-detail", "Har ghante ka sawaal / quiz browser push se aata hai, jo is app ke andar nahi chal sakta. Wo tumhare Chrome ya home-screen wale Prep se aata hai. Wo wala band mat karna: dono saath chalenge."));
    body.appendChild(info);
  }

  async function load(body) {
    if(window.prepNative && window.prepNative.isNative() && window.prepNative.pin()) return drawNative(body);
    const pp = PP(), c = { supported: pp.supported, perm: "Notification" in window ? Notification.permission : "denied" };
    try{
      if(pp.supported){
        c.cfg = await pp.api();
        c.sub = c.cfg.configured ? await pp.current(c.cfg) : null;
        if(c.sub){
          c.data = await pp.control(c.sub, { action: "status" });
          if(c.data.registered === false){ await pp.register(c.sub); c.healed = true; c.data = await pp.control(c.sub, { action: "status" }); }
        }
      }
    }catch(e){ c.error = e; }
    draw(body, c);
  }

  function draw(body, c) {
    body.innerHTML = "";
    const d = diagnose(c), data = c.data && c.data.registered ? c.data : null, pp = PP();

    /* 1. status */
    const card = el("div", "pbox al-status al-" + d.level);
    const head = el("div", "al-head"); head.append(el("span", "al-dot"), el("strong", null, d.title));
    card.append(head, el("p", "al-detail", d.detail));
    const fix = {
      enable: () => act("Notification ON karo", "pbtn", () => pp.enable(), "ON ho gaya"),
      reload: () => act("Dobara check karo", "pbtn", async () => {}),
      resume: () => act("Chalu karo", "pbtn", () => pp.control(c.sub, { action: "settings", settings: { on: true } }), "Chalu"),
      unsnooze: () => act("Abhi chalu karo", "pbtn", () => pp.control(c.sub, { action: "unsnooze" }), "Chalu"),
      reset: () => act("Band karke phir ON karo", "pbtn", async () => { await pp.disable(); await pp.enable(); }, "Dobara ON ho gaya"),
    }[d.action];
    if(fix) card.appendChild(fix());
    body.appendChild(card);
    if(!data) { body.appendChild(help()); return; }

    /* 2. at a glance */
    const lastOk = data.log.find(x => x.sent > 0);
    const g = el("div", "al-glance");
    [["Devices", String(data.devices.length)], ["Last bheji", lastOk ? ago(lastOk.t) : "abhi tak nahi"], ["Agli", data.settings.on ? when(data.nextAt) : "Pause"]]
      .forEach(([l, v]) => { const x = el("div"); x.append(el("b", null, v), el("span", null, l)); g.appendChild(x); });
    body.appendChild(g);
    body.appendChild(timerBox(data.tick, data.now));

    /* 3. controls: every change is saved on the server at once */
    const s = data.settings, save = patch => pp.control(c.sub, { action: "settings", settings: patch }).then(() => { P.toast("Save ho gaya"); reload(); }).catch(() => P.toast("Save nahi hua", 4000));
    const ctl = el("div", "pbox"); ctl.appendChild(el("h3", null, "Control"));
    const row = (label, node, hint) => { const r = el("div", "al-row"); const t = el("div", "al-lab"); t.appendChild(el("span", null, label)); if(hint) t.appendChild(el("small", null, hint)); r.append(t, node); ctl.appendChild(r); };
    row("Notification", btn(s.on ? "Pause karo" : "Chalu karo", "pbtn ghost", () => save({ on: !s.on })), s.on ? "Abhi chalu hain" : "Abhi pause hain");
    // its own block: the three buttons sit on one line under the label instead of squeezing beside it
    const snzRow = el("div", "al-row"), snzLab = el("div", "al-lab"), snz = el("div", "al-acts");
    snzRow.style.cssText = "flex-direction:column;align-items:stretch;gap:6px"; snz.style.margin = "0";
    snzLab.append(el("span", null, "Abhi ke liye chup"), el("small", null, "Notification ke \u201c1 ghanta chup\u201d button jaisa"));
    [1, 3, 6].forEach(h => snz.appendChild(act(h + " ghante", "pbtn ghost", () => pp.control(c.sub, { action: "snooze", hours: h }), h + " ghante chup")));
    snzRow.append(snzLab, snz); ctl.appendChild(snzRow);
    row("Sawaal kab", select(EVERY, s.every, v => save({ every: v }), "Kitni der mein"), "Clock ke ghanton par (jaise 12 PM, 6 PM). Chup ghante chhod diye jaate hain");
    row("Quiz kab", select(QUIZ, s.quizEvery, v => save({ quizEvery: v }), "Quiz kitni der mein"), "Sirf us ghante jab notification ka time ho");
    row("Chup raho se", select(HOURS, s.quietFrom, v => save({ quietFrom: v }), "Chup hone ka time"));
    row("Chup raho tak", select(HOURS, s.quietTo, v => save({ quietTo: v }), "Chup rehne ka end time"), "India time (IST). Dono barabar = kabhi chup nahi");
    body.appendChild(ctl);

    /* 4. this phone and the others */
    const dev = el("div", "pbox"); dev.appendChild(el("h3", null, "Devices"));
    const acts = el("div", "al-acts");
    acts.append(
      act("Test notification bhejo", "pbtn", async () => { const r = await pp.test(c.sub); if(!r.ok) throw new Error("Nahi gaya — band karke dobara ON karo"); }, "Test bhej diya — phone dekho"),
      act("Is device par band karo", "pbtn ghost danger", () => pp.disable(), "Band ho gaya"));
    dev.appendChild(acts);
    data.devices.forEach(x => {
      const r = el("div", "al-row"), t = el("div", "al-lab");
      t.append(el("span", null, x.label), el("small", null, "Joda: " + day(x.added)));
      r.appendChild(t);
      if(x.current) r.appendChild(el("span", "al-tag", "Ye device"));
      else r.appendChild(act("Hatao", "pbtn ghost danger", () => pp.control(c.sub, { action: "remove", id: x.id }), "Hata diya"));
      dev.appendChild(r);
    });
    body.appendChild(dev);

    /* 5. history */
    const his = el("div", "pbox"); his.appendChild(el("h3", null, "History"));
    if(!data.log.length) his.appendChild(el("p", "al-detail", "Abhi koi notification nahi bheji gayi. Test bhej ke dekho."));
    data.log.forEach(x => {
      const r = el("div", "al-row al-log" + (x.sent > 0 ? "" : " bad")), t = el("div", "al-lab");
      const res = x.sent > 0 ? x.sent + "/" + x.total + " device ko gayi" : x.total === 0 ? "koi device registered nahi tha" : x.removed ? "phone hata diya (expire)" : "fail" + (x.err && x.err.status ? " (" + x.err.status + ")" : "");
      t.append(el("span", null, (KIND[x.kind] || x.kind) + " · " + res), el("small", null, when(x.t) + (x.src === "manual" ? " · manual" : "")));
      r.appendChild(t); his.appendChild(r);
    });
    if(data.log.length) his.appendChild(act("History saaf karo", "pbtn ghost", () => pp.control(c.sub, { action: "clear-log" }), "Saaf"));
    body.appendChild(his);
    const apk = el("div", "pbox"); apk.appendChild(el("h3", null, "Android app (atka hua card)"));
    apk.appendChild(el("p", "al-detail", "Notification bar me hamesha: aaj ka practice, abhi revise karne wala sawaal aur \u201cAata hai / Nahi aata\u201d buttons. Browser me aisa atka hua notification nahi ban sakta."));
    const dl = el("a", "pbtn", "Android app download karo"); dl.href = "/PrepChecklist.apk"; dl.setAttribute("download", ""); dl.style.cssText = "display:inline-block;text-decoration:none"; apk.appendChild(dl);
    apk.appendChild(el("p", "al-detail", "File kholo, \u201cUnknown sources / is source se install\u201d allow karo. Phir app me Me \u2192 Sync me apna code daalo, yahan Alerts me \u201cChalu karo\u201d dabao."));
    body.appendChild(apk);
    body.appendChild(help());
  }

  /* The timer that triggers every send. GitHub's scheduler runs a few times a day, so the reliable one is an outside pinger on /api/cron?tick=1. */
  function timerBox(tick, now) {
    const age = tick ? now - tick : Infinity, level = !tick ? "bad" : age <= 20 * 60000 ? "ok" : age <= 3 * 3600000 ? "warn" : "bad";
    const url = location.origin + "/api/cron?tick=1";
    const line = !tick ? "Server ka timer ek baar bhi chalta nahi dikha." : level === "ok" ? "Timer theek chal raha hai (" + ago(tick) + " chala)." : "Timer dheema hai (" + ago(tick) + " chala): kuch notification chhoot sakti hain.";
    const card = el("div", "pbox al-status al-" + level), head = el("div", "al-head");
    head.append(el("span", "al-dot"), el("strong", null, "Server ka timer")); card.append(head, el("p", "al-detail", line));
    const d = el("details", "al-help"); d.open = level !== "ok";
    d.appendChild(el("summary", null, "Timer pakka karo (3 minute, ek baar)"));
    d.appendChild(el("p", "al-detail", "Notification tabhi aati hai jab server ka timer chalta hai. GitHub ka timer din me kuch hi baar chalta hai (har 10 minute likha ho tab bhi), isliye kai ghante ki notification chhoot jaati hain. Koi bhi free pinger neeche ka link har 10 minute kholega to server khud dekhega ab kya bhejna hai, aur ek ghante me ek hi baar bhejega."));
    const row = el("div", "al-row"), code = el("code", "al-url", url), copy = btn("Copy", "pbtn ghost");
    copy.addEventListener("click", async () => { try{ await navigator.clipboard.writeText(url); P.toast("Copy ho gaya"); }catch(e){ P.toast("Copy nahi hua, haath se chuno", 4000); } });
    row.append(code, copy); d.appendChild(row);
    const ul = el("ul");
    ["Aasan: cron-job.org ya UptimeRobot par free account, naya job, ye link, har 10 minute.",
     "Ya Google se: script.google.com par naya project, function tick() { UrlFetchApp.fetch(\"" + url + "\"); }, phir Triggers me tick ko \u201cEvery 10 minutes\u201d par lagao."].forEach(t => ul.appendChild(el("li", null, t)));
    d.appendChild(ul); card.appendChild(d); return card;
  }

  function help() {
    const d = el("details", "pbox al-help"); d.appendChild(el("summary", null, "Notification nahi aa rahi? Ye dekho"));
    const ul = el("ul");
    ["Upar 'Server ka timer' laal ya peela hai? Notification isi wajah se kam aati hain: wahan likha timer pakka karo.",
     "Installed app se kholo: iPhone par Safari tab se nahi chalti, Share → Add to Home Screen zaroori hai (iOS 16.4+).",
     "Phone Settings mein is app/browser ki notification Allow honi chahiye aur Do Not Disturb band.",
     "Android par battery saver ya 'app sleep' notifications rok sakta hai: is app ko 'Unrestricted' karo.",
     "Chup ghante (upar Control mein) ke dauran kuch nahi aata, aur 'Pause' mein bhi nahi.",
     "Test notification chalti hai par asli nahi aati? History mein dekho ki server ne bheji ya nahi.",
     "Browser data ya app delete karne ke baad ek baar yahan aakar ON karna padta hai."].forEach(t => ul.appendChild(el("li", null, t)));
    d.appendChild(ul); return d;
  }

  P.mods.alerts = { render(root) {
    root.innerHTML = "";
    root.appendChild(P.header("Alerts", null, "Notification ka poora control: status, schedule, devices aur history."));
    host = el("div"); host.appendChild(el("p", "al-detail", "Check ho raha hai…")); root.appendChild(host);
    load(host);
  } };
})();
