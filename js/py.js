/* Python Academy tab. The 100-lesson curriculum lives in content/py-lessons/*.json and is built into one page,
   py/academy.html, by `node tools/build-py.js`. That page runs in an iframe so it keeps its own layout and its own
   progress (localStorage key python-academy-v1, separate from the prep progress and not synced across devices).
   The iframe is created once, so switching tabs does not reset the lesson the learner is on.

   The Android app's pinned card also shows the Python progress. The progress itself stays on the device that studied it, so this device
   sends a small summary (lessons done, quiz, hours, joining date) to /api/push { action: "pypush" }, keyed by the sync code; the server keeps one
   per device and the card uses the one furthest along. Nothing is sent without a sync code or without any progress. */
(() => {
  P.mods.py = { render(root){
    if(root.querySelector("iframe")) return;
    root.innerHTML = "";
    const f = document.createElement("iframe");
    f.className = "py-frame"; f.title = "Python Academy"; f.src = "py/academy.html"; f.loading = "lazy";
    root.appendChild(f);
  } };

  const KEY = "python-academy-v1", SUM = "python-academy-sum";
  const get = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
  function summary(){
    let m = null; try{ m = JSON.parse(get(KEY) || "null"); }catch(e){}
    if(!m) return null;
    const d = Object.keys(m.done || {}).map(Number).filter(n => n >= 1 && n <= 100);
    const hrs = (m.log || []).reduce((a, l) => a + (+l.h || 0), 0);
    let q = { qc: 0, qt: 0 }; try{ const s = JSON.parse(get(SUM) || "null"); if(s) q = { qc: s.qc | 0, qt: s.qt | 0 }; }catch(e){}   // quiz totals need the lesson answers: the academy page writes them
    return d.length || hrs ? { d, qc: q.qc, qt: q.qt, hrs, jd: m.jd || "" } : null;
  }
  let last = "", timer = null;
  async function push(){
    const code = get("prep-sync-key"), device = get("prep-device"), py = summary();
    if(!code || !device || !py) return;
    const body = JSON.stringify({ action: "pypush", code, device, py });
    if(body === last) return;
    try{
      const r = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body });
      if(r.ok) last = body;
    }catch(e){}
  }
  const soon = () => { clearTimeout(timer); timer = setTimeout(push, 3000); };
  window.addEventListener("storage", e => { if(e.key === KEY || e.key === SUM) soon(); });     // the academy iframe saved
  document.addEventListener("visibilitychange", () => { if(document.hidden) push(); });
  setTimeout(push, 6000);
  setInterval(push, 10 * 60000);
})();
