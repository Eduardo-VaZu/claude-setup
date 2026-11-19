#!/usr/bin/env bash
# claude-setup bootstrap for macOS and Linux: make sure make exists, then run a make target.
# Usage:  ./bootstrap.sh            -> make install
#         ./bootstrap.sh dry-run    -> make dry-run

set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
TARGET="${1:-install}"
OS="${CLAUDE_SETUP_OS:-$(uname -s)}"
has() { command -v "$1" >/dev/null 2>&1; }

MAKE=make
if ! has make; then
  echo "==> Installing make"
  if [[ "$OS" == Darwin ]]; then
    if has brew; then
      brew install make        # Homebrew installs GNU make as gmake
      MAKE=gmake
    else
      # make ships with Apple's Command Line Tools; this opens the installer dialog.
      xcode-select --install || true
      echo "Finish the Command Line Tools install, then run ./bootstrap.sh again." >&2
      exit 1
    fi
  elif has apt-get; then sudo apt-get update -qq && sudo apt-get install -y make
  elif has dnf;     then sudo dnf install -y make
  elif has pacman;  then sudo pacman -S --noconfirm make
  elif has zypper;  then sudo zypper install -y make
  elif has brew;    then brew install make
  else
    echo "No supported package manager found to install make (apt-get, dnf, pacman, zypper, brew)." >&2
    exit 1
  fi
  has "$MAKE" || { echo "make is still not on PATH. Open a new terminal and run ./bootstrap.sh again." >&2; exit 1; }
fi

echo "==> $MAKE $TARGET"
exec "$MAKE" "$TARGET"
