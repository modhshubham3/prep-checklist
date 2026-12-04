/* Study notifications: deep links from a tap, and the bell (opens #/alerts). The control center is js/alerts.js,
   the subscription code js/push-client.js.
   /?q=<id> opens that question's card; /?quiz=<id>,<id> opens the 2-question quiz. */
(() => {
  const $ = id => document.getElementById(id);
  const toast = m => { const t = $("toast"); if(!t) return; t.textContent = m; t.classList.add("on"); setTimeout(() => t.classList.remove("on"), 3200); };

  /* ---- deep links ---- */
  // Always cleans the URL when done (also for unknown ids), so a bad link can never fire again on reload or Back.
  function go(raw, fromHash){
    let u; try{ u = new URL(raw, location.href); }catch(e){ return; }
    let sp = u.searchParams;
    if(!/(^|&)(q|quiz|drill|py)=/.test(u.search.slice(1)) && fromHash) sp = new URLSearchParams(fromHash);     // legacy "#/answers?drill=..." links
    const q = sp.get("q"), quiz = sp.get("quiz"), drill = sp.get("drill"), py = sp.get("py");
    try{
      if(py){ P.nav("#/py"); return; }                                  // the Android card: "Lesson kholo"
      if(drill){ const t = drill.split(",").filter(x => /^[a-z]{2,10}$/.test(x)).slice(0, 6); const c = (sp.get("c") || "").slice(0, 40); if(window.prepDrill && window.prepDrill(t, c ? "Interview: " + c : "Interview prep")) return; }
      if(quiz){ const ids = quiz.split(",").filter(x => /^[a-z0-9]+$/.test(x)).slice(0, 5); if(ids.length && window.prepQuiz && window.prepQuiz(ids)) return; }
      if(q && /^[a-z0-9]+$/.test(q) && window.prepOpenCard && window.prepOpenCard(q)) return;
    }finally{ clean(); }
  }
  function clean(){
    try{
      let h = location.hash; const i = h.indexOf("?"); if(i > -1) h = h.slice(0, i);
      history.replaceState(null, "", location.pathname + h);
    }catch(e){}
  }
  go(location.href, window.prepBootHashQuery);
  window.routeUrl = u => go(u, null);                 // the Android app: a tap on its pinned card names a page ("/?q=ID")
  if("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", e => { if(e.data && e.data.open) go(e.data.open); });

  /* ---- bell: opens the Alerts screen (js/alerts.js); the bell and the Me row mirror this phone's subscription ---- */
  const PP = window.prepPush, supported = !!(PP && PP.supported);
  const bell = $("bellbtn");   // static in index.html: no late insert, no layout shift
  const rowTxt = $("notifyrowtxt"), rowDot = document.querySelector("#notifyrow .bell-i");
  const mark = on => { bell.classList.toggle("on", !!on); if(rowDot) rowDot.classList.toggle("on", !!on); if(rowTxt) rowTxt.textContent = on ? "ON \u2014 control yahin se" : supported ? "Band hai" : "Is browser mein nahi chalti"; };
  mark(false);
  bell.addEventListener("click", () => P.nav("#/alerts"));
  // On every open: show whether this phone is subscribed, and put it back on the server if the server forgot it
  // (it drops a phone after a 404/410 while the browser still says ON). Idempotent.
  const refresh = () => supported && PP.getSub().then(s => { mark(s); return s; });
  const first = refresh();
  if(first) first.then(s => { if(s) PP.register(s).catch(() => {}); }).catch(() => {});
  window.addEventListener("prep-push", refresh);      // fired by push-client.js after ON / OFF

  /* ---- quiz launch card ---- */
  const qb = $("quizopen");
  if(qb) qb.addEventListener("click", () => {
    const BUILT = (typeof CHEAT2 !== "undefined" ? CHEAT2 : []).filter(g => !/coding round/i.test(g.g));
    const ids = [];
    const pool = BUILT.slice().sort(() => Math.random() - .5).slice(0, 2);
    pool.forEach(g => { const it = g.items[Math.floor(Math.random() * g.items.length)]; ids.push(window.prepKey ? window.prepKey(it.q) : null); });
    const ok = ids.every(Boolean) && window.prepQuiz(ids.map(k => k.slice(2)));
    if(!ok) toast("Quiz nahi khul paaya");
  });
})();
