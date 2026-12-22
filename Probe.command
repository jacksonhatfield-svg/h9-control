#!/bin/bash
# Survey the connected H9s without changing anything on them.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p build
/usr/bin/xcrun clang -fobjc-arc -Wall -Wextra -Wno-unused-parameter -mmacosx-version-min=12.0 Source/Probe.m \
    -framework Foundation -framework IOBluetooth -framework CoreBluetooth -o build/probe
build/probe | tee build/h9-probe.txt
echo "Report saved to $PWD/build/h9-probe.txt"
