package com.tik.guitarlearner;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

// Optional daily practice reminder (off by default; Settings › Daily reminder).
// One inexact alarm a day, so no exact-alarm permission is needed. The alarm
// posts nothing on a day the learner has already practised. Used by src/reminder.js.
@CapacitorPlugin(
    name = "Reminder",
    permissions = { @Permission(alias = "notifications", strings = { "android.permission.POST_NOTIFICATIONS" }) }
)
public class ReminderPlugin extends Plugin {
    static final String PREFS = "reminder";
    static final String EXTRA_FROM_REMINDER = "fromReminder";
    private boolean openLearn = false;

    @Override
    public void load() {
        Intent intent = getActivity() != null ? getActivity().getIntent() : null;
        if (intent != null && intent.getBooleanExtra(EXTRA_FROM_REMINDER, false)) openLearn = true;
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (intent != null && intent.getBooleanExtra(EXTRA_FROM_REMINDER, false)) openLearn = true;
    }

    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private void saveInfo(PluginCall call, SharedPreferences.Editor e) {
        String text = call.getString("text");
        String lastDay = call.getString("lastDay");
        if (text != null) e.putString("text", text);
        if (lastDay != null) e.putString("lastDay", lastDay);
    }

    // { hour, minute, text, lastDay } → { granted }
    @PluginMethod
    public void schedule(PluginCall call) {
        SharedPreferences.Editor e = prefs(getContext()).edit();
        e.putBoolean("enabled", true);
        e.putInt("hour", call.getInt("hour", 19));
        e.putInt("minute", call.getInt("minute", 0));
        saveInfo(call, e);
        e.apply();
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "notificationsResult");
            return;
        }
        ReminderReceiver.arm(getContext());
        resolveGranted(call, true);
    }

    @PermissionCallback
    private void notificationsResult(PluginCall call) {
        boolean granted = getPermissionState("notifications") == PermissionState.GRANTED;
        if (granted) {
            ReminderReceiver.arm(getContext());
        } else {
            prefs(getContext()).edit().putBoolean("enabled", false).apply();
            ReminderReceiver.cancel(getContext());
        }
        resolveGranted(call, granted);
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        prefs(getContext()).edit().putBoolean("enabled", false).apply();
        ReminderReceiver.cancel(getContext());
        call.resolve();
    }

    // { text?, lastDay? }: the next lesson's title and the last practice day.
    @PluginMethod
    public void update(PluginCall call) {
        SharedPreferences.Editor e = prefs(getContext()).edit();
        saveInfo(call, e);
        e.apply();
        call.resolve();
    }

    // { openLearn }: true once after the app was opened from the reminder.
    @PluginMethod
    public void takeLaunch(PluginCall call) {
        JSObject r = new JSObject();
        r.put("openLearn", openLearn);
        openLearn = false;
        call.resolve(r);
    }

    private void resolveGranted(PluginCall call, boolean granted) {
        JSObject r = new JSObject();
        r.put("granted", granted);
        call.resolve(r);
    }
}
