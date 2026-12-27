#!/bin/bash
# Runs the built app on the virtual phone that's already started
P=com.lwleatherworking.orders
adb install -r app/build/outputs/apk/debug/app-debug.apk && adb install -r app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk || exit 1
adb shell appwidget grantbind --package $P --user 0
[ "$(adb shell getprop ro.build.version.sdk | tr -d '\r')" -ge 33 ] && adb shell pm grant $P android.permission.POST_NOTIFICATIONS
adb shell settings put global hide_error_dialogs 1   # the virtual phone's own complaints, not ours
adb logcat -c
adb shell am instrument -w $P.test/$P.PhoneTest | tee result.txt
mkdir -p pictures; adb pull /sdcard/Android/data/$P/files/. pictures/
# The widget's picture (made-up orders) goes in the log too
[ -f pictures/2-widget.png ] && python3 -c "import PIL" 2>/dev/null || pip install -q pillow --break-system-packages
for f in 1b-choose 2-widget 2b-clock 2c-restock; do [ -f pictures/$f.png ] && python3 -c "
import base64,io
from PIL import Image
i=Image.open('pictures/$f.png').convert('RGB');i=i.resize((540,540*i.height//i.width));b=io.BytesIO();i.save(b,'JPEG',quality=70)
t=base64.b64encode(b.getvalue()).decode()
for n in range(0,len(t),2000): print('PICTURE-$f',t[n:n+2000])"
done
version() { adb shell dumpsys package $P | grep -m1 -oE "versionCode=[0-9]+" | cut -d= -f2; }
if grep -q "PHONE TEST PASSED" result.txt; then
  # Then the app updates itself, from 1.999998 to 1.999999
  adb shell appops set $P REQUEST_INSTALL_PACKAGES allow
  adb push next.apk /sdcard/Android/data/$P/files/next.apk
  echo "Before: $(version)"
  adb shell am instrument -w -e update yes $P.test/$P.PhoneTest > update.txt 2>&1 &
  for i in $(seq 1 45); do
    sleep 3; [ "$(version)" = 999999 ] && break
    # Older phones ask first: tap their Install or Update button
    adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1; B=$(adb shell cat /sdcard/ui.xml 2>/dev/null | grep -oiE 'text="(install|update)"[^>]*bounds="[^"]*"' | head -1 | grep -oE '[0-9]+' | tail -4 | tr '\n' ' ')
    if [ -n "$B" ]; then set -- $B; echo "Android asked first"; adb shell input tap $((($1+$3)/2)) $((($2+$4)/2)); fi
  done
  sleep 6; echo "After: $(version)"; cat update.txt
  if [ "$(version)" = 999999 ]; then
    for i in $(seq 1 15); do adb shell dumpsys notification --noredact | grep -q "LW Orders is up to date" && T=yes && echo "Told you it's done, after about $((i*3)) seconds" && break; sleep 3; done
    [ -n "$T" ] || { echo "::error::No notification after updating"; adb logcat -d | grep -iE "lwleather|AndroidRuntime" | tail -40; exit 1; }
    adb logcat -c; adb shell am start -W -n $P/.MainActivity; sleep 8; adb shell pidof $P > /dev/null && echo "SELF UPDATE PASSED" && exit 0
  fi
fi
echo "::error::The app failed on the virtual phone"
adb logcat -d | grep -E "PackageInstaller|PackageManager|InstallPackage|Killing|PhoneTest|LWOrders|InstallStaging|UpdateReceiver|BackgroundActivity|ActivityTaskManager.*(lwleather|nstall)" | tail -70
adb logcat -d -s AndroidRuntime:E PhoneTest:E RemoteViews:W AppWidgetHostView:W | tail -60
exit 1
