#!/bin/bash
# Builds the signed bundle that the Play Store takes: tools/godot/bundle.sh out.aab  (needs what apk.sh needs, and the network the first time, for Gradle)
# NAMMA_UPLOAD_KEY is the store's upload key, NAMMA_UPLOAD_PASSWORD its password. Neither is ever in the repository.
set -e; root=$(cd "$(dirname "$0")/../.." && pwd); out=$(realpath "$1"); cd "$root/godot"; key="${NAMMA_UPLOAD_KEY:-$HOME/.config/godot/upload.keystore}"; pass="${NAMMA_UPLOAD_PASSWORD:-$(cat "$HOME/.config/godot/upload.pass")}"
t=$(ls -d "$HOME"/.local/share/godot/export_templates/4.7.2* | tail -1); if [ ! -f android/build/build.gradle ]; then mkdir -p android/build; unzip -q -o "$t/android_source.zip" -d android/build; touch android/build/.gdignore; cp "$t/version.txt" android/.build_version; fi
export GODOT_ANDROID_KEYSTORE_RELEASE_PATH="$key" GODOT_ANDROID_KEYSTORE_RELEASE_USER=upload GODOT_ANDROID_KEYSTORE_RELEASE_PASSWORD="$pass"
"${GODOT:-godotcs}" --headless --export-release "Play Store" "$out"; ls -la "$out"
