#!/bin/bash
# Builds Godot's own Android engine with one small addition: it asks the graphics driver for ray queries (tools/godot/rayquery.patch,
# taken from Godot's later source). Without it the game runs the same but has no ray tracing. About a quarter of an hour.
#   tools/godot/engine.sh folder   then: export NAMMA_ENGINE=folder/libgodot_android.so
set -e; here=$(cd "$(dirname "$0")" && pwd); mkdir -p "$1"; cd "$1"; [ -d src ] || git clone -q --depth 1 -b 4.7.2-stable https://github.com/godotengine/godot.git src; cd src; git apply "$here/rayquery.patch" || true
python3 -m venv ../venv; ../venv/bin/pip -q install scons; ../venv/bin/python misc/scripts/install_swappy_android.py; ../venv/bin/scons -j"$(nproc)" platform=android arch=arm64 target=template_release production=yes module_mono_enabled=yes swappy=yes debug_symbols=no
cp platform/android/java/lib/libs/release/arm64-v8a/libgodot_android.so ..; ls -la ../libgodot_android.so
