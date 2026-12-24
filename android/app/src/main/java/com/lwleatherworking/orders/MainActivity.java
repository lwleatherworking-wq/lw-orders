package com.lwleatherworking.orders;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import java.io.File;
import java.io.OutputStream;

/** LW Orders on the phone: shows the app from its own online service, and adds what a web page can't do. */
public class MainActivity extends Activity {
    static final String HOST = "lw-orders.lwleatherworking.workers.dev";
    static final String HOME = "https://" + HOST + "/";
    private static final int OPEN_FILE = 1, SAVE_FILE = 2, TAKE_PHOTO = 3;

    WebView web;
    private View cover;
    private LinearLayout offline;
    private boolean failed;
    private ValueCallback<Uri[]> chosen;
    Uri shot;   // where the camera is putting a new photo
    private byte[] saving;
    private boolean looking;
    private AlertDialog wait;             // the update box on screen
    private Updater.Version allowing;     // waiting for Android's switch

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.page));
        setContentView(root);
        makeWeb(root);
        cover = makeCover();
        root.addView(cover);
        offline = makeOffline();
        root.addView(offline);
        web.loadUrl(address(getIntent()));
        try {
            Alerts.makeChannel(this);
            RefreshJob.schedule(this);
        } catch (RuntimeException e) {
            Log.e("LWOrders", "Background checks are off", e);   // the extras must never stop the app opening
        }
    }

    /** A tap on the widget or an alert names an order, or a section of the app; anything else opens the list. */
    private static String address(Intent i) {
        String order = i == null ? null : i.getStringExtra("order");
        if (order != null && order.matches("[A-Za-z0-9-]{1,80}")) return HOME + "#order-" + order;
        String page = i == null ? null : i.getStringExtra("page");
        return page != null && page.matches("[a-z]{1,20}") ? HOME + "#page-" + page : HOME;
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        String to = address(i);
        if (!to.equals(HOME)) web.loadUrl(to);
    }

    private void makeWeb(FrameLayout root) {
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        root.addView(web, 0);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        web.addJavascriptInterface(new Bridge(), "AndroidBridge");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if ("https".equals(u.getScheme()) && HOST.equals(u.getHost())) return false;
                openOutside(u);   // Shopify, Etsy and the rest open in their own app or the browser
                return true;
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (!r.isForMainFrame()) return;
                failed = true;
                cover.setVisibility(View.GONE);
                offline.setVisibility(View.VISIBLE);
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                if (failed) return;
                offline.setVisibility(View.GONE);
                keepSignIn();
                cover.animate().alpha(0f).setDuration(200).withEndAction(() -> cover.setVisibility(View.GONE));
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                recreate();   // Android closed the page to free memory: open it again rather than crash
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (chosen != null) chosen.onReceiveValue(null);
                chosen = cb;
                shot = null;
                boolean photos = p.getAcceptTypes().length > 0 && p.getAcceptTypes()[0].startsWith("image/");
                boolean many = p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE;
                if (!photos || Build.VERSION.SDK_INT < 29) { pickFiles(photos, many); return true; }
                new AlertDialog.Builder(MainActivity.this)
                        .setItems(new String[]{"Take a photo", "Choose photos"}, (d, w) -> { if (w == 0) takePhoto(); else pickFiles(true, many); })
                        .setOnCancelListener(d -> give(null))
                        .show();
                return true;
            }
        });
    }

    private void pickFiles(boolean photos, boolean many) {
        Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(photos ? "image/*" : "*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, many);
        try {
            startActivityForResult(Intent.createChooser(i, photos ? "Choose photos" : "Choose a file"), OPEN_FILE);
        } catch (ActivityNotFoundException e) {
            give(null);
            say("No app on this phone can choose files");
        }
    }

    /** The phone's own camera app takes it. The picture is kept in the gallery too, in an LW Orders album. */
    private void takePhoto() {
        try {
            ContentValues v = new ContentValues();
            v.put(MediaStore.Images.Media.DISPLAY_NAME, "LW " + System.currentTimeMillis() + ".jpg");
            v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
            v.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/LW Orders");
            shot = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
            Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, shot)
                    .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(ClipData.newRawUri("", shot));
            startActivityForResult(i, TAKE_PHOTO);
        } catch (RuntimeException e) {
            dropShot();
            give(null);
            say("Couldn't open the camera");
        }
    }

    /** Clears the empty gallery entry if no photo was taken. */
    private void dropShot() {
        if (shot != null) try { getContentResolver().delete(shot, null, null); } catch (RuntimeException ignored) { }
        shot = null;
    }

    private void give(Uri[] files) {
        if (chosen != null) chosen.onReceiveValue(files);
        chosen = null;
    }

    private static Uri[] picked(int result, Intent data) {
        if (result != RESULT_OK || data == null) return null;
        ClipData c = data.getClipData();
        if (c == null || c.getItemCount() == 0) return data.getData() == null ? null : new Uri[]{data.getData()};
        Uri[] out = new Uri[c.getItemCount()];
        for (int i = 0; i < out.length; i++) out[i] = c.getItemAt(i).getUri();
        return out;
    }

    /** The widget and alerts use the same sign-in as the page. */
    private void keepSignIn() {
        String c = CookieManager.getInstance().getCookie(HOME);
        boolean in = c != null && c.contains("lw=");
        SharedPreferences p = Orders.store(this);
        if (!(in ? c : "").equals(p.getString("cookie", ""))) {
            p.edit().putString("cookie", in ? c : "").apply();
            if (!in) p.edit().putString("list", "[]").putString("clock", "").apply();
            updateWidget(0);
        }
        // Ask about alerts once you're in, not on the sign-in page. Android remembers the answer
        if (in && Build.VERSION.SDK_INT >= 33 && !Alerts.allowed(this) && !p.getBoolean("asked", false)) {
            p.edit().putBoolean("asked", true).apply();
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
        }
    }

    /** Brings the widget up to date. Orders you've just seen in the app don't also need an alert. */
    private void updateWidget(long wait) {
        Context c = getApplicationContext();
        new Thread(() -> {
            try { Thread.sleep(wait); } catch (InterruptedException e) { return; }
            Orders.refresh(c);
            OrdersWidget.redraw(c);
        }).start();
    }

    private int dp(int n) {
        return Math.round(n * getResources().getDisplayMetrics().density);
    }

    /** The logo, until the app has loaded. */
    private View makeCover() {
        FrameLayout f = new FrameLayout(this);
        f.setBackgroundColor(getColor(R.color.page));
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.logo);
        logo.setBackgroundColor(Color.WHITE);
        logo.setPadding(dp(14), dp(14), dp(14), dp(14));
        logo.setContentDescription(getString(R.string.logo));
        f.addView(logo, new FrameLayout.LayoutParams(dp(236), dp(258), Gravity.CENTER));
        return f;
    }

    private LinearLayout makeOffline() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setGravity(Gravity.CENTER);
        l.setPadding(dp(32), 0, dp(32), 0);
        l.setBackgroundColor(getColor(R.color.page));
        l.setVisibility(View.GONE);
        TextView t = new TextView(this);
        t.setText(R.string.offline);
        t.setTextSize(17);
        t.setTextColor(getColor(R.color.ink));
        t.setGravity(Gravity.CENTER);
        l.addView(t);
        Button b = new Button(this);
        b.setText(R.string.retry);
        b.setOnClickListener(v -> retry());
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        p.topMargin = dp(20);
        l.addView(b, p);
        return l;
    }

    private void retry() {
        failed = false;
        offline.setVisibility(View.GONE);
        cover.setAlpha(1f);
        cover.setVisibility(View.VISIBLE);
        web.loadUrl(address(getIntent()));
    }

    private void openOutside(Uri u) {
        String s = String.valueOf(u.getScheme());
        if (!s.equals("https") && !s.equals("tel") && !s.equals("mailto")) return;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, u));
        } catch (ActivityNotFoundException e) {
            say("No app on this phone can open that");
        }
    }

    /** What the page can ask the phone to do. Only LW Orders' own page is ever loaded here. */
    private class Bridge {
        @JavascriptInterface
        public String version() { return "1." + BuildNumber.of(MainActivity.this); }

        @JavascriptInterface
        public void checkUpdate() { runOnUiThread(() -> checkForUpdate(true)); }

        /** Opens Android's save screen. The page hears back through lwSaved(true or false). */
        @JavascriptInterface
        public void saveFile(String base64, String name, String type) {
            byte[] data = Base64.decode(base64, Base64.DEFAULT);
            runOnUiThread(() -> {
                saving = data;
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, name);
                try {
                    startActivityForResult(i, SAVE_FILE);
                } catch (ActivityNotFoundException e) {
                    saved(false);
                    say("No app on this phone can save files");
                }
            });
        }
    }

    private void saved(boolean ok) {
        saving = null;
        web.evaluateJavascript("window.lwSaved&&lwSaved(" + ok + ")", null);
    }

    @Override
    protected void onActivityResult(int what, int result, Intent data) {
        super.onActivityResult(what, result, data);
        if (what == OPEN_FILE) {
            give(picked(result, data));
        } else if (what == TAKE_PHOTO) {
            if (result == RESULT_OK && shot != null) give(new Uri[]{shot});
            else { dropShot(); give(null); }
            shot = null;
        } else if (what == SAVE_FILE) {
            boolean ok = false;
            if (result == RESULT_OK && data != null && data.getData() != null && saving != null) {
                try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                    out.write(saving);
                    ok = true;
                } catch (Exception e) {
                    say("Couldn't save the file");
                }
            }
            saved(ok);
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (offline.getVisibility() == View.VISIBLE) { moveTaskToBack(true); return; }
        // Closes an open panel, then steps back to Active orders, then leaves the app
        web.evaluateJavascript("window.lwBack?lwBack():(location.pathname==='/'?false:(location.href='/',true))", r -> {
            if (!"true".equals(r)) moveTaskToBack(true);
        });
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        Updater.Version v = allowing;
        allowing = null;
        if (v != null && getPackageManager().canRequestPackageInstalls()) startUpdate(v);
        else checkForUpdate(false);
    }

    @Override
    protected void onPause() {
        CookieManager.getInstance().flush();
        updateWidget(3000);   // once the page has saved what you changed
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        closeWait();
        UpdateReceiver.asking = UpdateReceiver.failed = null;
        web.destroy();
        super.onDestroy();
    }

    /** Looks for a newer version: by itself a few times a day at most, or when you ask. */
    private void checkForUpdate(boolean asked) {
        SharedPreferences p = getSharedPreferences("app", MODE_PRIVATE);
        if (looking || wait != null || (!asked && System.currentTimeMillis() - p.getLong("checked", 0) < 6 * 3600_000L)) return;
        looking = true;
        new Thread(() -> {
            try {
                Updater.Version v = Updater.latest();
                boolean newer = v.build > BuildNumber.of(this);
                if (!newer) checked();
                runOnUiThread(() -> {
                    looking = false;
                    if (newer) offerUpdate(v);
                    else if (asked) say("You have the latest version");
                });
            } catch (Exception e) {
                runOnUiThread(() -> {   // no connection, or GitHub is busy: look again next time
                    looking = false;
                    if (asked) say("Couldn't check for updates. Try again shortly");
                });
            }
        }).start();
    }

    private void checked() {
        getSharedPreferences("app", MODE_PRIVATE).edit().putLong("checked", System.currentTimeMillis()).apply();
    }

    private void offerUpdate(Updater.Version v) {
        if (isFinishing() || isDestroyed() || wait != null) return;
        wait = new AlertDialog.Builder(this)
                .setTitle("Update available")
                .setMessage("Version 1." + v.build + " is ready. The app will close while it updates. Your orders aren't affected.")
                .setPositiveButton("Update", (d, w) -> { wait = null; startUpdate(v); })
                .setNegativeButton("Later", (d, w) -> { wait = null; checked(); })
                .setOnCancelListener(d -> { wait = null; checked(); })
                .show();
    }

    private void startUpdate(Updater.Version v) {
        if (!getPackageManager().canRequestPackageInstalls()) {   // asked once, the first time
            wait = new AlertDialog.Builder(this)
                    .setTitle("One switch to turn on")
                    .setMessage("Android needs your OK before LW Orders can update itself. On the next screen, turn on the switch, then press Back. You only do this once.")
                    .setPositiveButton("Continue", (d, w) -> {
                        wait = null;
                        allowing = v;
                        try {
                            startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
                        } catch (ActivityNotFoundException e) {
                            allowing = null;
                            openOutside(Uri.parse(v.link));
                        }
                    })
                    .setNegativeButton("Not now", (d, w) -> { wait = null; checked(); })
                    .setOnCancelListener(d -> { wait = null; checked(); })
                    .show();
            return;
        }
        ProgressBar bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        bar.setPadding(dp(24), dp(16), dp(24), dp(8));
        wait = new AlertDialog.Builder(this).setTitle("Updating LW Orders").setMessage("Downloading…").setView(bar).setCancelable(false).show();
        UpdateReceiver.asking = () -> runOnUiThread(this::closeWait);
        UpdateReceiver.failed = () -> runOnUiThread(() -> updateFailed(v));
        new Thread(() -> {
            try {
                File f = Updater.download(this, v.link, v.sha256, n -> runOnUiThread(() -> bar.setProgress(n)));
                runOnUiThread(() -> { if (wait != null) wait.setMessage("Installing. The app will close in a moment…"); bar.setIndeterminate(true); });
                Updater.install(getApplicationContext(), f);
            } catch (Exception e) {
                Log.e("LWOrders", "Update", e);
                runOnUiThread(() -> updateFailed(v));
            }
        }).start();
    }

    private void closeWait() {
        if (wait != null && !isDestroyed()) wait.dismiss();
        wait = null;
    }

    private void updateFailed(Updater.Version v) {
        closeWait();
        if (isFinishing() || isDestroyed()) return;
        checked();
        new AlertDialog.Builder(this)
                .setTitle("The update didn't go in")
                .setMessage("Your app still works as before. Try again later from Settings, or download it in your browser.")
                .setPositiveButton("OK", null)
                .setNeutralButton("Use browser", (d, w) -> openOutside(Uri.parse(v.link)))
                .show();
    }

    private void say(String text) {
        Toast.makeText(this, text, Toast.LENGTH_LONG).show();
    }
}
