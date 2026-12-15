package com.lwleatherworking.orders;

import android.app.Activity;
import android.app.Instrumentation;
import android.app.NotificationManager;
import android.app.job.JobScheduler;
import android.appwidget.AppWidgetHost;
import android.appwidget.AppWidgetHostView;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.TextView;

import java.io.File;
import java.io.FileOutputStream;
import java.time.LocalDate;

/** Opens the app on a virtual phone, places the widget, taps an order and raises an alert. Made-up orders only. */
public class PhoneTest extends Instrumentation {
    @Override public void onCreate(Bundle b) { super.onCreate(b); start(); }

    private static void check(boolean ok, String what) { if (!ok) throw new AssertionError(what); }

    private static View find(View v, String text) {
        if (v instanceof TextView && v.isShown() && ((TextView) v).getText().toString().contains(text)) return v;
        if (v instanceof ViewGroup) for (int i = 0; i < ((ViewGroup) v).getChildCount(); i++) { View f = find(((ViewGroup) v).getChildAt(i), text); if (f != null) return f; }
        return null;
    }

    private static boolean appears(View v, String text) throws Exception {
        for (int i = 0; i < 45; i++) { if (find(v, text) != null) return true; Thread.sleep(1000); }
        return false;
    }

    private void picture(String name) throws Exception {
        Bitmap b = getUiAutomation().takeScreenshot();
        if (b == null) return;
        try (FileOutputStream o = new FileOutputStream(new File(getTargetContext().getExternalFilesDir(null), name))) { b.compress(Bitmap.CompressFormat.PNG, 100, o); }
    }

    private static String order(String id, String who, String what, String size, int qty, int more, String due, String status) {
        return "{\"id\":\"" + id + "\",\"key\":\"" + id + "\",\"num\":\"#" + id + "\",\"status\":\"" + status + "\",\"due\":\"" + due + "\",\"who\":\"" + who + "\",\"qty\":" + qty + ",\"what\":\"" + what + "\",\"size\":\"" + size + "\",\"more\":" + more + "}";
    }

    @Override public void onStart() {
        Bundle out = new Bundle();
        try { run(); out.putString("result", "PHONE TEST PASSED"); }
        catch (Throwable t) { android.util.Log.e("PhoneTest", "failed", t); out.putString("result", "PHONE TEST FAILED " + t); }
        finish(Activity.RESULT_OK, out);
    }

    private void run() throws Exception {
        Context c = getTargetContext();
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        Activity a = startActivitySync(open);
        Thread.sleep(12000);
        check(!a.isFinishing() && !a.isDestroyed(), "the app closed itself");
        picture("1-app.png");
        check(!c.getSystemService(JobScheduler.class).getAllPendingJobs().isEmpty(), "no background check scheduled");

        AppWidgetManager m = AppWidgetManager.getInstance(c);
        AppWidgetHost host = new AppWidgetHost(c, 7);
        int id = host.allocateAppWidgetId();
        check(m.bindAppWidgetIdIfAllowed(id, new ComponentName(c, OrdersWidget.class)), "the widget couldn't be placed");
        AppWidgetHostView[] v = new AppWidgetHostView[1];
        runOnMainSync(() -> {
            host.startListening();
            v[0] = host.createView(a, id, m.getAppWidgetInfo(id));
            float d = a.getResources().getDisplayMetrics().density;
            a.addContentView(v[0], new FrameLayout.LayoutParams((int) (350 * d), (int) (330 * d), Gravity.CENTER));
        });
        check(appears(v[0], "sign in"), "the signed-out widget doesn't ask you to sign in");
        LocalDate t = LocalDate.now();
        Orders.store(c).edit().putString("state", "ok").putLong("at", System.currentTimeMillis()).putString("list", "["
                + order("101", "Sam Example", "Test Belt", "Small", 2, 1, t.minusDays(2).toString(), "making") + ","
                + order("102", "Al Example", "Test Wallet", "", 1, 0, t.plusDays(2).toString(), "new") + ","
                + order("103", "", "Test Case with a really long name that has to be cut short", "Black", 32, 0, t.plusDays(12).toString(), "ready") + ","
                + order("104", "Jo Example", "Test Strap", "", 1, 0, "null", "new") + "]").commit();
        OrdersWidget.redraw(c);
        appears(v[0], "Test Strap");
        Thread.sleep(1500);
        picture("2-widget.png");
        for (String s : new String[]{"4 orders", "Updated", "Late", "2 days", "2 × Test Belt +1", "Sam Example", "In progress"}) check(find(v[0], s) != null, "the widget doesn't show: " + s);

        int[] at = new int[2];
        View row = find(v[0], "Test Wallet");
        row.getLocationOnScreen(at);
        getUiAutomation().executeShellCommand("input tap " + (at[0] + 30) + " " + (at[1] + row.getHeight() / 2)).close();   // a real touch
        Thread.sleep(4000);
        picture("3-tapped.png");
        check("102".equals(a.getIntent().getStringExtra("order")), "tapping a row didn't open its order");

        Alerts.show(c, Orders.saved(c).subList(1, 2));
        Thread.sleep(1500);
        check(c.getSystemService(NotificationManager.class).getActiveNotifications().length == 1, "no alert");
        runOnMainSync(() -> a.moveTaskToBack(true));   // leaving the app refreshes the widget
        Thread.sleep(6000);
        host.deleteAppWidgetId(id);
    }
}
