package com.lwleatherworking.orders;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;

import java.util.List;

/** A notification for each new online order. Tapping it opens that order. */
final class Alerts {
    private static final String CHANNEL = "new_orders";

    private Alerts() {}

    static void makeChannel(Context c) {
        NotificationChannel ch = new NotificationChannel(CHANNEL, c.getString(R.string.alerts), NotificationManager.IMPORTANCE_HIGH);
        c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
    }

    static boolean allowed(Context c) {
        return Build.VERSION.SDK_INT < 33 || c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
    }

    static void show(Context c, List<Orders.Order> orders) {
        if (orders.isEmpty() || !allowed(c)) return;
        makeChannel(c);
        for (Orders.Order o : orders) {
            Intent i = new Intent(c, MainActivity.class).putExtra("order", o.id).setData(Uri.parse("lworders:" + o.key)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            PendingIntent tap = PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            Notification.Builder locked = new Notification.Builder(c, CHANNEL).setSmallIcon(R.drawable.ic_alert).setContentTitle(c.getString(R.string.new_order));
            Notification n = new Notification.Builder(c, CHANNEL).setSmallIcon(R.drawable.ic_alert).setColor(0xFFF05020)
                    .setContentTitle(c.getString(R.string.new_order) + " " + o.num + (o.value().isEmpty() ? "" : " · " + o.value()))
                    .setContentText(o.title() + (o.who.isEmpty() ? "" : " · " + o.who))
                    .setStyle(new Notification.BigTextStyle().bigText(o.title() + (o.size.isEmpty() ? "" : "\n" + o.size) + (o.who.isEmpty() ? "" : "\n" + o.who)))
                    .setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(locked.build())   // a locked phone shows no names
                    .setContentIntent(tap).setAutoCancel(true).build();
            c.getSystemService(NotificationManager.class).notify(o.key, 1, n);
        }
    }
}
