package app.prepchecklist;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** The app's page switches the pinned notification on and off here: Capacitor.Plugins.Pin.start({origin, key}), .stop(), .state(). */
@CapacitorPlugin(name = "Pin")
public class PinPlugin extends Plugin {
    @PluginMethod
    public void start(PluginCall call) {
        String origin = call.getString("origin", ""), key = call.getString("key", "");
        if (origin.isEmpty() || key.isEmpty()) { call.reject("origin aur key chahiye"); return; }
        PinService.prefs(getContext()).edit().putString("origin", origin).putString("key", key).putBoolean("on", true).apply();
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(getContext(), Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(getActivity(), new String[]{Manifest.permission.POST_NOTIFICATIONS}, 7);
        }
        PinService.start(getContext());
        call.resolve(state());
    }

    @PluginMethod
    public void stop(PluginCall call) {
        PinService.prefs(getContext()).edit().putBoolean("on", false).apply();
        PinService.stop(getContext());
        call.resolve(state());
    }

    @PluginMethod
    public void state(PluginCall call) { call.resolve(state()); }

    private JSObject state() {
        android.content.SharedPreferences p = PinService.prefs(getContext());
        JSObject o = new JSObject();
        o.put("on", p.getBoolean("on", false));
        o.put("lastAt", p.getLong("lastAt", 0));
        o.put("lastError", p.getString("lastError", ""));
        o.put("title", p.getString("lastTitle", ""));
        o.put("notifications", Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(getContext(), Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED);
        return o;
    }
}
