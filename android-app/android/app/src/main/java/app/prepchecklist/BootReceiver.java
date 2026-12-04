package app.prepchecklist;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** After a restart (or an app update) the pinned notification comes back by itself if it was on. */
public class BootReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context ctx, Intent intent) {
        if (PinService.isOn(ctx)) PinService.start(ctx);
    }
}
