#!/usr/bin/env bash
# claude-setup bootstrap for macOS and Linux: install make, nothing else.
# Usage:  ./bootstrap.sh
# Then use make for everything: make dry-run, make install, ...

set -euo pipefail
OS="${CLAUDE_SETUP_OS:-$(uname -s)}"
has() { command -v "$1" >/dev/null 2>&1; }

if has make; then
  echo "make is already installed."
else
  echo "==> Installing make"
  if [[ "$OS" == Darwin ]]; then
    # make ships with Apple's Command Line Tools (git needs them too); this opens their installer.
    xcode-select --install || true
    echo "Finish the Command Line Tools install, then make is ready." >&2
  elif has apt-get; then sudo apt-get update -qq && sudo apt-get install -y make
  elif has dnf;     then sudo dnf install -y make
  elif has pacman;  then sudo pacman -S --noconfirm make
  elif has zypper;  then sudo zypper install -y make
  elif has brew;    then brew install make
  else
    echo "No supported package manager found to install make (apt-get, dnf, pacman, zypper, brew)." >&2
    exit 1
  fi
fi

printf '\nNext:  make dry-run   (see what install would do)\n       make install   (install everything)\n       make           (list all commands)\n'
