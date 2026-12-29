#!/usr/bin/env bash
set -euo pipefail
mkdir -p /tmp/evidence
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$PATH"
sudo setfacl -m "u:$(id -un):rw" /dev/kvm || sudo chown "$(id -un)" /dev/kvm
sudo apt-get -qq update > /tmp/apt-update.log
sudo apt-get -qq install -y --no-install-recommends libpulse0 libxkbcommon0 libxcb-cursor0 libgl1 > /tmp/apt.log
export ANDROID_USER_HOME="$HOME/.android"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
mkdir -p "$ANDROID_AVD_HOME"
image='system-images;android-35;google_apis;x86_64'
sdkmanager "$image" >/tmp/install.log
echo 'Android image installed'
emulator -version | head -4 || true
echo no | avdmanager create avd --name test35 --package "$image" --force --path "$ANDROID_AVD_HOME/test35.avd"
if [[ ! -f "$ANDROID_AVD_HOME/test35.ini" ]]; then
  test -s "$ANDROID_AVD_HOME/test35.avd/config.ini"
  printf 'avd.ini.encoding=UTF-8\npath=%s/test35.avd\ntarget=android-35\n' "$ANDROID_AVD_HOME" > "$ANDROID_AVD_HOME/test35.ini"
fi
emulator -list-avds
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
adb shell settings put global mobile_data 0
adb shell settings put global mobile_data0 0
adb shell settings put global mobile_data1 0
adb shell cmd connectivity airplane-mode enable
adb shell settings get global airplane_mode_on | grep -q 1
adb shell settings get global mobile_data
adb shell settings get global wifi_on | grep -qE '^(0|3)$'
# Android keeps stale routes for a disconnected Wi-Fi interface while it shuts down.
for i in {1..15}; do
  if ! adb shell ip route get 1.1.1.1; then break; fi
  sleep 2
done
adb shell ip route show table all | grep '^default ' || true
if adb shell ip route get 1.1.1.1; then exit 1; fi
if adb shell ip -6 route get 2606:4700:4700::1111; then exit 1; fi
echo 'Airplane mode active, mobile data and Wi-Fi disabled, no usable external route'
adb install --no-incremental /tmp/OffDay.apk
if [[ -f "$RUNNER_TEMP/ci.p12" ]]; then
  bash android/probe.sh
  exit 0
fi
adb shell am start -W -n io.github.monktelegramov.offday/.MainActivity
sleep 12
for attempt in {1..9}; do
  adb shell uiautomator dump /sdcard/app.xml || true
  adb exec-out cat /sdcard/app.xml > /tmp/evidence/start.xml || true
  adb exec-out screencap -p > /tmp/evidence/start.png
  if grep -q 'Проверить' /tmp/evidence/start.xml; then break; fi
  sleep 3
done
grep -q 'Проверить' /tmp/evidence/start.xml
echo 'First launch in airplane mode OK'
python3 android/test.py
