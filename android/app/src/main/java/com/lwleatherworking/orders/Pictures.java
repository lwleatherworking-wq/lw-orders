package com.lwleatherworking.orders;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.util.Base64;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/** Small square pictures for the widget, kept on the phone so each is only fetched once. */
final class Pictures {
    static final String SHOP = "https://cdn.shopify.com/", PHOTO = "photo:";
    private static final int SIDE = 128;   // small: Android limits how much a widget can carry

    private Pictures() {}

    private static File folder(Context c) { return new File(c.getCacheDir(), "pictures"); }

    private static File file(Context c, String pic) { return new File(folder(c), Integer.toHexString(pic.hashCode()) + "-" + pic.length() + ".jpg"); }

    static Bitmap get(Context c, String pic) {
        if (pic.isEmpty()) return null;
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inPreferredConfig = Bitmap.Config.RGB_565;
        return BitmapFactory.decodeFile(file(c, pic).getPath(), o);   // null if it isn't here yet
    }

    /** Fetches what's missing for a few seconds at most. Anything left waits for the next refresh. */
    static void fetch(Context c, List<Orders.Order> orders, String cookie) { fetch(c, orders, new java.util.ArrayList<>(), cookie); }

    /** The orders' pictures, plus others such as the restock list's, all kept together; anything no longer wanted goes. */
    static void fetch(Context c, List<Orders.Order> orders, List<String> more, String cookie) {
        folder(c).mkdirs();
        Set<String> want = new HashSet<>(), names = new HashSet<>();
        List<String> all = new java.util.ArrayList<>(more);
        for (Orders.Order o : orders) if (!o.pic.isEmpty()) all.add(o.pic);
        for (String pic : all) { names.add(file(c, pic).getName()); if (!file(c, pic).exists()) want.add(pic); }
        File[] kept = folder(c).listFiles();
        if (kept != null) for (File f : kept) if (!names.contains(f.getName())) f.delete();
        if (want.isEmpty()) return;
        ExecutorService four = Executors.newFixedThreadPool(4);
        for (String pic : want) four.execute(() -> { try { save(c, pic, load(pic, cookie)); } catch (Exception | OutOfMemoryError e) { /* the row shows without it */ } });
        four.shutdown();
        try { if (!four.awaitTermination(6, TimeUnit.SECONDS)) four.shutdownNow(); } catch (InterruptedException e) { four.shutdownNow(); }
    }

    private static byte[] load(String pic, String cookie) throws Exception {
        if (pic.startsWith(SHOP)) return read(pic + (pic.contains("?") ? "&" : "?") + "width=256", null);
        if (!pic.startsWith(PHOTO)) throw new IOException("not a picture");
        return Base64.decode(new JSONObject(new String(read(MainActivity.HOME + "api/photos/" + pic.substring(PHOTO.length()) + "?small", cookie), StandardCharsets.UTF_8)).getString("jpeg"), Base64.DEFAULT);
    }

    private static byte[] read(String url, String cookie) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setConnectTimeout(5000);
        h.setReadTimeout(5000);
        h.setInstanceFollowRedirects(false);
        if (cookie != null) h.setRequestProperty("Cookie", cookie);   // only ever to our own service
        try {
            if (h.getResponseCode() != 200) throw new IOException("answered " + h.getResponseCode());
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            try (InputStream in = h.getInputStream()) {
                byte[] b = new byte[8192];
                for (int n; (n = in.read(b)) > 0; ) { out.write(b, 0, n); if (out.size() > 3_000_000) throw new IOException("too big"); }
            }
            return out.toByteArray();
        } finally {
            h.disconnect();
        }
    }

    /** A template's outline, drawn small: for orders with no picture. Only straight lines, so it's quick. */
    static Bitmap outline(Context c, Orders.Order o) {
        if (o.outD.isEmpty() || !(o.outW > 0) || !(o.outH > 0)) return null;
        try {
            android.graphics.Path path = new android.graphics.Path();
            String[] t = o.outD.replace("M", " M ").replace("L", " L ").replace("Z", " Z ").trim().split("\\s+");
            char cmd = 'M';
            for (int i = 0; i < t.length; ) {
                String s = t[i];
                if (s.equals("M") || s.equals("L")) { cmd = s.charAt(0); i++; continue; }
                if (s.equals("Z")) { path.close(); i++; continue; }
                if (i + 1 >= t.length) break;
                float x = Float.parseFloat(s), y = Float.parseFloat(t[i + 1]);
                if (cmd == 'M') { path.moveTo(x, y); cmd = 'L'; } else path.lineTo(x, y);
                i += 2;
            }
            Bitmap b = Bitmap.createBitmap(SIDE, SIDE, Bitmap.Config.ARGB_8888);
            Canvas v = new Canvas(b);
            boolean night = (c.getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK) == android.content.res.Configuration.UI_MODE_NIGHT_YES;
            v.drawColor(night ? 0xFF2A2E37 : 0xFFF1F1F1);
            float pad = SIDE * 0.12f, k = (SIDE - 2 * pad) / Math.max(o.outW, o.outH);
            v.translate(pad + (SIDE - 2 * pad - o.outW * k) / 2, pad + (SIDE - 2 * pad - o.outH * k) / 2);
            v.scale(k, k);
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(1.6f / k);
            p.setColor(0xFFF05020);
            v.drawPath(path, p);
            return b;
        } catch (RuntimeException e) {
            return null;
        }
    }

    /** Cut to a square from the middle, as in the app. */
    static void save(Context c, String pic, byte[] data) throws IOException {
        Bitmap in = BitmapFactory.decodeByteArray(data, 0, data.length);
        if (in == null) throw new IOException("not a picture");
        int s = Math.min(in.getWidth(), in.getHeight()), x = (in.getWidth() - s) / 2, y = (in.getHeight() - s) / 2;
        Bitmap out = Bitmap.createBitmap(SIDE, SIDE, Bitmap.Config.RGB_565);
        Canvas v = new Canvas(out);
        v.drawColor(0xFFFFFFFF);
        v.drawBitmap(in, new Rect(x, y, x + s, y + s), new Rect(0, 0, SIDE, SIDE), new Paint(Paint.FILTER_BITMAP_FLAG));
        File part = new File(folder(c), file(c, pic).getName() + "." + Thread.currentThread().getId());
        try (FileOutputStream o = new FileOutputStream(part)) { out.compress(Bitmap.CompressFormat.JPEG, 88, o); }
        if (!part.renameTo(file(c, pic))) part.delete();   // never a half-written one
    }
}
