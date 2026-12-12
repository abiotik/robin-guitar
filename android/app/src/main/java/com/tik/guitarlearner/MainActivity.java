package com.tik.guitarlearner;

import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(KeepAwakePlugin.class);
        registerPlugin(ReminderPlugin.class);
        super.onCreate(savedInstanceState);
        // Before the page paints, the WebView shows its own background: match
        // the system theme, as the page's intro does (capacitor.config.json
        // holds only the light colour).
        boolean night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        if (night && getBridge() != null && getBridge().getWebView() != null) getBridge().getWebView().setBackgroundColor(Color.parseColor("#161412"));
    }
}
