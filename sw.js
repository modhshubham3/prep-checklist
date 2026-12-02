// Offline support for the prep app.
//
// Same-origin files: cache-first with background revalidation (stale-while-revalidate). A launch never waits on
// the network; the fresh copy is stored for the next launch. Bump CACHE on every deploy so the precache is rebuilt.
// The QR library CDN: cache-first. The sync / push APIs are never cached: progress must always be live.
const CACHE = "prep-v18";
const SHELL = [
  "/", "/index.html",
  "/css/style.css", "/css/skin.css", "/css/platform.css", "/css/lamplight.css", "/css/mascot.css", "/css/friday.css",
  "/js/data.js", "/js/answers.js", "/js/migrate.js", "/js/viz.js", "/js/app.js", "/js/shell.js",
  "/js/lab-data.js", "/js/learn-data.js", "/js/decide-data.js", "/js/platform-core.js", "/js/mascot.js", "/js/friday-brain.js", "/js/friday-ui.js", "/js/scenes.js", "/js/learn.js", "/js/lab.js", "/js/decide.js", "/js/py.js",
  "/js/platform.js", "/js/notify.js", "/js/feel.js",
  "/fonts/Figtree.woff2", "/fonts/BricolageGrotesque.woff2", "/fonts/JetBrainsMono.woff2",
  "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/apple-touch-icon.png"
];

// Precache file by file, bypassing the HTTP cache ({cache:"reload"}), so a deploy never stores stale copies.
// One missing file must not abort the install (cache.addAll rejects as a whole): it is logged and the rest still works.
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u =>
    fetch(new Request(u, { cache: "reload" }))
      .then(res => { if (!res.ok) throw new Error("HTTP " + res.status); return c.put(u, res); })
      .catch(err => { console.warn("[sw] precache failed:", u, err && err.message); })
  ))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === location.origin && url.pathname.startsWith("/api/")) return;

  if (url.origin === location.origin) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(req, { ignoreSearch: true });
      const net = fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }                 // instant launch; refresh in the background
      const res = await net;
      if (res) return res;
      // Offline and not cached: only a page navigation falls back to the app shell. A script/style/image must fail
      // normally (serving index.html as JS would be a worse error than a missing file).
      if (req.mode === "navigate") return (await c.match("/index.html")) || (await c.match("/")) || Response.error();
      return Response.error();
    }));
    return;
  }

  if (/cdnjs\.cloudflare\.com$/.test(url.hostname)) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok || res.type === "opaque") { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }))
    );
  }
});

// Study notifications: the server sends { title, body, url, tag, actions, mark }; a tap opens that question or quiz, and the
// buttons mark the question (haan / thoda / naa) without opening the app.
const LABEL = { haan: "Haan bhai", thoda: "Thoda thoda", naa: "Naa bhai" };

self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) {}
  const opts = {
    body: d.body || "", tag: d.tag || "prep", renotify: true,
    icon: "/icons/icon-192.png", badge: "/icons/icon-192.png", vibrate: [120, 60, 120],
    data: { url: d.url || "/", mark: d.mark || null }
  };
  if (Array.isArray(d.actions) && d.actions.length) opts.actions = d.actions.slice(0, 3).map(a => ({ action: String(a.action), title: String(a.title).slice(0, 24) }));
  e.waitUntil(self.registration.showNotification(d.title || "Prep", opts));
});

self.addEventListener("notificationclick", e => {
  const n = e.notification, data = n.data || {};
  n.close();
  if (LABEL[e.action] && data.mark) {
    // A button: write the mark, then confirm in a notification that closes itself.
    e.waitUntil((async () => {
      let ok = false;
      try {
        const r = await fetch("/api/mark", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: data.mark.id, v: e.action, exp: data.mark.exp, sig: data.mark.sig }) });
        ok = r.ok;
      } catch (x) {}
      await self.registration.showNotification(ok ? "Mark ho gaya: " + LABEL[e.action] : "Mark nahi hua", {
        body: ok ? "Aage ke sawaal isi hisaab se aayenge." : "Net check karke app kholo.", tag: n.tag + "-done", silent: true,
        icon: "/icons/icon-192.png", badge: "/icons/icon-192.png"
      });
      await new Promise(r => setTimeout(r, 3500));
      (await self.registration.getNotifications({ tag: n.tag + "-done" })).forEach(x => x.close());
    })());
    return;
  }
  const url = data.url || "/";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    for (const c of list) {
      if ("focus" in c) { c.postMessage({ open: url }); return c.focus(); }
    }
    return self.clients.openWindow(url);
  }));
});

// The browser can replace a phone's push address at any time. Without this the server's copy goes stale, the server forgets the
// phone (404/410) and notifications stop for good until the app is opened and turned on again.
const b64 = s => { const p = "=".repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from([...r].map(c => c.charCodeAt(0))); };
self.addEventListener("pushsubscriptionchange", e => {
  e.waitUntil((async () => {
    try {
      const cfg = await (await fetch("/api/push")).json();
      if (!cfg.publicKey) return;
      const sub = await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(cfg.publicKey) });
      await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscription: sub.toJSON() }) });
    } catch (x) {}
  })());
});
