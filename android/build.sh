#!/usr/bin/env bash
# Run from the repository root with Node 24, JDK 17, Android SDK 35, Python 3 and zip.
set -euo pipefail
export PATH="$ANDROID_HOME/build-tools/35.0.0:$PATH"
sdk="$ANDROID_HOME/platforms/android-35/android.jar"
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
npm ci
VITE_ANDROID=1 npm run build
mkdir -p "$out/res/drawable-nodpi" "$out/classes"
cp dist/vendor/512.png "$out/res/drawable-nodpi/icon.png"
aapt2 compile --dir "$out/res" -o "$out/resources.zip"
aapt2 link -I "$sdk" --manifest android/AndroidManifest.xml -o "$out/base.apk" "$out/resources.zip"
javac --release 8 -encoding UTF-8 -classpath "$sdk" -d "$out/classes" android/MainActivity.java
d8 --min-api 28 --lib "$sdk" --output "$out" "$out"/classes/io/github/monktelegramov/offday/*.class
# Preserve original names including .gz and .mjs, without AAPT transformations.
python3 - "$out" <<'PY'
from pathlib import Path
import sys, zipfile
base=Path(sys.argv[1])
with zipfile.ZipFile(base/'base.apk','a',zipfile.ZIP_DEFLATED) as z:
    z.write(base/'classes.dex','classes.dex')
    paths=[]
    for f in sorted(Path('dist').rglob('*')):
        if not f.is_file() or f.name=='sw.js' or f.name.startswith('maps-'): continue
        name=f.relative_to('dist').as_posix()
        if f.stat().st_size==0: raise ValueError(name)
        z.write(f,'assets/web/'+name)
        paths.append(name)
    z.writestr('assets/inventory','\n'.join(paths))
    print(len(paths),'APK resources')
PY
zipalign -f -p 4 "$out/base.apk" OffDay-unsigned.apk
aapt2 dump badging OffDay-unsigned.apk | head -n 12 || true
if aapt2 dump permissions OffDay-unsigned.apk | grep -q 'uses-permission'; then exit 1; fi
