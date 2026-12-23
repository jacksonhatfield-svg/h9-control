#!/bin/bash
# Build a locally signed application for the current Mac.
set -euo pipefail
cd "$(dirname "$0")"
if ! /usr/bin/xcode-select -p >/dev/null 2>&1; then
    echo "Install Apple's Command Line Tools with xcode-select --install, then try again."
    exit 1
fi
mkdir -p build
work=$(/usr/bin/mktemp -d "$PWD/build/H9.XXXXXXXX")
app="$work/H9 Control.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
cp Resources/Info.plist "$app/Contents/"
cp Resources/Headphones.icns "$app/Contents/Resources/"
# The panel is the built Smooth frontend, one file. Rebuild it with npm run build in Frontends/Smooth.
cp Frontends/Smooth/preview.html "$app/Contents/Resources/Panel.html"
/usr/bin/xcrun clang -std=c11 -Wall -Wextra Source/Test.c -o "$work/test"
"$work/test"
/usr/bin/xcrun clang -fobjc-arc -fblocks -Os -mmacosx-version-min=12.0 Source/H9.m \
    -framework Cocoa -framework IOBluetooth -framework CoreBluetooth -framework CoreAudio -framework Carbon -framework WebKit -framework ServiceManagement \
    -o "$app/Contents/MacOS/H9Control"
/usr/bin/codesign --force --sign - "$app"
/usr/bin/codesign --verify --strict "$app"
echo "Built $app"
if [[ -z "${CI:-}" ]]; then
    /usr/bin/open -R "$app"
fi
