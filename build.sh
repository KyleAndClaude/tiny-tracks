#!/bin/bash
# Builds TinyTracks.apk with Ubuntu's aapt, dalvik-exchange, zipalign and apksigner packages.
# Add VARIANT=trial for TinyTracks-Trial.apk, which tries out paid paint with pretend payments. It is a separate app, so both can be installed.
# Usage: KEYSTORE_PASSWORD=<your password> ./build.sh <Android 13 framework jar, such as org.robolectric:android-all:13-robolectric-9030017>
set -euo pipefail
cd "$(dirname "$0")"
sdk=$1
: "${KEYSTORE_PASSWORD:?Set KEYSTORE_PASSWORD to the password for your signing key}"
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
mkdir "$out/gen" "$out/classes"
cp -r assets res AndroidManifest.xml "$out/"
apk=TinyTracks.apk
extra=()
case "${VARIANT:-}" in
  '') ;;
  trial)
    apk=TinyTracks-Trial.apk
    extra=(--rename-manifest-package com.tinytracks.trial)
    sed -i "s/root.TINY_SHOP || 'off'/'trial'/" "$out/assets/shop.js"
    grep -q "mode: 'trial'" "$out/assets/shop.js"
    sed -i 's/>Tiny Tracks</>Tiny Tracks Trial</' "$out/res/values/strings.xml"
    sed -i 's/android:versionName="\([^"]*\)"/android:versionName="\1-trial"/' "$out/AndroidManifest.xml" ;;
  *) echo "Unknown VARIANT: $VARIANT" >&2; exit 1 ;;
esac
aapt package -f -m -J "$out/gen" -M "$out/AndroidManifest.xml" -S "$out/res" -A "$out/assets" -I "$sdk" "${extra[@]}" -F "$out/app.apk"
javac -nowarn -Xlint:-options --release 8 -classpath "$sdk" -d "$out/classes" $(find src "$out/gen" -name '*.java')
dalvik-exchange --dex --min-sdk-version=22 --output="$out/classes.dex" "$out/classes"
(cd "$out" && aapt add app.apk classes.dex >/dev/null)
zipalign -f 4 "$out/app.apk" "$out/aligned.apk"
# Your signing key. Never publish it, and keep it: updates only install over the old app if they are signed with the same key.
key=${KEYSTORE:-signing.jks}
export KEYSTORE_PASSWORD
[ -f "$key" ] || keytool -genkeypair -keystore "$key" -storepass:env KEYSTORE_PASSWORD -alias app -keyalg RSA \
  -keysize 2048 -validity 10000 -dname "CN=Tiny Tracks" 2>/dev/null
apksigner sign --min-sdk-version 22 --ks "$key" --ks-pass env:KEYSTORE_PASSWORD --out "$apk" "$out/aligned.apk"
rm -f "$apk.idsig"
