package com.lwleatherworking.orders;

import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;

import java.util.ArrayList;
import java.util.List;

/** The widget's rows. */
public class WidgetList extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) { return new Rows(getApplicationContext()); }

    private static final class Rows implements RemoteViewsFactory {
        private final Context c;
        private List<Orders.Order> list = new ArrayList<>();
        private List<Orders.Stock> stock = new ArrayList<>();
        private boolean restock;

        Rows(Context c) { this.c = c; }

        @Override public void onCreate() {}
        @Override public void onDataSetChanged() { restock = OrdersWidget.showingRestock(c); list = restock ? new ArrayList<>() : Orders.saved(c); stock = restock ? Orders.restock(c) : new ArrayList<>(); }
        @Override public void onDestroy() {}
        @Override public int getCount() { return restock ? stock.size() : list.size(); }
        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 1; }
        @Override public long getItemId(int i) { return restock ? (i < 0 || i >= stock.size() ? i : stableId(stock.get(i))) : i < 0 || i >= list.size() ? i : stableId(list.get(i)); }
        @Override public boolean hasStableIds() { return true; }

        @Override
        public RemoteViews getViewAt(int i) {
            if (restock) return i < 0 || i >= stock.size() ? new RemoteViews(c.getPackageName(), R.layout.widget_row) : row(c, stock.get(i), true);
            if (i < 0 || i >= list.size()) return new RemoteViews(c.getPackageName(), R.layout.widget_row);
            return row(c, list.get(i), true);
        }
    }

    /** One id per order, so a row is never mistaken for the one that stood there before. */
    static long stableId(Orders.Order o) { return ((long) o.id.hashCode() << 32) ^ (o.num.hashCode() & 0xFFFFFFFFL); }

    static long stableId(Orders.Stock s) { return ((long) ("restock:" + s.id).hashCode() << 32) ^ 0x5EEDL; }

    /** One item to restock: how many to make, then what it is and how many are on the shelf. A tap opens Inventory. */
    static RemoteViews row(Context c, Orders.Stock s, boolean withPic) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_row);
        int show = s.stock <= 0 || s.need > s.stock ? R.id.tag_late : R.id.tag_plain;   // none left, or not enough for open orders
        for (int id : new int[]{R.id.tag_plain, R.id.tag_soon, R.id.tag_late}) v.setViewVisibility(id, id == show ? View.VISIBLE : View.GONE);
        v.setTextViewText(show, "Make " + s.make);
        v.setTextViewText(R.id.what, s.name);
        v.setTextViewText(R.id.size, s.size);
        v.setViewVisibility(R.id.size, s.size.isEmpty() ? View.GONE : View.VISIBLE);
        v.setTextViewText(R.id.who, Math.max(0, s.stock) + " in stock" + (s.need > 0 ? " · " + s.need + " for open orders" : ""));
        Bitmap pic = withPic && !s.pic.isEmpty() ? Pictures.get(c, s.pic) : null;
        if (pic != null) v.setImageViewBitmap(R.id.pic, pic);
        else v.setImageViewResource(R.id.pic, 0);
        v.setViewVisibility(R.id.pic, pic == null ? View.GONE : View.VISIBLE);
        v.setOnClickFillInIntent(R.id.row, new Intent().putExtra("page", "products"));
        return v;
    }

    /** One order's row. Every part is set each time, so nothing is left over from another order. */
    static RemoteViews row(Context c, Orders.Order o, boolean withPic) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_row);
            Integer d = o.days();
            String tag = d == null ? "No date" : d < 0 ? "Late" : d == 0 ? "Today" : d == 1 ? "1 day" : d + " days";
            int show = d == null || d > 3 ? R.id.tag_plain : d < 0 ? R.id.tag_late : R.id.tag_soon;   // due within 3 days stands out
            for (int id : new int[]{R.id.tag_plain, R.id.tag_soon, R.id.tag_late}) v.setViewVisibility(id, id == show ? View.VISIBLE : View.GONE);
            v.setTextViewText(show, tag);
            v.setTextViewText(R.id.what, o.title());
            v.setTextViewText(R.id.size, o.size);
            v.setViewVisibility(R.id.size, o.size.isEmpty() ? View.GONE : View.VISIBLE);
            String stage = o.status.equals("making") ? " · In progress" : o.status.equals("ready") ? " · Ready" : o.status.equals("deposit") ? " · Deposit paid" : o.status.equals("enquiry") ? " · Enquiry" : "";
            v.setTextViewText(R.id.who, (o.who.isEmpty() ? "" : o.who + " · ") + o.num + stage);
            Bitmap pic = withPic ? Pictures.get(c, o.pic) : null;
            if (pic == null && withPic) pic = Pictures.outline(c, o);
            if (pic != null) v.setImageViewBitmap(R.id.pic, pic);
            else v.setImageViewResource(R.id.pic, 0);   // clear it, never keep another order's picture
            v.setViewVisibility(R.id.pic, pic == null ? View.GONE : View.VISIBLE);
            v.setOnClickFillInIntent(R.id.row, new Intent().putExtra("order", o.id));
            return v;
    }
}
