package app.prepchecklist;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** The buttons on the pinned card ("Aata hai" / "Nahi aata") and the "it was swiped away, put it back" signal. Does no work itself: the service marks. */
public class MarkReceiver extends BroadcastReceiver {
    static final String ACT_MARK = "app.prepchecklist.MARK", ACT_REPOST = "app.prepchecklist.REPOST";

    @Override public void onReceive(Context ctx, Intent intent) {
        String act = intent.getAction();
        if (ACT_REPOST.equals(act)) { PinService.nudge(ctx); return; }
        if (!ACT_MARK.equals(act)) return;
        PinService.mark(ctx, intent.getStringExtra("q"), intent.getStringExtra("v"), intent.getStringExtra("t"));
    }
}
