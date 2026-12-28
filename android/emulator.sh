#!/usr/bin/env bash
set -euo pipefail
mkdir -p /tmp/evidence
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$PATH"
sudo setfacl -m "u:$(id -un):rw" /dev/kvm || sudo chown "$(id -un)" /dev/kvm
image='system-images;android-35;google_apis;x86_64'
sdkmanager "$image" >/tmp/install.log
echo 'Android image installed'
emulator -version | head -4 || true
echo no | avdmanager create avd --name test35 --package "$image" --force >/dev/null
emulator -avd test35 -no-window -no-snapshot -no-boot-anim -noaudio -gpu swiftshader -memory 3072 -cores 2 -camera-back none -camera-front none > /tmp/emu.log 2>&1 &
pid=$!
trap 'tail -20 /tmp/emu.log; timeout 10 adb logcat -d -s AndroidRuntime chromium > /tmp/evidence/log.txt || true; timeout 10 adb emu kill || true' EXIT
sleep 5
kill -0 "$pid"
timeout 120 adb wait-for-device
echo 'Device connected'
for i in {1..100}; do if adb shell getprop sys.boot_completed | grep -q 1; then break; fi; sleep 2; done
adb shell getprop sys.boot_completed | grep -q 1
adb shell input keyevent 82
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
adb shell wm size 1080x2100
adb shell wm density 400
adb shell svc wifi disable
adb shell svc data disable
adb shell cmd connectivity airplane-mode enable
adb shell settings get global airplane_mode_on | grep -q 1
adb install /tmp/OffDay.apk
adb shell am start -W -n io.github.monktelegramov.offday/.MainActivity
sleep 8
adb exec-out screencap -p > /tmp/evidence/start.png
adb shell uiautomator dump /sdcard/app.xml
adb exec-out cat /sdcard/app.xml > /tmp/evidence/start.xml
grep -q 'Проверить' /tmp/evidence/start.xml
echo 'First launch in airplane mode OK'
python3 android/test.py


