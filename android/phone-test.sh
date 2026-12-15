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
for f in 1b-choose 2-widget; do [ -f pictures/$f.png ] && python3 -c "
import base64,io
from PIL import Image
i=Image.open('pictures/$f.png').convert('RGB');i=i.resize((540,540*i.height//i.width));b=io.BytesIO();i.save(b,'JPEG',quality=70)
t=base64.b64encode(b.getvalue()).decode()
for n in range(0,len(t),2000): print('PICTURE-$f',t[n:n+2000])"
done
if grep -q "PHONE TEST PASSED" result.txt; then exit 0; fi
echo "::error::The app failed on the virtual phone"
adb logcat -d -s AndroidRuntime:E PhoneTest:E RemoteViews:W AppWidgetHostView:W | tail -60
exit 1
