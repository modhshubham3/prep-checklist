package app.prepchecklist;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

/**
 * In-app update. The site serves PrepChecklist.apk and apk.json (code, sha256), both written by CI on every build.
 *   info()                  { code, name, canInstall } of the installed build
 *   install({url, sha256})  downloads, checks the hash, opens the system installer; events "progress" {pct} and "done" {ok, error}
 * "Install unknown apps" must be allowed for this app once: if not, its settings page opens and the call is rejected with need_permission.
 */
@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {
    private volatile boolean busy = false;

    @PluginMethod
    public void info(PluginCall call) {
        Context ctx = getContext();
        JSObject o = new JSObject();
        try {
            PackageInfo pi = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
            o.put("code", Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode);
            o.put("name", pi.versionName == null ? "" : pi.versionName);
        } catch (Exception e) { call.reject("no_package"); return; }
        o.put("canInstall", ctx.getPackageManager().canRequestPackageInstalls());
        call.resolve(o);
    }

    @PluginMethod
    public void install(final PluginCall call) {
        final Context ctx = getContext();
        final String url = call.getString("url", ""), sha = call.getString("sha256", "");
        if (url == null || url.isEmpty()) { call.reject("no_url"); return; }
        if (!ctx.getPackageManager().canRequestPackageInstalls()) {
            Intent s = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + ctx.getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(s);
            call.reject("need_permission");
            return;
        }
        if (busy) { call.reject("busy"); return; }
        busy = true;
        call.resolve();
        new Thread(new Runnable() { @Override public void run() { download(ctx, url, sha == null ? "" : sha); } }).start();
    }

    private void download(Context ctx, String url, String sha) {
        HttpURLConnection c = null;
        try {
            File dir = new File(ctx.getCacheDir(), "update");
            dir.mkdirs();
            File out = new File(dir, "PrepChecklist.apk");
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(15000);
            c.setReadTimeout(30000);
            c.setInstanceFollowRedirects(true);
            if (c.getResponseCode() != 200) throw new IOException("http " + c.getResponseCode());
            long total = c.getContentLengthLong();
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            try (InputStream in = c.getInputStream(); FileOutputStream fo = new FileOutputStream(out)) {
                byte[] buf = new byte[32768];
                long done = 0; int n, last = -1;
                while ((n = in.read(buf)) > 0) {
                    fo.write(buf, 0, n); md.update(buf, 0, n); done += n;
                    int pct = total > 0 ? (int) (done * 100 / total) : 0;
                    if (pct != last) { last = pct; JSObject e = new JSObject(); e.put("pct", pct); notifyListeners("progress", e); }
                }
            }
            StringBuilder hex = new StringBuilder();
            for (byte b : md.digest()) hex.append(String.format("%02x", b));
            if (!sha.isEmpty() && !sha.equalsIgnoreCase(hex.toString())) throw new IOException("bad_checksum");
            Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", out);
            Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(i);
            finish(true, "");
        } catch (Exception e) {
            finish(false, String.valueOf(e.getMessage()));
        } finally {
            if (c != null) c.disconnect();
            busy = false;
        }
    }

    private void finish(boolean ok, String error) {
        JSObject e = new JSObject(); e.put("ok", ok); e.put("error", error);
        notifyListeners("done", e);
    }
}
