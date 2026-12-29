#!/bin/bash
set -euo pipefail
mkdir -p build/evidence
xcodebuild -project ios/OffDay.xcodeproj -scheme OffDay -configuration Release -derivedDataPath build/sim -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build -quiet
device=$(xcrun simctl list devices available -j | python3 -c 'import sys,json; print(next(d["udid"] for rt,ds in sorted(json.load(sys.stdin)["devices"].items(), reverse=True) if "iOS" in rt for d in ds if "iPhone" in d["name"]))')
xcrun simctl list devices available | grep "$device"
xcrun simctl boot "$device"
xcrun simctl bootstatus "$device" -b
app=io.github.monktelegramov.offday
xcrun simctl install "$device" build/sim/Build/Products/Release-iphonesimulator/OffDay.app
for phase in import unlock; do
  SIMCTL_CHILD_OFFDAY_TEST="$phase" xcrun simctl launch "$device" "$app"
  root=$(xcrun simctl get_app_container "$device" "$app" data)
  result="$root/Documents/result-$phase"
  for i in {1..68}; do test -f "$result" && break; sleep 1; done
  sleep 2
  xcrun simctl io "$device" screenshot "build/evidence/$phase.png"
  if [ ! -f "$result" ]; then
    xcrun simctl spawn "$device" log show --style compact --last 1m --predicate 'process == "OffDay"' | tail -40
    exit 1
  fi
  cat "$result"
  cp "$result" "build/evidence/$phase.txt"
  grep -q "^PASS $phase" "$result"
  xcrun simctl terminate "$device" "$app"
done
xcrun simctl shutdown "$device"
