#!/bin/bash
# Builds the signed Android app: tools/godot/apk.sh out.apk  (needs Godot 4.7.2 .NET with Android export templates, dotnet 9+, JDK 17, Android SDK 36)
set -e; root=$(cd "$(dirname "$0")/../.." && pwd); out=$(realpath "$1"); cd "$root/godot"
# The key that signs the app is never in the repository. The same key must be used again for a new build to install over the old one.
key="${NAMMA_KEY:-$HOME/.config/godot/debug.keystore}"; [ -f "$key" ] || keytool -genkeypair -keystore "$key" -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US"
export GODOT_ANDROID_KEYSTORE_RELEASE_PATH="$key" GODOT_ANDROID_KEYSTORE_RELEASE_USER=androiddebugkey GODOT_ANDROID_KEYSTORE_RELEASE_PASSWORD="${NAMMA_KEY_PASSWORD:-android}"
"${GODOT:-godotcs}" --headless --export-release Android "${out%.apk}-big.apk"
# Leave out link libraries that only a developer would need, pack the pictures, then line up and sign again
# The engine that can ask for ray tracing (tools/godot/engine.sh) takes the place of the ordinary one
if [ -f "$NAMMA_ENGINE" ]; then t=$(mktemp -d); mkdir -p "$t/lib/arm64-v8a"; cp "$NAMMA_ENGINE" "$t/lib/arm64-v8a/libgodot_android.so"; (cd "$t" && zip -q "$(realpath "${out%.apk}-big.apk")" lib/arm64-v8a/libgodot_android.so); rm -r "$t"; echo "with ray tracing"; else echo "WITHOUT ray tracing: NAMMA_ENGINE is not set"; fi
bt=$(ls -d "${ANDROID_HOME:-/opt/android}"/build-tools/* | tail -1); zip -q -d "${out%.apk}-big.apk" 'lib/arm64-v8a/*.a'; python3 "$root/tools/godot/squeeze.py" "${out%.apk}-big.apk" "${out%.apk}-small.apk"; "$bt/zipalign" -f -P 16 4 "${out%.apk}-small.apk" "$out"; rm "${out%.apk}-big.apk" "${out%.apk}-small.apk"
"$bt/apksigner" sign --ks "$key" --ks-pass env:GODOT_ANDROID_KEYSTORE_RELEASE_PASSWORD --ks-key-alias androiddebugkey "$out"; "$bt/apksigner" verify "$out" && ls -la "$out"
