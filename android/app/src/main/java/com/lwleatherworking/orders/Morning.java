package com.lwleatherworking.orders;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

/** Once a morning: what's late and what's due in the next three days. Nothing is sent on a clear day. */
final class Morning {
    static final String CHANNEL = "morning";
    private static final LocalTime FROM = LocalTime.of(7, 30), UNTIL = LocalTime.of(12, 0);   // a phone that was off at 7:30 still gets it by lunch

    private Morning() {}

    static void check(Context c) { check(c, LocalDateTime.now()); }

    static void check(Context c, LocalDateTime now) {
        LocalTime t = now.toLocalTime();
        if (t.isBefore(FROM) || t.isAfter(UNTIL) || !Alerts.allowed(c)) return;
        SharedPreferences p = Orders.store(c);
        String day = now.toLocalDate().toString();
        // Only from a fresh list, so it never tells you about yesterday's orders
        if (day.equals(p.getString("morning", "")) || !"ok".equals(p.getString("state", "")) || System.currentTimeMillis() - p.getLong("at", 0) > 3 * 3600_000L) return;
        p.edit().putString("morning", day).apply();
        LocalDate today = now.toLocalDate();
        List<String> late = new ArrayList<>(), due = new ArrayList<>(), soon = new ArrayList<>();
        for (Orders.Order o : Orders.saved(c)) {
            if (o.due == null) continue;
            long d = java.time.temporal.ChronoUnit.DAYS.between(today, o.due);
            String line = o.title() + (o.who.isEmpty() ? "" : " · " + o.who);
            if (d < 0) late.add("Late: " + line); else if (d == 0) due.add("Today: " + line); else if (d <= 3) soon.add((d == 1 ? "Tomorrow: " : "In " + d + " days: ") + line);
        }
        List<String> chase = new ArrayList<>();
        try {
            org.json.JSONArray a = new org.json.JSONArray(p.getString("chase", "[]"));
            for (int i = 0; i < a.length(); i++) { org.json.JSONObject q = a.getJSONObject(i);
                chase.add("Follow up: " + q.optString("num") + (q.optString("who").isEmpty() ? "" : " for " + q.optString("who")) + " · " + q.optInt("days") + " days, no answer"); }
        } catch (org.json.JSONException ignored) { }
        if (late.isEmpty() && due.isEmpty() && soon.isEmpty() && chase.isEmpty()) return;
        List<String> parts = new ArrayList<>();
        if (!late.isEmpty()) parts.add(late.size() + " late");
        if (!due.isEmpty()) parts.add(due.size() + " due today");
        if (!soon.isEmpty()) parts.add(soon.size() + " due soon");
        if (!chase.isEmpty()) parts.add(chase.size() + " to follow up");
        String head = String.join(", ", parts);
        Notification.InboxStyle box = new Notification.InboxStyle().setBigContentTitle("Orders: " + head);
        List<String> all = new ArrayList<>(late); all.addAll(due); all.addAll(soon); all.addAll(chase);
        for (int i = 0; i < Math.min(6, all.size()); i++) box.addLine(all.get(i));
        if (all.size() > 6) box.setSummaryText((all.size() - 6) + " more");
        NotificationManager m = c.getSystemService(NotificationManager.class);
        m.createNotificationChannel(new NotificationChannel(CHANNEL, c.getString(R.string.morning), NotificationManager.IMPORTANCE_DEFAULT));
        PendingIntent tap = PendingIntent.getActivity(c, 6, new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification locked = new Notification.Builder(c, CHANNEL).setSmallIcon(R.drawable.ic_alert).setContentTitle("Orders: " + head).build();
        m.notify("morning", 3, new Notification.Builder(c, CHANNEL).setSmallIcon(R.drawable.ic_alert).setColor(0xFFF05020)
                .setContentTitle("Orders: " + head).setContentText(all.get(0)).setStyle(box)
                .setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(locked)   // a locked phone shows the counts, no names
                .setContentIntent(tap).setAutoCancel(true).build());
    }
}
