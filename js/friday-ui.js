/* F.R.I.D.A.Y. — the chat panel. Opens from the arc-reactor button in the app bar (or Alt+F). Friday is on top of the chat
   (header + the first message is always hers). Brain/logic: js/friday-brain.js. */
(() => {
  "use strict";
  const F = window.Friday; if(!F) return;
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if(cls) e.className = cls; if(text != null) e.textContent = text; return e; };
  const reduce = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- the arc reactor (also used as Friday's avatar) ---------- */
  const reactor = cls => '<svg class="arc ' + (cls || "") + '" viewBox="0 0 48 48" aria-hidden="true"><circle class="arc-o" cx="24" cy="24" r="21"/><g class="arc-spin"><circle class="arc-d" cx="24" cy="24" r="15.5"/></g><path class="arc-t" d="M24 12.5 L34.5 30 L13.5 30 Z"/><circle class="arc-c" cx="24" cy="24" r="4.6"/></svg>';
  F.reactor = reactor;

  /* ---------- tiny safe formatter: **bold**  _italic_  ~~strike~~  `code`  newlines ---------- */
  const fmt = t => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/~~([^~]+)~~/g, "<s>$1</s>").replace(/(^|[\s(])_([^_]+)_(?=[\s.,;:!?)]|$)/g, "$1<i>$2</i>").replace(/\n/g, "<br>");
  const plain = t => String(t).replace(/\*\*|~~|`|(^|\s)_|_(?=[\s.,;:!?]|$)/g, "$1");

  /* ---------- DOM ---------- */
  const btn = $("frbtn") || (() => {
    const b = el("button", "abtn frbtn"); b.type = "button"; b.id = "frbtn"; b.setAttribute("aria-haspopup", "dialog");
    b.setAttribute("aria-label", "F.R.I.D.A.Y. assistant kholo (Alt+F)"); b.innerHTML = reactor("sm");
    const row = document.querySelector(".toprow"); if(row) row.insertBefore(b, row.firstChild); return b;
  })();

  const panel = el("div", "frpanel"); panel.id = "friday"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true"); panel.setAttribute("aria-labelledby", "frtitle");
  panel.innerHTML =
    '<div class="fr-card">' +
      '<header class="fr-head"><span class="fr-logo">' + reactor("lg") + '</span>' +
        '<div class="fr-id"><h2 id="frtitle">F.R.I.D.A.Y.</h2><small><i class="fr-dot" aria-hidden="true"></i><span id="frstatus">ONLINE · LOCAL MODE</span></small></div>' +
        '<button type="button" class="fr-ib" id="frtts" aria-pressed="false" aria-label="Friday ki awaaz (speak)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path class="fr-wave" d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/></svg></button>' +
        '<button type="button" class="fr-ib" id="frclear" aria-label="Chat saaf karo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg></button>' +
        '<button type="button" class="fr-ib" id="frclose" aria-label="Band karo (Esc)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
      '</header>' +
      '<div class="fr-scan" aria-hidden="true"></div>' +
      '<div class="fr-msgs" id="frmsgs" role="log" aria-live="polite" aria-label="Friday ke saath chat"></div>' +
      '<div class="fr-quick" id="frquick" role="group" aria-label="Quick commands"></div>' +
      '<form class="fr-form" id="frform" autocomplete="off">' +
        '<button type="button" class="fr-ib fr-mic" id="frmic" aria-pressed="false" aria-label="Bolkar poochho (mic)"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/></svg></button>' +
        '<textarea id="frinput" rows="1" maxlength="600" placeholder="Boss, kya order hai?" aria-label="Friday ko message likho" enterkeyhint="send"></textarea>' +
        '<button type="submit" class="fr-send" id="frsend" aria-label="Bhejo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>' +
      '</form>' +
    '</div>';
  document.body.appendChild(panel);
  const msgsEl = $("frmsgs"), input = $("frinput"), form = $("frform"), statusEl = $("frstatus");

  /* ---------- messages ---------- */
  let busy = false;
  const scrollDown = () => { msgsEl.scrollTop = msgsEl.scrollHeight; };
  function addMsg(who, text, chips, opts = {}){
    const row = el("div", "fr-m " + (who === "f" ? "fr-f" : "fr-u") + (opts.fresh && !reduce() ? " fresh" : ""));
    if(who === "f"){ const av = el("span", "fr-av"); av.innerHTML = reactor("xs"); row.appendChild(av); }
    const col = el("div", "fr-b"); const b = el("div", "fr-t"); b.innerHTML = fmt(text); col.appendChild(b);
    if(chips && chips.length){
      const cr = el("div", "fr-chips");
      chips.forEach(c => { const x = el("button", "fr-chip", c.label); x.type = "button"; x.addEventListener("click", () => { if(x.disabled) return; x.disabled = true; x.classList.add("used"); runAction(c.action); }); cr.appendChild(x); });
      col.appendChild(cr);
    }
    row.appendChild(col); msgsEl.appendChild(row); scrollDown();
    return row;
  }
  function think(){ const row = el("div", "fr-m fr-f fr-think"); const av = el("span", "fr-av"); av.innerHTML = reactor("xs spinning"); const b = el("div", "fr-b"); const t = el("div", "fr-t"); t.innerHTML = '<span class="fr-dots" aria-label="Friday soch rahi hai"><i></i><i></i><i></i></span>'; b.appendChild(t); row.append(av, b); msgsEl.appendChild(row); scrollDown(); return row; }

  const remember = (who, t) => { F.msgs.push({ who, t }); F.msgs = F.msgs.slice(-60); F.save(); };
  function say(text, chips, opts){ addMsg("f", text, chips, Object.assign({ fresh: true }, opts)); remember("f", text); speak(text); }
  function setStatus(){ statusEl.textContent = F.remote === "on" ? "ONLINE · LINKED" : "ONLINE · LOCAL MODE"; }

  async function runAction(a){
    if(!a) return;
    if(a.type === "cmd"){ send(a.text); return; }
    const out = F.exec(a); say(out, a.type === "nav" ? [] : []);
  }

  async function send(text){
    text = String(text || "").trim(); if(!text || busy) return;
    busy = true; $("frsend").disabled = true;
    addMsg("u", text); remember("u", text); input.value = ""; grow();
    const th = think(); const t0 = performance.now();
    let r; try{ r = await F.ask(text); }catch(e){ r = F.offlineReply(); }
    const wait = reduce() ? 0 : Math.max(0, 380 - (performance.now() - t0));     // a short "thinking" beat — feels like an assistant, not a form
    setTimeout(() => { th.remove(); say(r.text, r.chips); setStatus(); busy = false; $("frsend").disabled = false; if(panel.classList.contains("on")) input.focus({ preventScroll: true }); }, wait);
  }

  /* ---------- quick commands ---------- */
  [["Status", "status"], ["Aaj ka plan", "aaj ka plan"], ["Jobs", "jobs"], ["Weekly", "weekly review"], ["Kahan atka", "kahan atka"], ["Tasks", "tasks"], ["Help", "help"]].forEach(([l, c]) => {
    const b = el("button", "fr-q", l); b.type = "button"; b.addEventListener("click", () => send(c)); $("frquick").appendChild(b);
  });

  /* ---------- input ---------- */
  function grow(){ input.style.height = "auto"; input.style.height = Math.min(120, input.scrollHeight) + "px"; }
  input.addEventListener("input", grow);
  input.addEventListener("keydown", e => { if(e.key === "Enter" && !e.shiftKey && !e.isComposing){ e.preventDefault(); send(input.value); } });
  form.addEventListener("submit", e => { e.preventDefault(); send(input.value); });

  /* ---------- voice out ---------- */
  const synth = window.speechSynthesis; let voice = null;
  function pickVoice(){ if(!synth) return; const vs = synth.getVoices(); voice = vs.find(v => /en-IN/i.test(v.lang) && /female|heera|neerja|veena|google/i.test(v.name)) || vs.find(v => /en-IN/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null; }
  if(synth){ pickVoice(); try{ synth.addEventListener("voiceschanged", pickVoice); }catch(e){} }
  function speak(text){
    if(!F.tts || !synth) return;
    try{ synth.cancel(); const u = new SpeechSynthesisUtterance(plain(text).replace(/[•→⚠✓★]/g, " ").slice(0, 600)); u.lang = voice ? voice.lang : "en-IN"; if(voice) u.voice = voice; u.rate = 1.02; u.pitch = 1.05; synth.speak(u); }catch(e){}
  }
  const ttsBtn = $("frtts");
  const paintTts = () => { ttsBtn.setAttribute("aria-pressed", F.tts ? "true" : "false"); ttsBtn.classList.toggle("on", !!F.tts); };
  if(!synth) ttsBtn.hidden = true;
  ttsBtn.addEventListener("click", () => { F.tts = !F.tts; F.save(); paintTts(); if(!F.tts && synth) synth.cancel(); else speak("Voice online, " + "Boss."); });
  paintTts();

  /* ---------- voice in ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; const micBtn = $("frmic"); let rec = null, listening = false;
  if(!SR) micBtn.hidden = true;
  function stopMic(){ listening = false; micBtn.classList.remove("on"); micBtn.setAttribute("aria-pressed", "false"); try{ rec && rec.stop(); }catch(e){} }
  micBtn.addEventListener("click", () => {
    if(listening) return stopMic();
    try{
      rec = new SR(); rec.lang = "en-IN"; rec.interimResults = true; rec.continuous = false;
      rec.onresult = e => { let t = "", fin = false; for(let i = e.resultIndex; i < e.results.length; i++){ t += e.results[i][0].transcript; if(e.results[i].isFinal) fin = true; } input.value = t; grow(); if(fin){ stopMic(); send(t); } };
      rec.onerror = () => stopMic(); rec.onend = () => stopMic();
      rec.start(); listening = true; micBtn.classList.add("on"); micBtn.setAttribute("aria-pressed", "true");
    }catch(e){ stopMic(); }
  });

  /* ---------- open / close (focus trap, inert background, Esc) ---------- */
  const FOCUSABLE = 'button:not([disabled]):not([hidden]),textarea:not([disabled]),input:not([disabled])';
  let opener = null; const inerted = new Set();
  const isOpen = () => panel.classList.contains("on");
  function renderHistory(){
    msgsEl.replaceChildren();
    F.msgs.slice(-30).forEach(m => addMsg(m.who, m.t));
  }
  function open(from){
    if(isOpen()) return;
    opener = from || document.activeElement; if(opener && !opener.isConnected) opener = btn;
    [...document.body.children].forEach(n => { if(n === panel || n.id === "toast" || /^(SCRIPT|STYLE)$/i.test(n.tagName) || n.inert) return; n.inert = true; inerted.add(n); });
    panel.classList.add("on"); document.body.classList.add("fr-open"); btn.setAttribute("aria-expanded", "true");
    renderHistory(); setStatus();
    const day = new Date().toLocaleDateString("en-CA");
    if(F.briefDay !== day || !F.msgs.length){ F.briefDay = day; F.save(); const s = F.snapshot(); say(F.msgs.length ? F.brief() : "**F.R.I.D.A.Y. online.** " + F.brief() + "\n\nAap order dijiye, " + (Math.random() < .5 ? "Boss" : "Sir") + " — 'help' bolein to meri list dikha dungi.", [{ label: "Status report", action: { type: "cmd", text: "status" } }, { label: "Aaj ka plan", action: { type: "cmd", text: "aaj ka plan" } }].concat(s.ready && s.jobs.due.length ? [{ label: "Jobs due", action: { type: "cmd", text: "jobs" } }] : [])); }
    setTimeout(() => { scrollDown(); input.focus({ preventScroll: true }); }, 30);
  }
  function close(){
    if(!isOpen()) return;
    stopMic(); if(synth) synth.cancel();
    panel.classList.remove("on"); document.body.classList.remove("fr-open"); btn.setAttribute("aria-expanded", "false");
    inerted.forEach(n => { n.inert = false; }); inerted.clear();
    const back = opener && opener.isConnected && !opener.closest("[inert]") ? opener : btn; setTimeout(() => { try{ back.focus({ preventScroll: true }); }catch(e){} }, 0);
  }
  F.open = open; F.close = close; F.isOpen = isOpen;
  btn.addEventListener("click", () => (isOpen() ? close() : open(btn)));
  $("frclose").addEventListener("click", close);
  $("frclear").addEventListener("click", () => { if(!confirm("Chat history saaf kar dein? (Tasks aur memory bachi rahengi)")) return; F.msgs = []; F.briefDay = ""; F.save(); msgsEl.replaceChildren(); F.briefDay = new Date().toLocaleDateString("en-CA"); F.save(); say("Chat saaf, " + (Math.random() < .5 ? "Boss" : "Sir") + ". Naya page.", [{ label: "Status report", action: { type: "cmd", text: "status" } }]); });
  panel.addEventListener("click", e => { if(e.target === panel) close(); });
  window.addEventListener("keydown", e => {
    if(e.altKey && !e.ctrlKey && !e.metaKey && e.code === "KeyF"){ e.preventDefault(); e.stopImmediatePropagation(); isOpen() ? close() : open(document.activeElement); return; }
    if(!isOpen()) return;
    if(e.key === "Escape"){ e.preventDefault(); e.stopImmediatePropagation(); close(); }
    else if(e.altKey && /^Digit[1-5]$/.test(e.code)){ e.preventDefault(); e.stopImmediatePropagation(); }
    else if(e.key === "Tab"){
      const f = [...panel.querySelectorAll(FOCUSABLE)].filter(n => n.offsetWidth || n.offsetHeight); if(!f.length) return;
      const first = f[0], last = f[f.length - 1], a = document.activeElement;
      if(!panel.contains(a)){ e.preventDefault(); first.focus(); } else if(e.shiftKey && a === first){ e.preventDefault(); last.focus(); } else if(!e.shiftKey && a === last){ e.preventDefault(); first.focus(); }
    }
  }, true);

  /* ---------- Home card: Friday's one-line briefing ---------- */
  F.homeCard = () => {
    const c = el("div", "frhome"); c.setAttribute("role", "region"); c.setAttribute("aria-label", "Friday ki briefing");
    const lg = el("span", "frhome-i"); lg.innerHTML = reactor("md"); const tx = el("div", "frhome-t"); tx.append(el("small", null, "F.R.I.D.A.Y."), el("p", null, F.oneLiner()));
    const go = el("button", "frhome-go", "Baat karo"); go.type = "button"; go.addEventListener("click", () => open(go));
    c.append(lg, tx, go); return c;
  };
  // Home was rendered before this script ran: render it once more so the briefing card shows up.
  try{ const h = document.getElementById("m-home"); if(h){ h._dirty = true; if(window.P && P.route) P.route(); } }catch(e){}
})();
