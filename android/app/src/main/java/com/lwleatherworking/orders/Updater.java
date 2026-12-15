package com.lwleatherworking.orders;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/** Finds, downloads and installs new versions. Android itself refuses one that isn't signed with LW Orders' own key. */
final class Updater {
    static final String REPO = "https://github.com/lwleatherworking-wq/lw-orders/";
    private static final String LATEST = "https://api.github.com/repos/lwleatherworking-wq/lw-orders/releases/latest";

    static final class Version { int build; String link, sha256; }
    interface Progress { void at(int percent); }

    private Updater() {}

    private static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(10000);
        c.setReadTimeout(20000);
        if (c.getResponseCode() != 200) { int code = c.getResponseCode(); c.disconnect(); throw new IOException("answered " + code); }
        return c;
    }

    static Version latest() throws Exception {
        HttpURLConnection c = open(LATEST);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (InputStream in = c.getInputStream()) {
            byte[] b = new byte[8192];
            for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
        }
        JSONObject j = new JSONObject(new String(out.toByteArray(), StandardCharsets.UTF_8));
        JSONArray files = j.getJSONArray("assets");
        Version v = new Version();
        v.build = Integer.parseInt(j.getString("tag_name").replace("build-", ""));
        for (int i = 0; i < files.length(); i++) {
            JSONObject f = files.getJSONObject(i);
            if (!f.getString("name").equals("LWOrders.apk")) continue;
            v.link = f.getString("browser_download_url");
            String d = f.optString("digest");
            v.sha256 = d.startsWith("sha256:") ? d.substring(7) : "";
        }
        if (v.link == null || !v.link.startsWith(REPO)) throw new IOException("no file to download");
        return v;
    }

    static File download(Context c, String link, String sha256, Progress p) throws Exception {
        File to = new File(c.getCacheDir(), "update.apk");
        HttpURLConnection h = open(link);
        long size = h.getContentLengthLong(), done = 0;
        MessageDigest sum = MessageDigest.getInstance("SHA-256");
        try (InputStream in = h.getInputStream(); OutputStream out = new FileOutputStream(to)) {
            byte[] b = new byte[16384];
            for (int n; (n = in.read(b)) > 0; ) {
                out.write(b, 0, n);
                sum.update(b, 0, n);
                done += n;
                if (size > 0) p.at((int) (done * 100 / size));
            }
        }
        StringBuilder hex = new StringBuilder();
        for (byte x : sum.digest()) hex.append(String.format("%02x", x));
        if ((size > 0 && done != size) || (!sha256.isEmpty() && !sha256.equalsIgnoreCase(hex.toString()))) {
            to.delete();
            throw new IOException("the download was incomplete");
        }
        return to;
    }

    /** Hands the file to Android, which checks it and swaps the app over. What happens next goes to UpdateReceiver. */
    static void install(Context c, File apk) throws IOException {
        PackageInstaller pi = c.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams sp = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        sp.setAppPackageName(c.getPackageName());
        sp.setSize(apk.length());
        if (Build.VERSION.SDK_INT >= 31) sp.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);   // you've already tapped Update
        int id = pi.createSession(sp);
        try (PackageInstaller.Session s = pi.openSession(id)) {
            try (InputStream in = new FileInputStream(apk); OutputStream out = s.openWrite("LWOrders.apk", 0, apk.length())) {
                byte[] b = new byte[16384];
                for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
                s.fsync(out);
            }
            int change = Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0;   // Android adds its answer. Only this app can receive it
            s.commit(PendingIntent.getBroadcast(c, 4, new Intent(c, UpdateReceiver.class).setAction(UpdateReceiver.RESULT), change | PendingIntent.FLAG_UPDATE_CURRENT).getIntentSender());
        } catch (IOException | RuntimeException e) {
            try { pi.abandonSession(id); } catch (RuntimeException ignored) { }
            throw e;
        }
    }
}
