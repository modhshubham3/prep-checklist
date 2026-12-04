/* The Android app (a thin shell around this site, android-app/) adds two things this file talks to:
   Capacitor.Plugins.Pin       the pinned card: start({origin, key: sync code}), stop(), state()
   Capacitor.Plugins.AppUpdate the app's own update: info(), install({url, sha256}); the site serves PrepChecklist.apk and apk.json
   In a normal browser neither exists and nothing here does anything. */
(() => {
  const cap = () => { try{ return window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform() ? Capacitor.Plugins : null; }catch(e){ return null; } };
  const pin = () => { const c = cap(); return c && c.Pin || null; };
  const upd = () => { const c = cap(); return c && c.AppUpdate || null; };
  const syncCode = () => { try{ return localStorage.getItem("prep-sync-key") || ""; }catch(e){ return ""; } };
  window.prepNative = { isNative: () => !!cap(), pin, syncCode };

  /* The sync code may change (joined from another phone): keep the pinned card on the right record. */
  (async () => {
    const p = pin(); if(!p) return;
    try{ const st = await p.state(), code = syncCode(); if(st && st.on && code) await p.start({ origin: location.origin, key: code }); }catch(e){}
  })();

  /* ---- in-app update: when apk.json names a newer build than the installed one, a bar offers it ---- */
  let bar = null, newer = null, busy = false;
  const show = (html, btnText, fn) => {
    if(!bar){
      bar = document.createElement("div");
      bar.style.cssText = "position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:9999;display:flex;gap:10px;align-items:center;justify-content:space-between;padding:12px 14px;border-radius:14px;background:#12A383;color:#fff;font:600 14px/1.3 system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.35)";
      document.body.appendChild(bar);
    }
    bar.innerHTML = ""; const t = document.createElement("span"); t.innerHTML = html; bar.appendChild(t);
    if(btnText){ const b = document.createElement("button"); b.textContent = btnText; b.style.cssText = "flex:none;border:0;border-radius:10px;padding:8px 12px;font:700 13px system-ui,sans-serif;background:#fff;color:#0b5e4b"; b.onclick = fn; bar.appendChild(b); }
    bar.hidden = false;
  };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  async function check(){
    const u = upd(); if(!u || busy) return;
    try{
      const me = await u.info(), r = await fetch("/apk.json?ts=" + Date.now(), { cache: "no-store" }); if(!r.ok) return;
      const d = await r.json();
      if(!d || !(d.code > me.code)){ newer = null; return; }
      newer = d;
      show("Naya app version " + esc(d.name || "") + " taiyar hai", "App update karo", install);
    }catch(e){}
  }
  async function install(){
    const u = upd(); if(!u || !newer || busy) return;
    busy = true; show("Download ho raha hai... 0%");
    try{
      if(!u._lis){ u._lis = true;
        u.addListener("progress", ev => show("Download ho raha hai... " + (ev && ev.pct || 0) + "%"));
        u.addListener("done", ev => { busy = false;
          if(ev && ev.ok) show("Download ho gaya. Khuli screen par \u201cUpdate / Install\u201d dabao", "Ok", () => { bar.hidden = true; });
          else show("Update nahi hua (" + esc(String(ev && ev.error || "").slice(0, 60)) + ")", "Phir try karo", install); });
      }
      await u.install({ url: location.origin + "/PrepChecklist.apk", sha256: newer.sha256 || "" });
    }catch(e){
      busy = false; const m = String(e && (e.message || e) || "");
      if(/need_permission/.test(m)) show("Pehle \u201cIs source se install allow\u201d karo. Jo settings khuli, usme allow karke wapas aao", "Phir dabao", install);
      else show("Update nahi hua (" + esc(m.slice(0, 60)) + ")", "Phir try karo", install);
    }
  }
  if(upd()){
    setTimeout(check, 3500);
    setInterval(() => { if(!document.hidden) check(); }, 2 * 60000);
    document.addEventListener("visibilitychange", () => { if(!document.hidden) check(); });
  }
})();
