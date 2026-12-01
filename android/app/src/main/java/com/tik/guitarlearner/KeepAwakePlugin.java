package com.tik.guitarlearner;

import android.app.Activity;
import android.view.WindowManager;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Keeps the screen on while the web app asks for it (backing track, metronome,
// microphone or a "play it on the guitar" step). Used by src/keepAwake.js.
@CapacitorPlugin(name = "KeepAwake")
public class KeepAwakePlugin extends Plugin {
    @PluginMethod
    public void keepAwake(PluginCall call) {
        setFlag(call, true);
    }

    @PluginMethod
    public void allowSleep(PluginCall call) {
        setFlag(call, false);
    }

    private void setFlag(PluginCall call, boolean on) {
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }
        activity.runOnUiThread(() -> {
            if (on) activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            call.resolve();
        });
    }
}
