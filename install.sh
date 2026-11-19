#!/usr/bin/env bash
# claude-setup: macOS and Linux installer (Homebrew, apt, dnf, pacman or zypper).
# Usage:  ./install.sh            install / update everything
#         ./install.sh --dry-run  show what would happen, change nothing

set -euo pipefail

DRY=0
[[ "${1:-}" == "--dry-run" ]] && DRY=1
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CLAUDE_DIR="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
SUMMARY=()

step() { printf '\n\033[36m==> %s\033[0m\n' "$1"; }
note() { if [[ $DRY == 1 ]]; then echo "  [dry-run] $1"; else echo "  $1"; fi; }
has()  { command -v "$1" >/dev/null 2>&1; }

run() { # run "<description>" cmd args...
  local desc="$1"; shift
  if [[ $DRY == 1 ]]; then note "would run: $desc"; return 0; fi
  if "$@"; then return 0; else echo "  WARNING: $desc failed" >&2; return 1; fi
}

export PATH="$HOME/.local/bin:$PATH"

ensure_tool() { # ensure_tool "<name>" <cmd> <install-function>
  local name="$1" cmd="$2" fn="$3"
  if has "$cmd"; then note "$name already installed"; SUMMARY+=("$name : already installed"); return; fi
  if [[ $DRY == 1 ]]; then note "would install $name"; SUMMARY+=("$name : would install"); return; fi
  note "installing $name..."
  "$fn" || true
  hash -r
  if has "$cmd"; then SUMMARY+=("$name : installed"); else SUMMARY+=("$name : FAILED (open a new terminal and run again)"); fi
}

# Package manager: Homebrew on macOS (required) and on Linux if present,
# otherwise the distro's own (apt, dnf, pacman, zypper).
OS="${CLAUDE_SETUP_OS:-$(uname -s)}"
PM=''
if has brew; then PM=brew
elif [[ "$OS" == Linux ]]; then
  for p in apt-get dnf pacman zypper; do has "$p" && { PM="$p"; break; }; done
fi
if [[ -z "$PM" ]]; then
  if [[ "$OS" == Darwin ]]; then echo "Homebrew not found. Install it from https://brew.sh and run again." >&2
  else echo "No supported package manager found (brew, apt-get, dnf, pacman, zypper)." >&2; fi
  exit 1
fi

pkg() { # pkg <brew> <apt> <dnf> <pacman> <zypper>  (package names per manager)
  case "$PM" in
    brew)    brew install $1 ;;
    apt-get) sudo apt-get update -qq && sudo apt-get install -y $2 ;;
    dnf)     sudo dnf install -y $3 ;;
    pacman)  sudo pacman -S --noconfirm $4 ;;
    zypper)  sudo zypper install -y $5 ;;
  esac
}

install_node()     { pkg node 'nodejs npm' nodejs 'nodejs npm' nodejs; }
install_claude()   { curl -fsSL https://claude.ai/install.sh | bash; }
install_rtk() {
  if [[ "$PM" == brew ]]; then brew install rtk
  else curl -fsSL https://raw.githubusercontent.com/rtk-ai/rtk/refs/heads/master/install.sh | sh; fi
}
install_notify()   { pkg libnotify libnotify-bin libnotify libnotify libnotify-tools; }

# 1. Tools ------------------------------------------------------------------
step "Tools ($OS, $PM)"
ensure_tool 'Node.js' node install_node
ensure_tool 'Claude Code CLI' claude install_claude
ensure_tool 'RTK' rtk install_rtk
[[ "$OS" == Linux ]] && ensure_tool 'notify-send (libnotify)' notify-send install_notify

# 2. RTK hook ---------------------------------------------------------------
# --auto-patch never prompts, so the API proxy and "delegate reads" on-ramps are
# never offered; RTK_TELEMETRY_DISABLED skips the telemetry prompt (off by default).
step 'RTK hook'
if has rtk || [[ $DRY == 1 ]]; then
  export RTK_TELEMETRY_DISABLED=1 RTK_ONRAMP_DISABLED=1
  run 'rtk init -g --auto-patch' rtk init -g --auto-patch && SUMMARY+=("RTK hook : $([[ $DRY == 1 ]] && echo 'would configure' || echo configured)")
else
  echo '  WARNING: rtk not available, hook skipped' >&2
fi

# 3. Plugins ----------------------------------------------------------------
step 'Plugins'
KNOWN="$CLAUDE_DIR/plugins/known_marketplaces.json"
INSTALLED="$CLAUDE_DIR/plugins/installed_plugins.json"
in_file() { [[ -f "$2" ]] && grep -qF "\"$1\"" "$2"; }

if ! has claude && [[ $DRY == 0 ]]; then
  echo '  WARNING: claude CLI not available, plugins skipped. Open a new terminal and run again.' >&2
else
  ADDED=' '
  while read -r source plugin _; do
    [[ -z "${source:-}" || "$source" == \#* ]] && continue
    plugin="${plugin%$'\r'}"
    # "./" = this repo's own marketplace (plugins/ folder), by absolute path
    [[ "$source" == ./* ]] && source="$REPO/${source#./}"
    market="${plugin#*@}"
    if [[ "$ADDED" == *" $market "* ]]; then :
    elif in_file "$market" "$KNOWN"; then note "marketplace $market already added"
    else run "claude plugin marketplace add $source" claude plugin marketplace add "$source" || true; fi
    ADDED+="$market "

    if in_file "$plugin" "$INSTALLED"; then
      note "$plugin already installed"; SUMMARY+=("$plugin : already installed")
    elif run "claude plugin install $plugin" claude plugin install "$plugin"; then
      if [[ $DRY == 1 ]]; then SUMMARY+=("$plugin : would install"); else SUMMARY+=("$plugin : installed"); fi
    else
      SUMMARY+=("$plugin : FAILED")
    fi
  done < "$REPO/plugins.txt"
fi

# 4. Config files -----------------------------------------------------------
step 'Config (settings.json, CLAUDE.md, styles, skills)'
if has node; then
  args=("$REPO/scripts/apply-config.js"); [[ $DRY == 1 ]] && args+=(--dry-run)
  if node "${args[@]}"; then SUMMARY+=("Config : applied$([[ $DRY == 1 ]] && echo ' (dry-run)')")
  else SUMMARY+=('Config : check the messages above'); fi
else
  note 'node not available yet: config step needs Node (installed in step 1).'
  SUMMARY+=('Config : pending Node')
fi

# Summary -------------------------------------------------------------------
step 'Summary'
for line in "${SUMMARY[@]}"; do echo "  $line"; done
[[ $DRY == 0 ]] && printf '\n\033[32mRestart Claude (app or CLI) to load hooks and plugins.\033[0m\n'
exit 0
