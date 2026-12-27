package com.lwleatherworking.orders;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** The open orders as the widget and alerts see them: fetched from the online service, and kept for when there's no signal. */
final class Orders {
    static final class Order {
        String id, key, num, status, who, what, size, pic;
        float outW, outH; String outD = "";   // a template outline, when there's no picture
        int qty, more;
        double total;   // what the customer paid, postage included. 0 if unknown
        LocalDate due;

        String title() { return (qty > 1 ? qty + " × " : "") + what + (more > 0 ? " +" + more : ""); }

        String value() { return total > 0 ? String.format(Locale.UK, "£%,.2f", total) : ""; }

        /** Days left: negative is late, null has no date. */
        Integer days() { return due == null ? null : (int) ChronoUnit.DAYS.between(LocalDate.now(), due); }
    }

    private Orders() {}

    static SharedPreferences store(Context c) { return c.getSharedPreferences("orders", Context.MODE_PRIVATE); }

    static List<Order> saved(Context c) {
        List<Order> out = new ArrayList<>();
        try {
            JSONArray a = new JSONArray(store(c).getString("list", "[]"));
            for (int i = 0; i < a.length(); i++) {
                JSONObject j = a.getJSONObject(i);
                Order o = new Order();
                o.id = j.optString("id"); o.key = j.optString("key"); o.num = j.optString("num"); o.status = j.optString("status");
                o.who = j.optString("who"); o.what = j.optString("what"); o.size = j.optString("size"); o.pic = j.optString("pic");
                org.json.JSONObject ol = j.optJSONObject("outline");
                if (ol != null && ol.optString("d").matches("[MLZ0-9 .-]+")) { o.outW = (float) ol.optDouble("w"); o.outH = (float) ol.optDouble("h"); o.outD = ol.optString("d"); }
                o.qty = j.optInt("qty", 1); o.more = j.optInt("more");
                o.total = j.isNull("total") ? 0 : j.optDouble("total", 0);
                String d = j.optString("due");
                try { o.due = d.isEmpty() || d.equals("null") ? null : LocalDate.parse(d); } catch (RuntimeException e) { o.due = null; }
                out.add(o);
            }
        } catch (JSONException e) {
            return new ArrayList<>();
        }
        return out;
    }

    /** Fetches the list. Run off the main thread. Returns the online orders that are new since last time. */
    static synchronized List<Order> refresh(Context c) {
        List<Order> fresh = new ArrayList<>();
        SharedPreferences p = store(c);
        String cookie = p.getString("cookie", "");
        if (cookie.isEmpty()) { p.edit().putString("state", "signin").apply(); return fresh; }
        HttpURLConnection h = null;
        try {
            h = (HttpURLConnection) new URL(MainActivity.HOME + "api/glance").openConnection();
            h.setConnectTimeout(8000);
            h.setReadTimeout(20000);
            h.setInstanceFollowRedirects(false);
            h.setRequestProperty("Cookie", cookie);
            int code = h.getResponseCode();
            if (code == 401) { p.edit().putString("state", "signin").putString("list", "[]").putString("clock", "").putString("restock", "").apply(); return fresh; }
            if (code != 200) { p.edit().putString("state", "late").apply(); return fresh; }
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            try (InputStream in = h.getInputStream()) {
                byte[] b = new byte[8192];
                for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
            }
            JSONArray list = new JSONObject(new String(out.toByteArray(), StandardCharsets.UTF_8)).getJSONArray("orders");
            JSONObject all = new JSONObject(new String(out.toByteArray(), StandardCharsets.UTF_8));
            p.edit().putString("chase", all.optJSONArray("chase") == null ? "[]" : all.getJSONArray("chase").toString()).apply();
            p.edit().putString("clock", all.isNull("clock") ? "" : all.optJSONObject("clock") == null ? "" : all.getJSONObject("clock").toString()).apply();
            p.edit().putString("restock", all.optJSONObject("restock") == null ? "" : all.getJSONObject("restock").toString()).apply();
            p.edit().putString("list", list.toString()).putString("state", "ok").putLong("at", System.currentTimeMillis()).apply();

            boolean first = !p.contains("seen");   // the first look only notes what's there
            Set<String> seen = new HashSet<>(p.getStringSet("seen", new HashSet<>()));
            for (Order o : saved(c))
                if (!o.key.isEmpty() && seen.add(o.key) && !first && o.status.equals("new")) fresh.add(o);
            p.edit().putStringSet("seen", seen).apply();
            List<String> more = new ArrayList<>();
            for (Stock s : restock(c)) if (!s.pic.isEmpty()) more.add(s.pic);
            Pictures.fetch(c, saved(c), more, cookie);
        } catch (Exception e) {
            p.edit().putString("state", "late").apply();
        } finally {
            if (h != null) h.disconnect();
        }
        return fresh;
    }

    /** One item on the To restock list, in the order you set in the app. */
    static final class Stock {
        String id = "", name = "", size = "", pic = "";
        int make, stock, need;
    }

    static List<Stock> restock(Context c) {
        List<Stock> out = new ArrayList<>();
        try {
            String s = store(c).getString("restock", "");
            if (s.isEmpty()) return out;
            JSONArray a = new JSONObject(s).optJSONArray("items");
            for (int i = 0; a != null && i < a.length(); i++) {
                JSONObject x = a.getJSONObject(i);
                Stock k = new Stock();
                k.id = x.optString("id"); k.name = x.optString("name"); k.size = x.optString("size");
                k.make = x.optInt("make"); k.stock = x.optInt("stock"); k.need = x.optInt("need");
                String pic = x.optString("pic");
                k.pic = pic.startsWith(Pictures.SHOP) ? pic : "";
                out.add(k);
            }
        } catch (JSONException e) { /* shows as empty */ }
        return out;
    }

    /** When the app last checked stock for that list, or 0 if it never has. */
    static long restockAt(Context c) {
        try {
            String s = store(c).getString("restock", "");
            if (s.isEmpty()) return 0;
            return java.time.Instant.parse(new JSONObject(s).optString("at")).toEpochMilli();
        } catch (Exception e) { return 0; }
    }
}
