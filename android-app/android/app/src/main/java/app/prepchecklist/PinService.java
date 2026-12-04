package app.prepchecklist;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.view.View;
import android.widget.RemoteViews;
import androidx.core.app.NotificationCompat;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The card that stays at the top: today's practice against the target, how much is known, the question to revise next (with
 * "Aata hai" / "Nahi aata" buttons that mark it without opening the app), the weakest topics, and the next follow-up.
 * A foreground service keeps it there (Android does not let a web page do this). It asks the server every few minutes;
 * if it is swiped away it comes straight back. The key is the person's sync code, the same one the app syncs progress with.
 */
public class PinService extends Service {
    static final String PREFS = "pin", CHANNEL = "pin2", CHANNEL_ACK = "ack";
    static final int ID = 4207, ID_ACK = 4208;
    static final String ACT_REFRESH = "app.prepchecklist.REFRESH", ACT_START = "app.prepchecklist.START", ACT_MARK = "app.prepchecklist.DOMARK";
    private static final long EVERY_MS = 5 * 60 * 1000L;
    /** question+value pairs being saved right now: a second tap on the same button does nothing instead of racing the first. */
    private static final java.util.Set<String> inflight = java.util.Collections.synchronizedSet(new java.util.HashSet<String>());
    private volatile String working = "";

    private HandlerThread thread;
    private Handler bg;
    private final Runnable tick = new Runnable() {
        @Override public void run() { refresh(); if (bg != null) bg.postDelayed(this, EVERY_MS); }
    };

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    static boolean isOn(Context c) { return prefs(c).getBoolean("on", false); }

    static void start(Context c) {
        try { androidx.core.content.ContextCompat.startForegroundService(c, new Intent(c, PinService.class).setAction(ACT_START)); } catch (Exception ignored) {}
    }
    static void stop(Context c) { c.stopService(new Intent(c, PinService.class)); }
    static void nudge(Context c) {
        if (!isOn(c)) return;
        try { androidx.core.content.ContextCompat.startForegroundService(c, new Intent(c, PinService.class).setAction(ACT_REFRESH)); } catch (Exception ignored) {}
    }
    static void mark(Context c, String qid, String v, String title) {
        if (qid == null || qid.isEmpty() || v == null) return;
        Intent i = new Intent(c, PinService.class).setAction(ACT_MARK).putExtra("q", qid).putExtra("v", v).putExtra("t", title == null ? "" : title);
        try { androidx.core.content.ContextCompat.startForegroundService(c, i); } catch (Exception ignored) {}
    }

