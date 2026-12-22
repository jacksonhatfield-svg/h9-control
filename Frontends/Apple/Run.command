#!/bin/bash
# Build the Apple frontend preview and open it. Needs only Apple's Command Line Tools.
# "bash Run.command build" builds without opening.
set -euo pipefail
cd "$(dirname "$0")"
if ! /usr/bin/xcode-select -p >/dev/null 2>&1; then
    echo "Install Apple's Command Line Tools with xcode-select --install, then try again."
    exit 1
fi
sdk=$(/usr/bin/xcrun --show-sdk-version)
if [[ "${sdk%%.*}" -lt 26 ]]; then
    echo "Building with the macOS $sdk SDK. Controls will use Apple's older style until you update the Command Line Tools."
fi
app="$PWD/build/H9 Control Preview.app"
/usr/bin/pkill -x H9ControlPreview 2>/dev/null || true
rm -rf "$app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
cp Resources/Info.plist "$app/Contents/"
cp ../../Resources/Headphones.icns "$app/Contents/Resources/"
for image in ../Shared/h9-hero.png Resources/h9-hero.png; do
    if [[ -f "$image" ]]; then
        /usr/bin/sips --resampleHeight 800 "$image" --out "$app/Contents/Resources/h9-hero.png" >/dev/null
        break
    fi
done
/usr/bin/xcrun swiftc -parse-as-library -swift-version 5 -O \
    -target "$(uname -m)-apple-macos14.0" -module-name H9ControlPreview \
    Sources/*.swift -o "$app/Contents/MacOS/H9ControlPreview"
/usr/bin/codesign --force --sign - "$app"
/usr/bin/codesign --verify --strict "$app"
echo "Built $app"
if [[ "${1:-}" != build ]]; then
    /usr/bin/open "$app"
fi
