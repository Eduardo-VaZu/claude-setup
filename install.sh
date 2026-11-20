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

install_fnm() {
  if [[ "$PM" == brew ]]; then brew install fnm
  else curl -fsSL https://fnm.vercel.app/install | bash -s -- --skip-shell; fi
}
install_claude()   { curl -fsSL https://claude.ai/install.sh | bash; }

# fnm keeps each Node version in its own folder; aliases/default always points
# at the default one, a fixed path that apps started outside a shell can use.
export PATH="${XDG_DATA_HOME:-$HOME/.local/share}/fnm:$PATH"
fnm_dir() {
  local d
  d="$(fnm env --json 2>/dev/null | sed -n 's/.*"FNM_DIR"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p')"
  if [[ -n "$d" ]]; then echo "$d"
  elif [[ "$OS" == Darwin ]]; then echo "$HOME/Library/Application Support/fnm"
  else echo "${XDG_DATA_HOME:-$HOME/.local/share}/fnm"; fi
}

add_line() { # add_line <file> <marker> <line>: append once, keyed by marker
  local file="$1" marker="$2" line="$3"
  if [[ -f "$file" ]] && grep -qF "$marker" "$file"; then note "$file already has $marker"; return; fi
  if [[ $DRY == 1 ]]; then note "would add to $file: $line"; return; fi
  printf '\n# %s (claude-setup)\n%s\n' "$marker" "$line" >> "$file"
  note "added to $file: $marker"
}
install_rtk() {
  if [[ "$PM" == brew ]]; then brew install rtk
  else curl -fsSL https://raw.githubusercontent.com/rtk-ai/rtk/refs/heads/master/install.sh | sh; fi
}
install_notify()   { pkg libnotify libnotify-bin libnotify libnotify libnotify-tools; }

# 1. Tools ------------------------------------------------------------------
step "Tools ($OS, $PM)"
install_unzip() { pkg unzip unzip unzip unzip unzip; }
# fnm's own install script (used without brew) needs unzip.
[[ "$PM" != brew ]] && ensure_tool 'unzip' unzip install_unzip
ensure_tool 'fnm (Node version manager)' fnm install_fnm

# Node LTS through fnm, set as the default version.
NODE_ALIAS=''
if has fnm; then
  NODE_ALIAS="$(fnm_dir)/aliases/default/bin"
  if [[ -x "$NODE_ALIAS/node" ]]; then
    note 'fnm default Node already set'; SUMMARY+=('Node (fnm default) : already set')
  else
    lts="$(fnm ls-remote --lts --latest | awk '{print $1; exit}')"
    if [[ $DRY == 1 ]]; then note "would run: fnm install $lts; fnm default $lts"; SUMMARY+=("Node $lts : would install")
    else fnm install "$lts" && fnm default "$lts" && SUMMARY+=("Node $lts (fnm default) : installed"); fi
  fi
  export PATH="$NODE_ALIAS:$PATH"
  # Interactive shells switch versions per project (.nvmrc / .node-version);
  # login shells (and apps that read them) get the default version on PATH.
  case "$(basename "${SHELL:-bash}")" in
    zsh)  add_line "$HOME/.zshrc" 'fnm env' 'eval "$(fnm env --use-on-cd --shell zsh)"'
          add_line "$HOME/.zprofile" 'fnm default' "export PATH=\"$NODE_ALIAS:\$PATH\"" ;;
    bash) add_line "$HOME/.bashrc" 'fnm env' 'eval "$(fnm env --use-on-cd --shell bash)"'
          add_line "$HOME/$([[ "$OS" == Darwin ]] && echo .bash_profile || echo .profile)" 'fnm default' "export PATH=\"$NODE_ALIAS:\$PATH\"" ;;
    *)    note "shell ${SHELL:-?} not configured automatically: see https://github.com/Schniz/fnm#shell-setup" ;;
  esac
elif [[ $DRY == 1 ]]; then
  note 'would run: fnm install <latest LTS>; fnm default <it>; add aliases/default to PATH'
  SUMMARY+=('Node LTS (fnm) : would install')
fi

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
    elif in_file "$market" "$KNOWN"; then
      # Refresh it so plugins added to it since the last install are found.
      run "claude plugin marketplace update $market" claude plugin marketplace update "$market" || true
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
  # Our hooks call this Node by absolute path, so they work even where PATH lacks it.
  [[ -n "$NODE_ALIAS" ]] && export CLAUDE_SETUP_NODE="$NODE_ALIAS/node"
  if node "${args[@]}"; then SUMMARY+=("Config : applied$([[ $DRY == 1 ]] && echo ' (dry-run)' || true)")
  else SUMMARY+=('Config : check the messages above'); fi
else
  note 'node not available yet: config step needs Node (installed in step 1).'
  SUMMARY+=('Config : pending Node')
fi

# 5. MCP servers ------------------------------------------------------------
step 'MCP servers (mcp-servers.json)'
if has node && { has claude || [[ $DRY == 1 ]]; }; then
  args=("$REPO/scripts/apply-mcp.js"); [[ $DRY == 1 ]] && args+=(--dry-run)
  if node "${args[@]}"; then SUMMARY+=("MCP servers : $([[ $DRY == 1 ]] && echo 'would apply' || echo applied)")
  else SUMMARY+=('MCP servers : check the messages above'); fi
else
  echo '  WARNING: node or claude not available, MCP servers skipped. Open a new terminal and run again.' >&2
  SUMMARY+=('MCP servers : skipped')
fi

# 6. Retired pieces ---------------------------------------------------------
step 'Retired pieces (retired.json)'
if has node; then
  args=("$REPO/scripts/retire.js"); [[ $DRY == 1 ]] && args+=(--dry-run)
  node "${args[@]}" || SUMMARY+=('Retired : check the messages above')
fi

# Summary -------------------------------------------------------------------
step 'Summary'
for line in "${SUMMARY[@]}"; do echo "  $line"; done
[[ $DRY == 0 ]] && printf '\n\033[32mRestart Claude (app or CLI) to load hooks, plugins and MCP servers.\033[0m\n'
exit 0
