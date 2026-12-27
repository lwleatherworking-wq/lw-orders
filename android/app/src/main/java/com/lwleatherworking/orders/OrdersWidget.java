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
    private static final String REFRESH = "com.lwleatherworking.orders.REFRESH", SHOW = "com.lwleatherworking.orders.SHOW";

    /** Which list the widget shows: your orders, or what to restock. Switched by the two buttons at the top. */
    static boolean showingRestock(Context c) { return "restock".equals(Orders.store(c).getString("view", "orders")); }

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
        boolean out = state.equals("signin"), stockView = showingRestock(c) && !out;
        List<Orders.Stock> stock = Orders.restock(c);
        long checked = Orders.restockAt(c);
        if (stockView) {
            v.setTextViewText(R.id.title, stock.size() + " to restock");
            v.setTextViewText(R.id.when, checked == 0 ? "" : "Stock checked " + when(checked));
            v.setViewVisibility(R.id.when, checked == 0 ? View.GONE : View.VISIBLE);
            v.setTextViewText(R.id.empty, checked == 0 ? "Check stock in the app's Inventory and your restock list shows here" : "Nothing to restock");
        } else {
            v.setTextViewText(R.id.title, out || at == 0 ? c.getString(R.string.app_name) : c.getResources().getQuantityString(R.plurals.orders, n, n));
            v.setTextViewText(R.id.when, at == 0 || out ? "" : (state.equals("late") ? "Not updated since " : "Updated ") + when(at));
            v.setViewVisibility(R.id.when, at == 0 || out ? View.GONE : View.VISIBLE);
            v.setTextViewText(R.id.empty, c.getString(out ? R.string.widget_signin : at == 0 ? R.string.widget_loading : R.string.widget_none));
        }
        // Orders | Restock, at the top
        v.setViewVisibility(R.id.views, out ? View.GONE : View.VISIBLE);
        v.setTextViewText(R.id.view_orders_t, "Orders" + (at == 0 ? "" : " · " + n));
        v.setTextViewText(R.id.view_restock_t, "Restock" + (checked == 0 ? "" : " · " + stock.size()));
        v.setViewVisibility(R.id.line_orders, stockView ? View.INVISIBLE : View.VISIBLE);   // the list showing is underlined, the other is quieter
        v.setViewVisibility(R.id.line_restock, stockView ? View.VISIBLE : View.INVISIBLE);
        v.setTextColor(R.id.view_orders_t, c.getColor(stockView ? R.color.soft : R.color.ink));
        v.setTextColor(R.id.view_restock_t, c.getColor(stockView ? R.color.ink : R.color.soft));
        v.setContentDescription(R.id.view_orders, stockView ? "Show orders" : "Showing orders");
        v.setContentDescription(R.id.view_restock, stockView ? "Showing restock list" : "Show restock list");
        v.setOnClickPendingIntent(R.id.view_orders, PendingIntent.getBroadcast(c, 20, new Intent(c, OrdersWidget.class).setAction(SHOW).putExtra("view", "orders"), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        v.setOnClickPendingIntent(R.id.view_restock, PendingIntent.getBroadcast(c, 21, new Intent(c, OrdersWidget.class).setAction(SHOW).putExtra("view", "restock"), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));

        if (Build.VERSION.SDK_INT >= 31) {
            // The rows travel in the same update as the header, so they can never disagree
            RemoteViews.RemoteCollectionItems.Builder rows = new RemoteViews.RemoteCollectionItems.Builder().setHasStableIds(true).setViewTypeCount(1);
            if (stockView) for (int i = 0; i < stock.size(); i++) rows.addItem(WidgetList.stableId(stock.get(i)), WidgetList.row(c, stock.get(i), i < PICS));
            else for (int i = 0; i < orders.size(); i++) rows.addItem(WidgetList.stableId(orders.get(i)), WidgetList.row(c, orders.get(i), i < PICS));
            v.setRemoteAdapter(R.id.list, rows.build());
        } else {
            v.setRemoteAdapter(R.id.list, new Intent(c, WidgetList.class));
        }
        clockRow(c, v);
        v.setEmptyView(R.id.list, R.id.empty);
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent app = PendingIntent.getActivity(c, 1, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        v.setOnClickPendingIntent(R.id.title, app);
        v.setOnClickPendingIntent(R.id.logo, app);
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
            org.json.JSONObject k = s.isEmpty() ? null : new org.json.JSONObject(s);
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
        else if (SHOW.equals(i.getAction())) { Orders.store(c).edit().putString("view", "restock".equals(i.getStringExtra("view")) ? "restock" : "orders").commit(); redraw(c); }
        else super.onReceive(c, i);
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        RefreshJob.schedule(c);
        redraw(c);
        refresh(c);
    }
}
