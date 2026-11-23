# claude-setup: one short command per task, on Windows, macOS and Linux.
# Windows needs GNU make:  winget install ezwinports.make
# Run `make` alone to list the targets.

ifeq ($(OS),Windows_NT)
  INSTALL  = powershell -NoProfile -ExecutionPolicy Bypass -File install.ps1
  DRY_FLAG = -DryRun
else
  INSTALL  = ./install.sh
  DRY_FLAG = --dry-run
endif

# Override when not on PATH, e.g.  make test CLAUDE=/path/to/claude
NODE   ?= node
CLAUDE ?= claude
export CLAUDE   # scripts/uninstall.js reads it

.DEFAULT_GOAL := help
.PHONY: help install dry-run config config-dry validate test notify-test update uninstall uninstall-dry

help:
	$(info claude-setup - targets:)
	$(info   make install       install or update everything)
	$(info   make dry-run       show what install would do, change nothing)
	$(info   make config        apply only config/ to the Claude config dir)
	$(info   make config-dry    show what config would change)
	$(info   make validate      validate the mods and the marketplace)
	$(info   make test          run the config, /project kit and mod tests)
	$(info   make notify-test   send the two test notifications)
	$(info   make update        git pull, then install)
	$(info   make uninstall     remove every plugin, RTK's hook and our config: a clean Claude (asks first))
	$(info   make uninstall-dry show what uninstall would remove, change nothing)
	@exit 0

install:
	$(INSTALL)

dry-run:
	$(INSTALL) $(DRY_FLAG)

config:
	$(NODE) scripts/apply-config.js

config-dry:
	$(NODE) scripts/apply-config.js --dry-run

validate:
	$(CLAUDE) plugin validate plugins/session-files
	$(CLAUDE) plugin validate plugins/catppuccin-desktop
	$(CLAUDE) plugin validate plugins/secret-guard
	$(CLAUDE) plugin validate .

test:
	$(NODE) scripts/test-config.js
	$(NODE) config/skills/project/scripts/render.test.mjs
	$(CLAUDE) plugin test plugins/session-files
	$(CLAUDE) plugin test plugins/secret-guard

notify-test:
	$(NODE) config/hooks/notify.js test

update:
	git pull --ff-only
	$(INSTALL)

uninstall:
	$(NODE) scripts/uninstall.js

uninstall-dry:
	$(NODE) scripts/uninstall.js --dry-run
