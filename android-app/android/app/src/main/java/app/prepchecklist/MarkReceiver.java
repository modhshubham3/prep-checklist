package app.prepchecklist;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** "The card was swiped away, put it back" signal. Does no work itself: the service redraws. */
public class MarkReceiver extends BroadcastReceiver {
    static final String ACT_REPOST = "app.prepchecklist.REPOST";

    @Override public void onReceive(Context ctx, Intent intent) {
        if (ACT_REPOST.equals(intent.getAction())) PinService.nudge(ctx);
    }
}
