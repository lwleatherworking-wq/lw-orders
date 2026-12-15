package com.lwleatherworking.orders;

import android.content.Context;
import android.content.pm.PackageManager;

final class BuildNumber {
    private BuildNumber() {}

    @SuppressWarnings("deprecation")
    static int of(Context c) {
        try {
            return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionCode;
        } catch (PackageManager.NameNotFoundException e) {
            return Integer.MAX_VALUE;
        }
    }
}
