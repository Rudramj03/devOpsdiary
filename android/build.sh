#!/usr/bin/env bash
# Manual APK build (no gradle — friendly to low-RAM servers).
set -euo pipefail

SDK=/opt/android-sdk
BT=$SDK/build-tools/34.0.0
PLATFORM=$SDK/platforms/android-34/android.jar
ROOT="$(cd "$(dirname "$0")" && pwd)"
BUILD=$ROOT/build
# Keystore lives OUTSIDE the web root: this repo is served as static files, so
# anything under $ROOT is publicly downloadable. Override with KEYSTORE=... .
KEYSTORE="${KEYSTORE:-$HOME/keys/devopsdiary.keystore}"
# Keystore password read from the environment — do not hardcode secrets.
# Set it before running, e.g.:  KS_PASS=your-pass ./build.sh
KS_PASS="${KS_PASS:?Set KS_PASS to the keystore password}"
# Sits at the site root, the way rasoi.apk does — the footer links to it.
DEPLOY="$ROOT/../devopsdiary.apk"

rm -rf "$BUILD"
mkdir -p "$BUILD/obj" "$BUILD/dex" "$BUILD/compiled"

echo "==> 1/8 icons"
python3 "$ROOT/make_icons.py"

echo "==> 2/8 aapt2 compile resources"
"$BT/aapt2" compile --dir "$ROOT/res" -o "$BUILD/compiled/res.zip"

echo "==> 3/8 aapt2 link"
"$BT/aapt2" link -I "$PLATFORM" --manifest "$ROOT/AndroidManifest.xml" \
  -o "$BUILD/base.apk" "$BUILD/compiled/res.zip" --auto-add-overlay

echo "==> 4/8 javac"
javac -source 8 -target 8 -Xlint:-options \
  -bootclasspath "$PLATFORM" -classpath "$PLATFORM" \
  -d "$BUILD/obj" "$ROOT"/java/com/devopsdiary/app/*.java

echo "==> 5/8 d8 (dex)"
"$BT/d8" --release --lib "$PLATFORM" --min-api 24 \
  --output "$BUILD/dex" $(find "$BUILD/obj" -name '*.class')
(cd "$BUILD/dex" && zip -qu ../base.apk classes.dex)

echo "==> 6/8 zipalign"
"$BT/zipalign" -f 4 "$BUILD/base.apk" "$BUILD/aligned.apk"

echo "==> 7/8 sign"
if [ ! -f "$KEYSTORE" ]; then
  echo "    no keystore at $KEYSTORE — generating a new one"
  mkdir -p "$(dirname "$KEYSTORE")" && chmod 700 "$(dirname "$KEYSTORE")"
  keytool -genkeypair -v -keystore "$KEYSTORE" -alias devopsdiary \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$KS_PASS" -keypass "$KS_PASS" \
    -dname "CN=DevOps Diary, OU=Dev, O=DevOps Diary, L=Internet, C=US" >/dev/null 2>&1
fi
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass "pass:$KS_PASS" \
  --key-pass "pass:$KS_PASS" --out "$BUILD/DevOpsDiary.apk" "$BUILD/aligned.apk"
"$BT/apksigner" verify "$BUILD/DevOpsDiary.apk"

echo "==> 8/8 deploy"
mkdir -p "$(dirname "$DEPLOY")"
cp "$BUILD/DevOpsDiary.apk" "$DEPLOY"
ls -lh "$DEPLOY"
echo "APK ready: $DEPLOY"
