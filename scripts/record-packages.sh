#!/bin/bash
# macOS arm64, local inspection only. Never launch the normal app with test flags.
set -euo pipefail
unset TIL_APP
export CSC_IDENTITY_AUTO_DISCOVERY=false
upstream=${1:?Pass the official Electron Windows x64 ZIP path}
build=$(git rev-parse --short HEAD)
image="dist/Til When-$build-arm64.dmg"
test ! -e "$image" || { echo "Already exists: $image" >&2; exit 1; }
npm run package:mac
codesign --force --deep --sign - "dist/mac-arm64/Til When.app"
hdiutil create -format UDZO -volname "Til When $build" -srcfolder dist/mac-arm64 "$image"
npm run package:windows
npm run package:smoke
node tests/desktop-smoke.mjs
node tests/packaged.mjs
for fault in renderer utility main; do
  # Deliberately killed processes can return nonzero. The receipt checks below
  # must still find the fresh fault.json from every individual launch.
  open -n -W "dist/lab/mac-arm64/Til When.app" --args --til-smoke "--til-fault=$fault" || echo "Interrupted $fault"
done
node tests/desktop-faults.mjs
mount=$(mktemp -d "${TMPDIR:-/tmp}/til-volume.XXXXXX")
hdiutil attach -readonly -nobrowse -mountpoint "$mount" "$image"
trap 'hdiutil detach "$mount"' EXIT
TIL_APP="$mount/Til When.app" node scripts/verify.mjs --committed --package --record
TIL_APP="$mount/Til When.app" node scripts/verify.mjs --committed --package
node scripts/reconcile-packages.mjs "$mount/Til When.app" "$image" "dist/windows/Til When-0.3.0-win.zip" "$upstream"
