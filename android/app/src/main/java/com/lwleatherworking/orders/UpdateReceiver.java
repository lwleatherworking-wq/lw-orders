package com.lwleatherworking.orders;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;

import java.io.File;

/** Hears how an update went: Android may want your OK, it may fail, or the new version is in. */
public class UpdateReceiver extends BroadcastReceiver {
    static final String RESULT = "com.lwleatherworking.orders.UPDATE_RESULT";
    static Runnable failed, asking;   // set by the open app

    @Override
    @SuppressWarnings("deprecation")
    public void onReceive(Context c, Intent i) {
        if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(i.getAction())) {
            PendingResult hold = goAsync();
            new Thread(() -> { try { updated(c); } finally { hold.finish(); } }).start();
            return;
        }
        if (!RESULT.equals(i.getAction())) return;
        int status = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent ask = i.getParcelableExtra(Intent.EXTRA_INTENT);
            if (asking != null) asking.run();
            if (ask != null) c.startActivity(ask.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } else if (status != PackageInstaller.STATUS_SUCCESS && status != PackageInstaller.STATUS_FAILURE_ABORTED && failed != null) failed.run();
    }

    /** Android closes the app to swap it over, and won't let it reopen itself: leave something to tap. */
    private static void updated(Context c) {
        new File(c.getCacheDir(), "update.apk").delete();
        try { RefreshJob.schedule(c); OrdersWidget.redraw(c); } catch (RuntimeException ignored) { }
        if (!Alerts.allowed(c)) return;
        NotificationManager m = c.getSystemService(NotificationManager.class);
        m.createNotificationChannel(new NotificationChannel("updates", c.getString(R.string.updates), NotificationManager.IMPORTANCE_HIGH));
        PendingIntent tap = PendingIntent.getActivity(c, 5, new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification done = new Notification.Builder(c, "updates").setSmallIcon(R.drawable.ic_alert).setColor(0xFFF05020).setContentTitle(c.getString(R.string.updated))
                .setContentText(c.getString(R.string.updated_open, "1." + BuildNumber.of(c))).setContentIntent(tap).setAutoCancel(true).build();
        // While it's still swapping the app over, Android can throw this away: put it up again if it isn't there
        for (int go = 0; go < 3; go++) {
            m.notify("update", 2, done);
            try { Thread.sleep(2000); } catch (InterruptedException e) { return; }
            for (android.service.notification.StatusBarNotification s : m.getActiveNotifications()) if ("update".equals(s.getTag())) return;
        }
    }
}
