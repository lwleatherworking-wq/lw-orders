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
import java.util.List;

/** Opens the app on a virtual phone, places the widget, taps an order and raises an alert. Made-up orders only. */
public class PhoneTest extends Instrumentation {
    @Override public void onCreate(Bundle b) { super.onCreate(b); update = "yes".equals(b.getString("update")); start(); }

    private boolean update;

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
        return "{\"id\":\"" + id + "\",\"key\":\"" + id + "\",\"num\":\"#" + id + "\",\"status\":\"" + status + "\",\"due\":\"" + due + "\",\"who\":\"" + who + "\",\"qty\":" + qty + ",\"what\":\"" + what + "\",\"size\":\"" + size + "\",\"more\":" + more + ",\"total\":1234.5,\"pic\":\"" + (id.equals("104") ? "" : "photo:test" + id) + "\"" + (id.equals("104") ? ",\"outline\":{\"w\":100,\"h\":60,\"d\":\"M0 0L100 0L100 60L0 60Z M20 20L80 20\"}" : "") + "}";
    }

    @Override public void onStart() {
        Bundle out = new Bundle();
        try { if (update) update(); else run(); out.putString("result", "PHONE TEST PASSED"); }
        catch (Throwable t) { android.util.Log.e("PhoneTest", "failed", t); out.putString("result", "PHONE TEST FAILED " + t); }
        finish(Activity.RESULT_OK, out);
    }

    private String js(MainActivity a, String code) throws Exception {
        String[] r = new String[1];
        java.util.concurrent.CountDownLatch l = new java.util.concurrent.CountDownLatch(1);
        runOnMainSync(() -> a.web.evaluateJavascript(code, x -> { r[0] = x; l.countDown(); }));
        check(l.await(10, java.util.concurrent.TimeUnit.SECONDS), "the page stopped answering");
        return r[0];
    }

    private void tap(int x, int y) throws Exception {
        getUiAutomation().executeShellCommand("input tap " + x + " " + y).close();
        Thread.sleep(2500);
    }

    /** Adds a photo as the page does: cancels once, then takes one with a pretend camera. */
    private void photo(MainActivity a) throws Exception {
        js(a, "(()=>{const i=document.createElement('input');i.type='file';i.accept='image/*';i.multiple=true;i.id='tp';i.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:99;background:#fff';document.body.append(i);i.onchange=()=>{const r=new FileReader();r.onload=()=>{const b=new Uint8Array(r.result);window.got=i.files.length+':'+(b.length>300&&b[0]===255&&b[1]===216)};r.readAsArrayBuffer(i.files[0])}})()");
        android.util.DisplayMetrics d = a.getResources().getDisplayMetrics();
        ActivityMonitor cam = addMonitor(new android.content.IntentFilter(android.provider.MediaStore.ACTION_IMAGE_CAPTURE), new ActivityResult(Activity.RESULT_CANCELED, null), true);
        tap(d.widthPixels / 2, d.heightPixels / 2);
        picture("1b-choose.png");
        getUiAutomation().executeShellCommand("input keyevent 4").close();
        Thread.sleep(2000);
        check(a.web.isShown() && !a.isFinishing(), "cancelling closed the app");
        for (int go = 0; go < 2; go++) {
            boolean take = go == 1;
            if (take) {   // the pretend camera saves a 300 wide picture where it's told
                removeMonitor(cam);
                cam = new ActivityMonitor() {
                    @Override public ActivityResult onStartActivity(Intent i) {
                        if (!android.provider.MediaStore.ACTION_IMAGE_CAPTURE.equals(i.getAction())) return null;
                        try (java.io.OutputStream o = a.getContentResolver().openOutputStream(a.shot)) { Bitmap.createBitmap(300, 200, Bitmap.Config.RGB_565).compress(Bitmap.CompressFormat.JPEG, 80, o); } catch (Exception e) { return new ActivityResult(Activity.RESULT_CANCELED, null); }
                        return new ActivityResult(Activity.RESULT_OK, null);
                    }
                };
                addMonitor(cam);
            }
            tap(d.widthPixels / 2, d.heightPixels / 2);
            android.view.accessibility.AccessibilityNodeInfo root = getUiAutomation().getRootInActiveWindow();
            java.util.List<android.view.accessibility.AccessibilityNodeInfo> l = root == null ? java.util.Collections.emptyList() : root.findAccessibilityNodeInfosByText("Take a photo");
            check(!l.isEmpty(), "no choice to take a photo");
            android.graphics.Rect r = new android.graphics.Rect();
            l.get(0).getBoundsInScreen(r);
            tap(r.centerX(), r.centerY());
            Thread.sleep(2500);
            check(a.shot == null, "the camera's answer was lost");
            check((take ? "\"1:true\"" : "null").equals(js(a, "window.got||null")), "the page got " + js(a, "window.got||null") + (take ? " instead of the photo" : " after cancelling"));
        }
        removeMonitor(cam);
        js(a, "document.getElementById('tp').remove()");
    }

    /** Updates to the newer copy the script left here. Android closes the app part way, so the script checks the rest. */
    private void update() throws Exception {
        Context c = getTargetContext();
        startActivitySync(new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        check(c.getPackageManager().canRequestPackageInstalls(), "not allowed to update itself");
        android.util.Log.i("PhoneTest", "downloading");
        int[] top = {0};
        File real = Updater.download(c, Updater.REPO + "releases/latest/download/LWOrders.apk", "", n -> top[0] = n);
        check(real.length() > 100_000 && top[0] == 100, "the real download didn't finish");
        boolean caught = false;
        try { Updater.download(c, Updater.REPO + "releases/latest/download/LWOrders.apk", "00", n -> { }); } catch (java.io.IOException e) { caught = true; }
        check(caught, "a damaged download was accepted");
        android.util.Log.i("PhoneTest", "installing");
        Updater.install(c, new File(c.getExternalFilesDir(null), "next.apk"));
        Thread.sleep(90_000);
        throw new AssertionError("the update never went in");
    }

    private void run() throws Exception {
        Context c = getTargetContext();
        MainActivity a = (MainActivity) startActivitySync(new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        Thread.sleep(9000);
        double[][] S = {{.8,.5,.2,.5,120},{.8,.5,.2,.5,450},{.8,.5,.2,.5,800},{.8,.5,.2,.42,200},{.8,.6,.4,.48,250},{.6,.6,.45,.6,100},{.2,.5,.8,.5,200},{.2,.5,.8,.5,800},{.3,.6,.7,.52,300},{.5,.7,.5,.3,200},{.5,.7,.42,.3,200},{.5,.75,.35,.45,500},{.88,.5,.4,.5,250},{.91,.5,.4,.5,250}};
        for (String v : new String[]{"B", "A"}) {
            String h = new String(java.nio.file.Files.readAllBytes(new File(c.getExternalFilesDir(null), "page-" + v + ".html").toPath()), "UTF-8");
            runOnMainSync(() -> a.web.loadDataWithBaseURL(MainActivity.HOME, h, "text/html", "utf-8", null));
            Thread.sleep(9000);
            android.util.Log.i("SWIPE", v + " UA " + js(a, "navigator.userAgent") + " seeded " + js(a, "seed()"));
            int[] at = new int[2]; a.web.getLocationOnScreen(at); int W = a.web.getWidth(), H = a.web.getHeight();
            for (double[] w : S) {
                js(a, "start('" + (w[0] < w[2] ? "running" : "active") + "')"); Thread.sleep(700);
                getUiAutomation().executeShellCommand("input swipe " + (int) (at[0] + W * w[0]) + " " + (int) (at[1] + H * w[1]) + " " + (int) (at[0] + W * w[2]) + " " + (int) (at[1] + H * w[3]) + " " + (int) w[4]).close();
                Thread.sleep(2500);
                android.util.Log.i("SWIPE", v + " " + java.util.Arrays.toString(w) + " -> " + js(a, "res()"));
            }
            picture("swipe-" + v + ".png");
        }
    }
}
