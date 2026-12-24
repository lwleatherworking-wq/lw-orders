#!/bin/bash
P=com.lwleatherworking.orders
adb install -r app/build/outputs/apk/debug/app-debug.apk && adb install -r app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk || exit 1
[ "$(adb shell getprop ro.build.version.sdk | tr -d '\r')" -ge 33 ] && adb shell pm grant $P android.permission.POST_NOTIFICATIONS
adb shell mkdir -p /sdcard/Android/data/$P/files; adb push page-A.html /sdcard/Android/data/$P/files/; adb push page-B.html /sdcard/Android/data/$P/files/
adb shell settings put global hide_error_dialogs 1
adb logcat -c
adb shell am instrument -w $P.test/$P.PhoneTest | tee result.txt
adb logcat -d -s SWIPE:I PhoneTest:E
mkdir -p pictures; adb pull /sdcard/Android/data/$P/files/. pictures/
grep -q "PHONE TEST PASSED" result.txt
