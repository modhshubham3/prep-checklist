package app.prepchecklist;

import android.content.Intent;
import android.os.Bundle;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;
import android.webkit.WebView;
import android.os.Handler;
import android.os.Looper;

public class MainActivity extends BridgeActivity {
    private volatile boolean ready = false;

    @Override public void onCreate(Bundle b) {
        // The opening screen stays until the page has its first paint (never longer than 3 s), so there is no white flash in between.
        SplashScreen.installSplashScreen(this).setKeepOnScreenCondition(() -> !ready);
        new Handler(Looper.getMainLooper()).postDelayed(() -> ready = true, 3000);
        registerPlugin(PinPlugin.class);
        registerPlugin(AppUpdatePlugin.class);
        super.onCreate(b);
        if (getBridge() != null) {
            getBridge().addWebViewListener(new WebViewListener() {
                @Override public void onPageCommitVisible(WebView view, String url) { ready = true; }
            });
        }
    }

    /** A tap on the pinned notification names a page ("/?job=ID"): the open app goes there itself (routeUrl is the page's own function). */
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        go(intent);
    }
    @Override public void onResume() {
        super.onResume();
        go(getIntent());
    }
    private void go(Intent intent) {
        final String to = intent == null ? null : intent.getStringExtra("go");
        if (to == null || getBridge() == null || getBridge().getWebView() == null) return;
        intent.removeExtra("go");
        final String js = "window.routeUrl && routeUrl(" + org.json.JSONObject.quote(to) + ")";
        getBridge().getWebView().postDelayed(new Runnable() { @Override public void run() { getBridge().getWebView().evaluateJavascript(js, null); } }, 900);
    }
}
