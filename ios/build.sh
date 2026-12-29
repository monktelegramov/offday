#!/bin/bash
set -euo pipefail
npm ci
VITE_IOS=1 npm run build
node ios/prepare.mjs
mkdir -p build/ios/Payload
xcodebuild -project ios/OffDay.xcodeproj -scheme OffDay -configuration Release -derivedDataPath build/device -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO build -quiet
cp -R build/device/Build/Products/Release-iphoneos/OffDay.app build/ios/Payload/
app=build/ios/Payload/OffDay.app
test -s "$app/Web/vendor/rus.traineddata.gz"
test -s "$app/Web/vendor/zxing_reader.wasm"
test -s "$app/Assets.car"
lipo "$app/OffDay" -verify_arch arm64
if LC_ALL=C grep -a -q 'OFFDAY_TEST' "$app/OffDay"; then exit 1; fi
(cd build/ios; zip -qry ../OffDay-v0.1.0-unsigned.ipa Payload)
zip -qry build/OffDay-iPhone-Xcode.zip ios -x '*/xcuserdata/*' '*/.DS_Store'
shasum -a 256 build/*.ipa
