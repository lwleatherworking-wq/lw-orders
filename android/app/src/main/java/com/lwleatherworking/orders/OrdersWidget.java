package com.lwleatherworking.orders;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.view.View;
import android.widget.RemoteViews;

import java.text.DateFormat;
import java.util.Date;
import java.util.List;

/** The Home screen widget: open orders in running order. A row opens that order; Open starts the app; the buttons along the bottom open its sections. */
public class OrdersWidget extends AppWidgetProvider {
    private static final String REFRESH = "com.lwleatherworking.orders.REFRESH";

    static void redraw(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, OrdersWidget.class));
        if (ids.length == 0) return;
        for (int id : ids) m.updateAppWidget(id, draw(c));
        if (Build.VERSION.SDK_INT < 31) m.notifyAppWidgetViewDataChanged(ids, R.id.list);
    }

    private static final int PICS = 10;   // pictures sent with the rows; Android limits how much one update carries

    /** The buttons along the bottom, and the section of the app each one opens. */
    static final int[] TABS = {R.id.tab_orders, R.id.tab_workshop, R.id.tab_quotes, R.id.tab_products, R.id.tab_more};
    static final String[] PAGES = {"orders", "workshop", "quotes", "products", "more"};

    static RemoteViews draw(Context c) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        String state = Orders.store(c).getString("state", "");
        long at = Orders.store(c).getLong("at", 0);
        List<Orders.Order> orders = Orders.saved(c);   // read once: the count and the rows always come from the same list
        int n = orders.size();
        boolean out = state.equals("signin");
        v.setTextViewText(R.id.title, out || at == 0 ? c.getString(R.string.app_name) : c.getResources().getQuantityString(R.plurals.orders, n, n));
        v.setTextViewText(R.id.when, at == 0 || out ? "" : (state.equals("late") ? "Not updated since " : "Updated ") + when(at));
        v.setViewVisibility(R.id.when, at == 0 || out ? View.GONE : View.VISIBLE);
        v.setTextViewText(R.id.empty, c.getString(out ? R.string.widget_signin : at == 0 ? R.string.widget_loading : R.string.widget_none));

        if (Build.VERSION.SDK_INT >= 31) {
            // The rows travel in the same update as the header, so they can never disagree
            RemoteViews.RemoteCollectionItems.Builder rows = new RemoteViews.RemoteCollectionItems.Builder().setHasStableIds(true).setViewTypeCount(1);
            for (int i = 0; i < orders.size(); i++) rows.addItem(WidgetList.stableId(orders.get(i)), WidgetList.row(c, orders.get(i), i < PICS));
            v.setRemoteAdapter(R.id.list, rows.build());
        } else {
            clockRow(c, v);
        v.setRemoteAdapter(R.id.list, new Intent(c, WidgetList.class));
        }
        v.setEmptyView(R.id.list, R.id.empty);
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent app = PendingIntent.getActivity(c, 1, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        v.setOnClickPendingIntent(R.id.title, app);
        v.setOnClickPendingIntent(R.id.empty, app);
        for (int i = 0; i < TABS.length; i++) {   // each needs its own number, or Android treats them all as the last one
            Intent go = new Intent(open).putExtra("page", PAGES[i]);
            v.setOnClickPendingIntent(TABS[i], PendingIntent.getActivity(c, 10 + i, go, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        }
        // Each row fills in its own order, so this one has to be changeable. It can only ever open this app
        int change = Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0;
        v.setPendingIntentTemplate(R.id.list, PendingIntent.getActivity(c, 2, open, change | PendingIntent.FLAG_UPDATE_CURRENT));
        v.setOnClickPendingIntent(R.id.refresh, PendingIntent.getBroadcast(c, 3, new Intent(c, OrdersWidget.class).setAction(REFRESH), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        return v;
    }

    /** The job you're clocked on to, ticking by itself. Tapping it opens that order. */
    static void clockRow(Context c, RemoteViews v) {
        String s = Orders.store(c).getString("clock", "");
        try {
            org.json.JSONObject k = s.isEmpty() || Orders.store(c).getString("state", "").equals("signin") ? null : new org.json.JSONObject(s);
            if (k == null || k.optLong("since") <= 0) { v.setViewVisibility(R.id.clockrow, View.GONE); v.setChronometer(R.id.clocktime, 0, null, false); return; }
            long ran = System.currentTimeMillis() - k.getLong("since") + k.optLong("before");
            v.setViewVisibility(R.id.clockrow, View.VISIBLE);
            v.setTextViewText(R.id.clockwhat, "Clocked on: " + k.optString("num") + " " + k.optString("what"));
            v.setChronometer(R.id.clocktime, android.os.SystemClock.elapsedRealtime() - Math.max(0, ran), null, true);
            Intent i = new Intent(c, MainActivity.class).putExtra("order", k.optString("id")).setData(android.net.Uri.parse("lworders:clock")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            v.setOnClickPendingIntent(R.id.clockrow, PendingIntent.getActivity(c, 7, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        } catch (org.json.JSONException e) {
            v.setViewVisibility(R.id.clockrow, View.GONE);
        }
    }

    private static String when(long at) {
        boolean today = DateFormat.getDateInstance().format(new Date(at)).equals(DateFormat.getDateInstance().format(new Date()));
        return (today ? DateFormat.getTimeInstance(DateFormat.SHORT) : DateFormat.getDateInstance(DateFormat.MEDIUM)).format(new Date(at));
    }

    private void refresh(Context c) {
        PendingResult wait = goAsync();
        new Thread(() -> {
            try {
                Alerts.show(c, Orders.refresh(c));
                redraw(c);
            } finally {
                wait.finish();
            }
        }).start();
    }

    @Override
    public void onReceive(Context c, Intent i) {
        if (REFRESH.equals(i.getAction())) refresh(c);
        else super.onReceive(c, i);
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        RefreshJob.schedule(c);
        redraw(c);
        refresh(c);
    }
}
