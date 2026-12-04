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
 * The card that stays at the top: Python Academy only. The next lesson (with why it matters), how many of the 100 lessons are done,
 * this week's progress, quiz accuracy and the days left before joining. A foreground service keeps it there (Android does not let a
 * web page do this). It asks the server every few minutes; if it is swiped away it comes straight back. The key is the person's sync
 * code, the same one the app syncs progress with.
 */
public class PinService extends Service {
    static final String PREFS = "pin", CHANNEL = "pin2";
    static final int ID = 4207;
    static final String ACT_REFRESH = "app.prepchecklist.REFRESH", ACT_START = "app.prepchecklist.START";
    private static final long EVERY_MS = 5 * 60 * 1000L;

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

    static void channels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        NotificationChannel pin = new NotificationChannel(CHANNEL, "Python Academy (atka hua)", NotificationManager.IMPORTANCE_DEFAULT);   // above "Silent", yet no sound or buzz: it only sits there
        pin.setSound(null, null); pin.enableVibration(false); pin.enableLights(false); pin.setShowBadge(false);
        nm.createNotificationChannel(pin);
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        channels(this);
        Notification n = current("", prefs(this));
        try {
            if (Build.VERSION.SDK_INT >= 34) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            else startForeground(ID, n);
        } catch (Exception e) { stopSelf(); return START_NOT_STICKY; }
        if (thread == null) { thread = new HandlerThread("pin"); thread.start(); bg = new Handler(thread.getLooper()); }
        bg.removeCallbacks(tick);
        bg.post(tick);
        return START_STICKY;
    }

    @Override public void onDestroy() {
        if (bg != null) bg.removeCallbacksAndMessages(null);
        if (thread != null) thread.quitSafely();
        super.onDestroy();
    }

    /** Fetch, then draw. Runs on the worker thread. */
    private void refresh() {
        SharedPreferences p = prefs(this);
        String origin = p.getString("origin", ""), code = p.getString("key", "");
        if (origin.isEmpty() || code.isEmpty()) return;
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
        return plain("Python Academy", warn.isEmpty() ? "Status la raha hoon..." : "Abhi nahi aaya (" + warn + ")");
    }

    private static String clip(String s, int n) { return s.length() > n ? s.substring(0, n - 1) + "…" : s; }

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

    private Notification plain(String title, String text) {
        return base(title, text).build();
    }

    private static String wkLeft(int days) { return days < 0 ? "joining ho gayi" : days == 0 ? "aaj joining" : days + " din bache"; }

    /** The pinned card: Python Academy only. */
    private Notification rich(JSONObject s, String warn, long at) {
        JSONObject py = s.optJSONObject("py");
        RemoteViews small = new RemoteViews(getPackageName(), R.layout.notif_pin_small);
        RemoteViews big = new RemoteViews(getPackageName(), R.layout.notif_pin_big);
        Intent open = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP).putExtra("go", "/?py=1");
        int imm = Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0;
        PendingIntent go = PendingIntent.getActivity(this, 1, open, PendingIntent.FLAG_UPDATE_CURRENT | imm);
        String when = new java.text.SimpleDateFormat("h:mm a", java.util.Locale.ENGLISH).format(new java.util.Date(at));
        String stale = warn.isEmpty() ? "" : " · " + warn + ": purana dikh raha hai";
        String title, text;
        if (py == null) {
            title = "Python Academy"; text = "Abhi data nahi aaya: Prep ko ek baar kholo";
            small.setTextViewText(R.id.c_title, title);
            small.setViewVisibility(R.id.c_chip, View.GONE);
            small.setTextViewText(R.id.c_sub, text);
            small.setProgressBar(R.id.c_bar, 100, 0, false);
            small.setTextViewText(R.id.c_goal, "0 / 100");
            big.setTextViewText(R.id.b_n, "0"); big.setTextViewText(R.id.b_goal, "/ 100 lessons");
            big.setTextViewText(R.id.b_ready, "-"); big.setTextViewText(R.id.b_ready_l, "QUIZ SAHI");
            big.setTextViewText(R.id.b_new, "-"); big.setTextViewText(R.id.b_new_l, "DIN BACHE");
            big.setProgressBar(R.id.b_bar, 100, 0, false);
            big.setTextViewText(R.id.b_head, "DATA NAHI AAYA");
            big.setTextViewText(R.id.n_q, "Python progress yaha tab dikhega jab Prep page ek baar khule");
            big.setTextViewText(R.id.n_p, "Python lessons wahi device me save hote hain jaha aap padhte ho. Us device par Prep kholo (sync code ke saath), summary yaha aa jayegi.");
            big.setViewVisibility(R.id.j1, View.GONE); big.setViewVisibility(R.id.j2, View.GONE);
            big.setTextViewText(R.id.b_foot, "update " + when + stale);
        } else {
            int pd = py.optInt("done"), pt = Math.max(1, py.optInt("total", 100)), pct = Math.min(100, pd * 100 / pt);
            int qt = py.optInt("qt"), qc = py.optInt("qc"), qp = qt > 0 ? qc * 100 / qt : 0;
            boolean hasDays = !py.isNull("days") && py.has("days");
            int days = py.optInt("days");
            JSONObject nx = py.optJSONObject("next");
            String wk = py.optString("week");
            int wd = py.optInt("weekDone"), wt = Math.max(1, py.optInt("weekTotal", 1));
            if (nx == null) { title = "Saare 100 lessons ho gaye!"; text = "Ab quiz aur revise karte raho"; }
            else { title = nx.optInt("n") + ". " + clip(nx.optString("title"), 60); text = (wk.isEmpty() ? "" : wk + " · ") + pd + " / " + pt + " lessons"; }
            small.setTextViewText(R.id.c_title, title);
            if (nx == null) small.setViewVisibility(R.id.c_chip, View.GONE);
            else { small.setTextViewText(R.id.c_chip, nx.optInt("minutes") + " min"); small.setViewVisibility(R.id.c_chip, View.VISIBLE); }
            small.setTextViewText(R.id.c_sub, warn.isEmpty() ? text : text + " (" + warn + ")");
            small.setProgressBar(R.id.c_bar, 100, pct, false);
            small.setTextViewText(R.id.c_goal, pd + " / " + pt);

            big.setTextViewText(R.id.b_n, String.valueOf(pd)); big.setTextViewText(R.id.b_goal, "/ " + pt + " lessons");
            big.setTextViewText(R.id.b_ready, qt > 0 ? qp + "%" : "-"); big.setTextViewText(R.id.b_ready_l, "QUIZ SAHI");
            big.setTextViewText(R.id.b_new, hasDays ? String.valueOf(Math.max(0, days)) : "-"); big.setTextViewText(R.id.b_new_l, "DIN BACHE");
            big.setProgressBar(R.id.b_bar, 100, pct, false);
            if (nx == null) {
                big.setTextViewText(R.id.b_head, "SAB KHATAM");
                big.setTextViewText(R.id.n_q, "Har lesson complete. Shabaash!");
                big.setViewVisibility(R.id.n_p, View.GONE);
            } else {
                big.setTextViewText(R.id.b_head, "AGLA LESSON" + (wk.isEmpty() ? "" : " · " + wk.toUpperCase()) + " · " + nx.optInt("minutes") + " MIN");
                big.setTextViewText(R.id.n_q, nx.optInt("n") + ". " + nx.optString("title"));
                if (nx.optString("why").isEmpty()) big.setViewVisibility(R.id.n_p, View.GONE); else { big.setTextViewText(R.id.n_p, nx.optString("why")); big.setViewVisibility(R.id.n_p, View.VISIBLE); }
            }
            int wpct = Math.min(100, wd * 100 / wt);
            big.setViewVisibility(R.id.j1, View.VISIBLE);
            big.setTextViewText(R.id.j1_n, wk.isEmpty() ? "Is hafte ka kaam" : wk);
            big.setTextViewText(R.id.j1_s, wd + " / " + wt + " lessons ho gaye");
            big.setTextViewText(R.id.j1_f, wpct + "%"); big.setProgressBar(R.id.j1_b, 100, wpct, false);
            if (qt > 0) {
                big.setViewVisibility(R.id.j2, View.VISIBLE);
                big.setTextViewText(R.id.j2_n, "Quiz accuracy");
                big.setTextViewText(R.id.j2_s, qc + " sahi · " + qt + " me se");
                big.setTextViewText(R.id.j2_f, qp + "%"); big.setProgressBar(R.id.j2_b, 100, qp, false);
                if (Build.VERSION.SDK_INT >= 31) {
                    int c = qp >= 70 ? 0xFF2E9E5B : qp >= 40 ? 0xFFE0A100 : 0xFFE5484D;
                    big.setTextColor(R.id.j2_f, c);
                    big.setColorStateList(R.id.j2_b, "setProgressTintList", android.content.res.ColorStateList.valueOf(c));
                }
            } else big.setViewVisibility(R.id.j2, View.GONE);
            StringBuilder foot = new StringBuilder();
            if (pd == 0 && qt == 0) foot.append("Is sync code par abhi Python progress nahi · ");
            if (py.optDouble("hrs") > 0) foot.append(py.optDouble("hrs")).append(" ghante logged · ");
            if (hasDays) foot.append(wkLeft(days)).append(" · ");
            foot.append("update ").append(when).append(stale);
            big.setTextViewText(R.id.b_foot, foot.toString());
        }
        NotificationCompat.Builder b = base(title, text)
            .setSubText(py == null ? "Python" : py.optInt("done") + " / " + Math.max(1, py.optInt("total", 100)))
            .setStyle(new NotificationCompat.DecoratedCustomViewStyle())
            .setCustomContentView(small).setCustomBigContentView(big)
            .setContentIntent(go).setWhen(at);
        b.addAction(0, "Lesson kholo", PendingIntent.getActivity(this, 4, open, PendingIntent.FLAG_UPDATE_CURRENT | imm));
        return b.build();
    }
}
