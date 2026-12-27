#!/bin/bash
# Builds TinyTracks.apk with Ubuntu's aapt, dalvik-exchange, zipalign and apksigner packages.
# Usage: KEYSTORE_PASSWORD=<your password> ./build.sh <Android 13 framework jar, such as org.robolectric:android-all:13-robolectric-9030017>
set -euo pipefail
cd "$(dirname "$0")"
sdk=$1
: "${KEYSTORE_PASSWORD:?Set KEYSTORE_PASSWORD to the password for your signing key}"
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
mkdir "$out/gen" "$out/classes"
aapt package -f -m -J "$out/gen" -M AndroidManifest.xml -S res -A assets -I "$sdk" -F "$out/app.apk"
javac -nowarn -Xlint:-options --release 8 -classpath "$sdk" -d "$out/classes" $(find src "$out/gen" -name '*.java')
dalvik-exchange --dex --min-sdk-version=22 --output="$out/classes.dex" "$out/classes"
(cd "$out" && aapt add app.apk classes.dex >/dev/null)
zipalign -f 4 "$out/app.apk" "$out/aligned.apk"
# Your signing key. Never publish it, and keep it: updates only install over the old app if they are signed with the same key.
key=${KEYSTORE:-signing.jks}
export KEYSTORE_PASSWORD
[ -f "$key" ] || keytool -genkeypair -keystore "$key" -storepass:env KEYSTORE_PASSWORD -alias app -keyalg RSA \
  -keysize 2048 -validity 10000 -dname "CN=Tiny Tracks" 2>/dev/null
apksigner sign --min-sdk-version 22 --ks "$key" --ks-pass env:KEYSTORE_PASSWORD --out TinyTracks.apk "$out/aligned.apk"
rm -f TinyTracks.apk.idsig
