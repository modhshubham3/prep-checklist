/* Push subscription core, no UI: window.prepPush. Used by the Alerts screen (js/alerts.js) and the bell (js/notify.js).
   The server side is api/push.js. A phone is "registered" when its subscription is stored there; only a registered
   phone can read or change the settings (its own endpoint is the key, there is no login). */
(() => {
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const syncCode = () => { try{ return localStorage.getItem("prep-sync-key") || undefined; }catch(e){ return undefined; } };
  const b64 = s => { const p = "=".repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from([...r].map(c => c.charCodeAt(0))); };
  const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

  // GET with no body, POST with one; resolves to the JSON plus _ok (HTTP status was 2xx)
  const api = body => fetch("/api/push", body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined)
    .then(r => r.json().then(j => Object.assign(j, { _ok: r.ok })));

  const getSub = async () => { const reg = await navigator.serviceWorker.ready; return reg.pushManager.getSubscription(); };

  // This browser's subscription. One made with other VAPID keys can never receive anything: drop it and start over.
  async function current(cfg) {
    let sub = await getSub();
    if(sub && sub.options && sub.options.applicationServerKey && b64url(sub.options.applicationServerKey) !== cfg.publicKey){
      try{ await api({ unsubscribe: true, endpoint: sub.endpoint }); await sub.unsubscribe(); }catch(e){}
      sub = null;
    }
    return sub;
  }

  // Ask permission, subscribe, and register this phone on the server.
  async function enable() {
    const cfg = await api();
    if(!cfg.configured) throw new Error("Server par notification set nahi hai");
    const perm = await Notification.requestPermission();
    if(perm !== "granted") throw new Error("Permission nahi mili");
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(cfg.publicKey) });
    const r = await api({ subscription: sub.toJSON(), sync: syncCode() });
    if(!r._ok) throw new Error(r.error || "Save nahi hua");
    window.dispatchEvent(new Event("prep-push"));
    return sub;
  }

  // Turn this phone off (server and browser).
  async function disable() {
    const sub = await getSub();
    if(sub){ await api({ unsubscribe: true, endpoint: sub.endpoint }); await sub.unsubscribe(); }
    window.dispatchEvent(new Event("prep-push"));
  }

  const test = sub => api({ test: true, subscription: sub.toJSON() });
  // Alerts screen calls: { action: "status" | "settings" | "remove" | "clear-log", ... }
  const control = (sub, body) => api(Object.assign({ subscription: sub.toJSON() }, body));
  // Idempotent: puts this phone (back) on the server if it was dropped (the server forgets a phone after a 404/410)
  const register = sub => api({ subscription: sub.toJSON(), sync: syncCode() });

  window.prepPush = { supported, api, getSub, current, enable, disable, test, control, register, syncCode };
})();
