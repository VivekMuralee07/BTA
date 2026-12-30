#!/bin/bash
# Builds the signed Android app: tools/godot/apk.sh out.apk  (needs Godot 4.7.2 .NET with Android export templates, dotnet 9+, JDK 17, Android SDK 36)
set -e; root=$(cd "$(dirname "$0")/../.." && pwd); out=$(realpath "$1"); cd "$root/godot"
# The key that signs the app is never in the repository. The same key must be used again for a new build to install over the old one.
key="${NAMMA_KEY:-$HOME/.config/godot/debug.keystore}"; [ -f "$key" ] || keytool -genkeypair -keystore "$key" -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US"
export GODOT_ANDROID_KEYSTORE_RELEASE_PATH="$key" GODOT_ANDROID_KEYSTORE_RELEASE_USER=androiddebugkey GODOT_ANDROID_KEYSTORE_RELEASE_PASSWORD="${NAMMA_KEY_PASSWORD:-android}"
"${GODOT:-godotcs}" --headless --export-release Android "$out"