    static void channels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        NotificationChannel pin = new NotificationChannel(CHANNEL, "Aaj ka prep (atka hua)", NotificationManager.IMPORTANCE_DEFAULT);   // above "Silent", yet no sound or buzz: it only sits there
        pin.setSound(null, null); pin.enableVibration(false); pin.enableLights(false); pin.setShowBadge(false);
        nm.createNotificationChannel(pin);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL_ACK, "Mark ka natija", NotificationManager.IMPORTANCE_DEFAULT));
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        channels(this);
        String act = intent == null ? null : intent.getAction();
        final boolean isMark = ACT_MARK.equals(act);
        final String qid = isMark ? intent.getStringExtra("q") : null, v = isMark ? intent.getStringExtra("v") : null, title = isMark ? intent.getStringExtra("t") : null;
        final boolean fresh = isMark && inflight.add(qid + "|" + v);
        if (fresh) working = "x";
        SharedPreferences p0 = prefs(this);
        Notification n = !working.isEmpty() ? plain("Save ho raha hai...", "Aapka jawab sync ho raha hai. Bas ek second.", true) : current("", p0);
        try {
            if (Build.VERSION.SDK_INT >= 34) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            else startForeground(ID, n);
        } catch (Exception e) { stopSelf(); return START_NOT_STICKY; }
        if (thread == null) { thread = new HandlerThread("pin"); thread.start(); bg = new Handler(thread.getLooper()); }
        if (isMark) {
            if (fresh) bg.post(new Runnable() { @Override public void run() { doMark(qid, v, title); } });
            return START_STICKY;                                 // the refresh follows the save; do not restart the timer now
        }
        bg.removeCallbacks(tick);
        if (working.isEmpty()) bg.post(tick); else bg.postDelayed(tick, 4000);
        return START_STICKY;
    }

    @Override public void onDestroy() {
        if (bg != null) bg.removeCallbacksAndMessages(null);
        if (thread != null) thread.quitSafely();
        super.onDestroy();
    }

    /** Runs on the worker thread: save the mark, then say exactly what happened and redraw. */
    private void doMark(String qid, String v, String title) {
        SharedPreferences p = prefs(this);
        String origin = p.getString("origin", ""), code = p.getString("key", "");
        JSONObject r = null;
        try { r = origin.isEmpty() || code.isEmpty() ? null : Net.mark(origin, code, qid, v); } finally { inflight.remove(qid + "|" + v); working = ""; }
        boolean ok = r != null && r.optBoolean("ok") && r.optJSONObject("status") != null;
        String what = "haan".equals(v) ? "Aata hai ✓" : "naa".equals(v) ? "Nahi aata" : "Thoda";
        if (ok) {
            JSONObject st = r.optJSONObject("status");
            p.edit().putString("lastJson", st.toString()).putString("lastError", "").putLong("lastAt", System.currentTimeMillis()).apply();
            JSONObject nx = st.optJSONObject("next");
            String body = (title == null || title.isEmpty() ? "" : title + "\n") + (nx != null ? "Agla: " + nx.optString("q") : "Sab sawaal aata hai. Shabaash!")
                + "\nAata hai: " + st.optInt("haan") + " / " + st.optInt("total");
            ack(this, "Mark ho gaya: " + what, body);
        } else {
            String err = r != null && r.has("error") ? r.optString("error") : "Net ya server nahi mila.";
            ack(this, "Mark nahi hua", err + "\nKuch save nahi hua. Tap karke app me mark karo.");
        }
        refresh();
        if (bg != null) { bg.removeCallbacks(tick); bg.postDelayed(tick, EVERY_MS); }
    }

    static void ack(Context ctx, String title, String body) {
        channels(ctx);
        int imm = Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0;
        Intent open = new Intent(ctx, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        nm.notify(ID_ACK, new NotificationCompat.Builder(ctx, CHANNEL_ACK)
            .setSmallIcon(R.drawable.ic_stat_job).setContentTitle(title)
            .setContentText(body.contains("\n") ? body.substring(0, body.indexOf('\n')) : body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body)).setAutoCancel(true)
            .setTimeoutAfter(60 * 1000L).setPriority(NotificationCompat.PRIORITY_HIGH).setCategory(NotificationCompat.CATEGORY_STATUS)
            .setContentIntent(PendingIntent.getActivity(ctx, 5, open, PendingIntent.FLAG_UPDATE_CURRENT | imm)).build());
    }

    /** Fetch, then draw. Runs on the worker thread. */
    private void refresh() {
        SharedPreferences p = prefs(this);
        String origin = p.getString("origin", ""), code = p.getString("key", "");
        if (origin.isEmpty() || code.isEmpty() || !working.isEmpty()) return;
        JSONObject s = Net.status(origin, code);
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (s == null || s.optInt("_http") != 200) {
            String why = s == null ? "net nahi mila" : s.optInt("_http") == 404 ? "sync code galat" : "server ne mana kiya (" + s.optInt("_http") + ")";
            p.edit().putString("lastError", s == null ? "net" : "http " + s.optInt("_http")).apply();
            nm.notify(ID, current(why, p));
            return;
        }
        p.edit().putString("lastJson", s.toString()).putString("lastError", "").putLong("lastAt", System.currentTimeMillis()).apply();
        nm.notify(ID, current("", p));
    }

    /** The last status the server gave, drawn as the rich card; plain text only before the first answer. */
    private Notification current(String warn, SharedPreferences p) {
        try {
            String js = p.getString("lastJson", "");
            if (!js.isEmpty()) return rich(new JSONObject(js), warn, p.getLong("lastAt", System.currentTimeMillis()));
        } catch (Exception ignored) {}
        return plain("Prep", warn.isEmpty() ? "Aaj ka status la raha hoon..." : "Abhi nahi aaya (" + warn + ")", false);
    }

    private static String clip(String s, int n) { return s.length() > n ? s.substring(0, n - 1) + "…" : s; }
    private static String when(int days) { return days < 0 ? "late " + (-days) + " din" : days == 0 ? "aaj" : days == 1 ? "kal" : days + " din me"; }

    private NotificationCompat.Builder base(String title, String text) {
        Intent open = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int imm = Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0;
        return new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_job).setColor(0xFF12A383)
            .setContentTitle(title).setContentText(text)
            .setContentIntent(PendingIntent.getActivity(this, 1, open, PendingIntent.FLAG_UPDATE_CURRENT | imm))
            .setOngoing(true).setOnlyAlertOnce(true).setShowWhen(true).setWhen(System.currentTimeMillis())
            .setCategory(NotificationCompat.CATEGORY_STATUS).setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            // swiped away (Android 14 allows it): this puts it straight back
            .setDeleteIntent(PendingIntent.getBroadcast(this, 3, new Intent(this, MarkReceiver.class).setAction(MarkReceiver.ACT_REPOST), PendingIntent.FLAG_UPDATE_CURRENT | imm));
    }

    private Notification plain(String title, String text, boolean busy) {
        return base(title, text).setProgress(0, 0, busy).build();
    }

    /** The pinned card. */
    private Notification rich(JSONObject s, String warn, long at) {
        int done = s.optInt("today"), target = Math.max(1, s.optInt("target", 5)), known = s.optInt("haan"), total = Math.max(1, s.optInt("total"));
        int pct = Math.min(100, done * 100 / target), streak = s.optInt("streak");
        JSONObject nx = s.optJSONObject("next"), fu = s.optJSONObject("follow");
        JSONArray weak = s.optJSONArray("weak");
        RemoteViews small = new RemoteViews(getPackageName(), R.layout.notif_pin_small);
        RemoteViews big = new RemoteViews(getPackageName(), R.layout.notif_pin_big);
        String title, text, chip;
        if (nx == null) { title = "Sab sawaal aate hain!"; text = "Ab sirf revise karte raho"; chip = ""; }
        else {
            title = clip(nx.optString("q"), 70); text = nx.optString("g");
            chip = "naa".equals(nx.optString("v")) ? "Nahi aata" : "thoda".equals(nx.optString("v")) ? "Thoda aata hai" : "Naya";
        }
        small.setTextViewText(R.id.c_title, title);
        if (chip.isEmpty()) small.setViewVisibility(R.id.c_chip, View.GONE); else { small.setTextViewText(R.id.c_chip, chip); small.setViewVisibility(R.id.c_chip, View.VISIBLE); }
        small.setTextViewText(R.id.c_sub, warn.isEmpty() ? text : text + " (" + warn + ")");
        small.setProgressBar(R.id.c_bar, 100, pct, false);
        small.setTextViewText(R.id.c_goal, done + " / " + target + " aaj");

        big.setTextViewText(R.id.b_n, String.valueOf(done));
        big.setTextViewText(R.id.b_goal, "/ " + target + " aaj practice");
        big.setTextViewText(R.id.b_ready, String.valueOf(known)); big.setTextViewText(R.id.b_ready_l, "AATA HAI");
        big.setTextViewText(R.id.b_new, String.valueOf(total - known)); big.setTextViewText(R.id.b_new_l, "BAAKI");
        big.setProgressBar(R.id.b_bar, 100, pct, false);
        if (nx == null) {
            big.setTextViewText(R.id.b_head, "SAB KHATAM");
            big.setTextViewText(R.id.n_q, "Har sawaal aata hai. Shabaash!");
            big.setViewVisibility(R.id.n_p, View.GONE);
        } else {
            big.setTextViewText(R.id.b_head, "ABHI YE REVISE KARO · " + nx.optString("g").toUpperCase());
            big.setTextViewText(R.id.n_q, nx.optString("q"));
            if (nx.optString("p").isEmpty()) big.setViewVisibility(R.id.n_p, View.GONE); else { big.setTextViewText(R.id.n_p, nx.optString("p")); big.setViewVisibility(R.id.n_p, View.VISIBLE); }
        }
        int n = weak == null ? 0 : weak.length();
        big.setViewVisibility(R.id.b_head2, n > 0 ? View.VISIBLE : View.GONE);
        big.setTextViewText(R.id.b_head2, "KAMZOR TOPIC");
        int[][] ids = {{R.id.j1, R.id.j1_n, R.id.j1_s, R.id.j1_f, R.id.j1_b}};
        for (int i = 0; i < 1; i++) {
            int[] r = ids[i];
            if (i >= n) { big.setViewVisibility(r[0], View.GONE); continue; }
            JSONObject w = weak.optJSONObject(i);
            big.setViewVisibility(r[0], View.VISIBLE);
            big.setTextViewText(r[1], w.optString("g"));
            big.setTextViewText(r[2], "nahi aata " + w.optInt("naa") + " · thoda " + w.optInt("thoda") + " · aata hai " + w.optInt("haan"));
            int wp = w.optInt("pct");
            big.setTextViewText(r[3], wp + "%");
            big.setProgressBar(r[4], 100, wp, false);
            if (Build.VERSION.SDK_INT >= 31) {
                int c = wp >= 70 ? 0xFF2E9E5B : wp >= 40 ? 0xFFE0A100 : 0xFFE5484D;
                big.setTextColor(r[3], c);
                big.setColorStateList(r[4], "setProgressTintList", android.content.res.ColorStateList.valueOf(c));
            }
        }
        // Python Academy: the progress stays on the device that studied it; the Prep page sends a summary (js/py.js)
        JSONObject py = s.optJSONObject("py");
        if (py == null) {
            big.setTextViewText(R.id.py_head, "PYTHON ACADEMY");
            big.setProgressBar(R.id.py_bar, 100, 0, false);
            big.setTextViewText(R.id.py_next, "Abhi data nahi aaya: Prep me Python tab ek baar kholo");
        } else {
            int pd = py.optInt("done"), pt = Math.max(1, py.optInt("total", 100));
            StringBuilder ph = new StringBuilder("PYTHON ACADEMY \u00b7 " + pd + " / " + pt + " LESSONS");
            if (!py.isNull("days")) ph.append(" \u00b7 ").append(py.optInt("days")).append(" DIN BACHE");
            big.setTextViewText(R.id.py_head, ph.toString());
            big.setProgressBar(R.id.py_bar, 100, Math.min(100, pd * 100 / pt), false);
            JSONObject pnx = py.optJSONObject("next");
            StringBuilder pn = new StringBuilder(pnx == null ? "Saare lessons complete!" : "Agla: " + pnx.optInt("n") + ". " + clip(pnx.optString("title"), 38) + " \u00b7 " + pnx.optInt("minutes") + " min");
            if (py.optDouble("hrs") > 0) pn.append(" \u00b7 ").append(py.optDouble("hrs")).append(" ghante");
            big.setTextViewText(R.id.py_next, pn.toString());
        }
        StringBuilder foot = new StringBuilder();
        if (known + s.optInt("thoda") + s.optInt("naa") == 0 && done == 0 && streak == 0) foot.append("Is sync code par abhi progress nahi (purana code ho to Me \u2192 Sync) \u00b7 ");
        if (streak > 0) foot.append("🔥 ").append(streak).append(" din streak · ");
        if (fu != null) foot.append("Follow-up: ").append(fu.optString("c")).append(" (").append(when(fu.optInt("days"))).append(") · ");
        foot.append("update ").append(new java.text.SimpleDateFormat("h:mm a", java.util.Locale.ENGLISH).format(new java.util.Date(at)));
        if (!warn.isEmpty()) foot.append(" · ").append(warn).append(": purana dikh raha hai");
        big.setTextViewText(R.id.b_foot, foot.toString());

        Intent open = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (nx != null) open.putExtra("go", "/?q=" + nx.optString("id"));
        int imm = Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0;
        NotificationCompat.Builder b = base(nx == null ? title : "Revise: " + title, text)
            .setSubText("Aaj " + done + " / " + target)
            .setStyle(new NotificationCompat.DecoratedCustomViewStyle())
            .setCustomContentView(small).setCustomBigContentView(big)
            .setContentIntent(PendingIntent.getActivity(this, 1, open, PendingIntent.FLAG_UPDATE_CURRENT | imm))
            .setWhen(at);
        if (nx != null) {
            String q = nx.optString("id"), t = clip(nx.optString("q"), 60);
            b.addAction(0, "Aata hai ✓", PendingIntent.getBroadcast(this, 11, new Intent(this, MarkReceiver.class).setAction(MarkReceiver.ACT_MARK).putExtra("q", q).putExtra("v", "haan").putExtra("t", t), PendingIntent.FLAG_UPDATE_CURRENT | imm));
            b.addAction(0, "Nahi aata", PendingIntent.getBroadcast(this, 12, new Intent(this, MarkReceiver.class).setAction(MarkReceiver.ACT_MARK).putExtra("q", q).putExtra("v", "naa").putExtra("t", t), PendingIntent.FLAG_UPDATE_CURRENT | imm));
            b.addAction(0, "Kholo", PendingIntent.getActivity(this, 4, open, PendingIntent.FLAG_UPDATE_CURRENT | imm));
        }
        return b.build();
    }
}
