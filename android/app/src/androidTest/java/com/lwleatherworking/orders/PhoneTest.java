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
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        Activity a = startActivitySync(open);
        Thread.sleep(12000);
        check(!a.isFinishing() && !a.isDestroyed(), "the app closed itself");
        picture("1-app.png");
        check(!c.getSystemService(JobScheduler.class).getAllPendingJobs().isEmpty(), "no background check scheduled");

        if (android.os.Build.VERSION.SDK_INT >= 29) photo((MainActivity) a);

        AppWidgetManager m = AppWidgetManager.getInstance(c);
        AppWidgetHost host = new AppWidgetHost(c, 7);
        int id = host.allocateAppWidgetId();
        check(m.bindAppWidgetIdIfAllowed(id, new ComponentName(c, OrdersWidget.class)), "the widget couldn't be placed");
        AppWidgetHostView[] v = new AppWidgetHostView[1];
        runOnMainSync(() -> {
            host.startListening();
            v[0] = host.createView(a, id, m.getAppWidgetInfo(id));
            float d = a.getResources().getDisplayMetrics().density;
            a.addContentView(v[0], new FrameLayout.LayoutParams((int) (350 * d), (int) (390 * d), Gravity.CENTER));
        });
        check(appears(v[0], "sign in"), "the signed-out widget doesn't ask you to sign in");
        LocalDate t = LocalDate.now();
        StringBuilder many = new StringBuilder();   // a busy month, to be sure the widget can carry all the pictures
        for (int i = 200; i < 240; i++) many.append(",").append(order("" + i, "Busy Example", "Test Item " + i, "", 1, 0, t.plusDays(20).toString(), "new"));
        Orders.store(c).edit().putString("state", "ok").putLong("at", System.currentTimeMillis()).putString("list", "["
                + order("101", "Sam Example", "Test Belt", "Small", 2, 1, t.minusDays(2).toString(), "making") + ","
                + order("102", "Al Example", "Test Wallet", "", 1, 0, t.plusDays(2).toString(), "new") + ","
                + order("103", "", "Test Case with a really long name that has to be cut short", "Black", 32, 0, t.plusDays(12).toString(), "ready") + ","
                + order("104", "Jo Example", "Test Strap", "", 1, 0, "null", "new") + many + "]").commit();
        File pics = new File(c.getCacheDir(), "pictures");
        pics.mkdirs();
        for (Orders.Order o : Orders.saved(c)) if (!o.pic.isEmpty()) {   // noisy, so they're as big as real ones
            Bitmap b = Bitmap.createBitmap(300, 200, Bitmap.Config.ARGB_8888);
            java.util.Random rnd = new java.util.Random(o.id.hashCode());
            int hue = android.graphics.Color.HSVToColor(new float[]{rnd.nextInt(360), .6f, .7f});
            for (int x = 0; x < 300; x++) for (int y = 0; y < 200; y++) b.setPixel(x, y, hue + rnd.nextInt(40));
            java.io.ByteArrayOutputStream s = new java.io.ByteArrayOutputStream();
            b.compress(Bitmap.CompressFormat.PNG, 100, s);
            Pictures.save(c, o.pic, s.toByteArray());
        }
        OrdersWidget.redraw(c);
        appears(v[0], "Test Strap");
        Thread.sleep(1500);
        picture("2-widget.png");
        check(find(v[0], "Clocked on") == null, "a clock shows when none runs");
        Orders.store(c).edit().putString("state", "ok").putString("clock", "{\"id\":\"102\",\"num\":\"#102\",\"what\":\"Test Wallet\",\"since\":" + (System.currentTimeMillis() - 65_000) + ",\"before\":3600000}").commit();
        OrdersWidget.redraw(c);
        boolean shown = appears(v[0], "Clocked on: #102 Test Wallet");
        View cr = v[0].findViewById(R.id.clockrow), cw = v[0].findViewById(R.id.clockwhat);
        check(shown, "the clock row doesn't show: pref=" + Orders.store(c).getString("clock", "?") + " state=" + Orders.store(c).getString("state", "?") + " row=" + (cr == null ? "missing" : cr.getVisibility() + "/" + cr.isShown()) + " text=" + (cw == null ? "missing" : ((TextView) cw).getText()));
        View tick = v[0].findViewById(R.id.clocktime);
        check(tick instanceof android.widget.Chronometer && ((TextView) tick).getText().toString().startsWith("1:01:"), "the clock reads " + (tick == null ? "nothing" : ((TextView) tick).getText()));
        picture("2b-clock.png");
        Orders.store(c).edit().putString("clock", "").commit();
        OrdersWidget.redraw(c);
        Thread.sleep(2000);
        for (String s : new String[]{"44 orders", "Updated", "Late", "2 days", "2 × Test Belt +1", "Sam Example", "In progress"}) check(find(v[0], s) != null, "the widget doesn't show: " + s);

        int[] at = new int[2];
        for (String[] w : new String[][]{{"Test Wallet", "yes"}, {"Test Strap", "yes"}}) {
            if (find(v[0], w[0]) == null) {   // further down than the widget shows: scroll to it, as you would
                android.widget.ListView lv = v[0].findViewById(R.id.list);
                runOnMainSync(() -> lv.setSelection(3));
                appears(v[0], w[0]);
            }
            View r = find(v[0], w[0]);
            while (r != null && r.getId() != R.id.row) r = (View) r.getParent();
            android.widget.ImageView im = r == null ? null : r.findViewById(R.id.pic);
            check(im != null && (im.isShown() && im.getDrawable() != null) == !w[1].isEmpty(), "picture on " + w[0]);
        }
        // The restock list: tap Restock at the top, then back to Orders
        Orders.store(c).edit().putString("restock", "{\"at\":\"" + java.time.Instant.now().toString() + "\",\"items\":[{\"id\":\"9\",\"name\":\"Test Noir Belt\",\"size\":\"\",\"make\":3,\"stock\":0,\"need\":0,\"pic\":\"\"},{\"id\":\"8\",\"name\":\"Test Hose Belt\",\"size\":\"L\",\"make\":2,\"stock\":2,\"need\":1,\"pic\":\"\"}]}").commit();
        OrdersWidget.redraw(c);
        check(appears(v[0], "Restock · 2"), "no Restock button at the top");
        View rb = find(v[0], "Restock · 2");
        rb.getLocationOnScreen(at);
        getUiAutomation().executeShellCommand("input tap " + (at[0] + rb.getWidth() / 2) + " " + (at[1] + rb.getHeight() / 2)).close();
        check(appears(v[0], "2 to restock"), "tapping Restock didn't show the restock list");
        check(appears(v[0], "Test Noir Belt") && find(v[0], "Make 3") != null && find(v[0], "1 for open orders") != null && find(v[0], "Checked ") != null, "the restock list is missing something");
        check(find(v[0], "Test Wallet") == null, "orders still show on the restock list");
        Thread.sleep(1000);
        picture("2c-restock.png");
        View ob = find(v[0], "Orders · ");
        ob.getLocationOnScreen(at);
        getUiAutomation().executeShellCommand("input tap " + (at[0] + ob.getWidth() / 2) + " " + (at[1] + ob.getHeight() / 2)).close();
        check(appears(v[0], "44 orders") && appears(v[0], "Test Wallet"), "tapping Orders didn't bring the orders back");
        Thread.sleep(1500);
        // A real picture from the shop's own site
        Orders.Order real = new Orders.Order();
        real.pic = Pictures.SHOP + "s/files/1/0950/6262/2545/files/CarloCase1.webp?v=1784723599";
        List<Orders.Order> all = Orders.saved(c);
        all.add(real);
        Pictures.fetch(c, all, "");
        check(Pictures.get(c, real.pic) != null && Pictures.get(c, real.pic).getWidth() == 128, "couldn't fetch a shop picture");

        { android.widget.ListView lv = v[0].findViewById(R.id.list); runOnMainSync(() -> lv.setSelection(0)); appears(v[0], "Test Wallet"); Thread.sleep(800); }
        View row = find(v[0], "Test Wallet");
        row.getLocationOnScreen(at);
        getUiAutomation().executeShellCommand("input tap " + (at[0] + 30) + " " + (at[1] + row.getHeight() / 2)).close();   // a real touch
        Thread.sleep(4000);
        picture("3-tapped.png");
        check("102".equals(a.getIntent().getStringExtra("order")), "tapping a row didn't open its order");

        for (int i = 0; i < OrdersWidget.TABS.length; i++) {   // each button along the bottom opens its own section
            View tab = v[0].findViewById(OrdersWidget.TABS[i]);
            check(tab != null && tab.isShown() && tab.getHeight() >= 48 * c.getResources().getDisplayMetrics().density, "button missing or too small: " + OrdersWidget.PAGES[i]);
            tab.getLocationOnScreen(at);
            tap(at[0] + tab.getWidth() / 2, at[1] + tab.getHeight() / 2);
            check(OrdersWidget.PAGES[i].equals(a.getIntent().getStringExtra("page")), "tapping " + OrdersWidget.PAGES[i] + " opened " + a.getIntent().getStringExtra("page"));
            check(js((MainActivity) a, "location.href").contains("#page-" + OrdersWidget.PAGES[i]), "the page wasn't told: " + js((MainActivity) a, "location.href"));
        }

        Alerts.show(c, Orders.saved(c).subList(1, 2));
        Thread.sleep(1500);
        check(c.getSystemService(NotificationManager.class).getActiveNotifications().length == 1, "no alert");
        android.app.Notification al = c.getSystemService(NotificationManager.class).getActiveNotifications()[0].getNotification();
        check("New order #102 · £1,234.50".equals(String.valueOf(al.extras.getCharSequence("android.title"))), "alert heading: " + al.extras.getCharSequence("android.title"));
        check("Test Wallet · Al Example".equals(String.valueOf(al.extras.getCharSequence("android.text"))), "alert text: " + al.extras.getCharSequence("android.text"));
        check(!String.valueOf(al.publicVersion.extras.getCharSequence("android.title")).contains("£"), "the locked screen shows the value");
        Thread.sleep(6000);   // the taps above each set off a refresh a few seconds later: let the last one finish
        Orders.store(c).edit().putString("state", "ok").putLong("at", System.currentTimeMillis()).putString("chase", "[{\"id\":\"q1\",\"num\":\"Q-0001\",\"who\":\"Kim Example\",\"what\":\"Belt\",\"days\":9}]").commit();   // as if signed in and just refreshed
        Morning.check(c, java.time.LocalDateTime.of(t, java.time.LocalTime.of(6, 0)));   // too early
        check(c.getSystemService(NotificationManager.class).getActiveNotifications().length == 1, "a summary before 7:30");
        Morning.check(c, java.time.LocalDateTime.of(t, java.time.LocalTime.of(8, 0)));
        Morning.check(c, java.time.LocalDateTime.of(t, java.time.LocalTime.of(9, 0)));   // only once a day
        Thread.sleep(2000);   // Android takes a moment to put one up
        int mornings = 0;
        for (android.service.notification.StatusBarNotification sb : c.getSystemService(NotificationManager.class).getActiveNotifications()) if ("morning".equals(sb.getTag())) {
            mornings++;
            check("Orders: 1 late, 1 due soon, 1 to follow up".equals(String.valueOf(sb.getNotification().extras.getCharSequence("android.title"))), "summary heading: " + sb.getNotification().extras.getCharSequence("android.title"));
        }
        check(mornings == 1, mornings + " morning summaries");
        runOnMainSync(() -> a.moveTaskToBack(true));   // leaving the app refreshes the widget
        Thread.sleep(6000);
        host.deleteAppWidgetId(id);
    }
}
