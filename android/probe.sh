#!/usr/bin/env bash
set -euxo pipefail
export PATH="$ANDROID_HOME/build-tools/35.0.0:$PATH"
sdk="$ANDROID_HOME/platforms/android-35/android.jar"
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
mkdir -p "$out/classes"
cat >"$out/AndroidManifest.xml" <<'XML'
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="io.github.monktelegramov.offday.test">
  <uses-sdk android:minSdkVersion="28" android:targetSdkVersion="35"/>
  <application android:label="OffDay CI"/>
  <instrumentation android:name=".OfflineProbe" android:targetPackage="io.github.monktelegramov.offday"/>
</manifest>
XML
aapt2 link -I "$sdk" --manifest "$out/AndroidManifest.xml" -o "$out/test.apk"
javac --release 8 -encoding UTF-8 -classpath "$sdk" -d "$out/classes" android/OfflineProbe.java
d8 --min-api 28 --lib "$sdk" --output "$out" "$out"/classes/io/github/monktelegramov/offday/test/*.class
(cd "$out"; zip -q test.apk classes.dex)
zipalign -f 4 "$out/test.apk" "$out/aligned.apk"
apksigner sign --ks "$RUNNER_TEMP/ci.p12" --ks-pass pass:testonly --out "$out/probe.apk" "$out/aligned.apk"
adb install "$out/probe.apk"
for stage in import unlock; do
    adb shell am force-stop io.github.monktelegramov.offday
    adb shell settings get global airplane_mode_on | grep -q 1
    adb shell settings get global wifi_on | grep -qE '^(0|3)$'
    adb shell settings get global mobile_data
    adb shell ip route show
    if adb shell ip route get 1.1.1.1; then echo 'External route still present'; exit 1; fi
    adb shell am instrument -w -e stage "$stage" io.github.monktelegramov.offday.test/.OfflineProbe | tee "$out/result"
    for shot in start resources demo import saved reopened error; do
        if adb shell test -f "/sdcard/$shot.png"; then adb pull "/sdcard/$shot.png" /tmp/evidence/; fi
    done
    grep -q "OFFLINE_PASS_$stage" "$out/result"
done
