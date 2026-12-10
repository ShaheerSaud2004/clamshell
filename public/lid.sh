#!/bin/sh
# Clamshell lid helper: lets the Clamshell website read this MacBook's lid angle.
# It downloads one Swift file, builds it on this Mac, and runs it. Nothing is installed
# outside ~/.clamshell, and it stops when you close this window or press Control-C.
set -e

SITE="https://web-production-a01fb379.up.railway.app"
DIR="$HOME/.clamshell"

if [ "$(uname)" != "Darwin" ]; then
  echo "Clamshell reads a MacBook's lid, so this only runs on a Mac. On other computers, use the arrow keys on the site."
  exit 1
fi
if ! xcode-select -p >/dev/null 2>&1; then
  echo ""
  echo "  Clamshell needs Apple's free command line tools to build its lid reader."
  echo "  A window is opening: click Install, wait for it to finish (a few minutes),"
  echo "  then paste the Clamshell command into Terminal again."
  echo ""
  xcode-select --install >/dev/null 2>&1 || true
  exit 1
fi

mkdir -p "$DIR"
curl -fsSL "$SITE/lid/helper.swift" -o "$DIR/helper.swift.new"
if [ ! -x "$DIR/clamshell-lid" ] || ! cmp -s "$DIR/helper.swift.new" "$DIR/helper.swift"; then
  mv "$DIR/helper.swift.new" "$DIR/helper.swift"
  echo "Building the lid reader (first time only, about 20 seconds)..."
  if ! swiftc -O "$DIR/helper.swift" -o "$DIR/clamshell-lid" 2>"$DIR/build.log"; then
    rm -f "$DIR/helper.swift"
    echo ""
    echo "  The lid reader didn't build. Updating Apple's command line tools usually fixes it:"
    echo "  System Settings > General > Software Update. Details are in $DIR/build.log"
    echo ""
    exit 1
  fi
else
  rm -f "$DIR/helper.swift.new"
fi

exec "$DIR/clamshell-lid"
