#!/bin/bash
# Runs the built app on the virtual phone that's already started
P=com.lwleatherworking.orders
adb install -r app/build/outputs/apk/debug/app-debug.apk && adb install -r app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk || exit 1
adb shell appwidget grantbind --package $P --user 0
[ "$(adb shell getprop ro.build.version.sdk | tr -d '\r')" -ge 33 ] && adb shell pm grant $P android.permission.POST_NOTIFICATIONS
adb logcat -c
adb shell am instrument -w $P.test/$P.PhoneTest | tee result.txt
mkdir -p pictures; adb pull /sdcard/Android/data/$P/files/. pictures/
if grep -q "PHONE TEST PASSED" result.txt; then exit 0; fi
echo "::error::The app failed on the virtual phone"
adb logcat -d -s AndroidRuntime:E PhoneTest:E RemoteViews:W AppWidgetHostView:W | tail -60
exit 1
