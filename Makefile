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

.DEFAULT_GOAL := help
.PHONY: help install dry-run config config-dry validate test notify-test update

help:
	$(info claude-setup - targets:)
	$(info   make install       install or update everything)
	$(info   make dry-run       show what install would do, change nothing)
	$(info   make config        apply only config/ to the Claude config dir)
	$(info   make config-dry    show what config would change)
	$(info   make validate      validate the mods and the marketplace)
	$(info   make test          run the mod tests)
	$(info   make notify-test   send the two test notifications)
	$(info   make update        git pull, then install)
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
	$(CLAUDE) plugin validate plugins/next-steps
	$(CLAUDE) plugin validate plugins/catppuccin-desktop
	$(CLAUDE) plugin validate plugins/secret-guard
	$(CLAUDE) plugin validate plugins/replay-theater
	$(CLAUDE) plugin validate .

test:
	$(NODE) scripts/test-config.js
	$(CLAUDE) plugin test plugins/session-files
	$(CLAUDE) plugin test plugins/next-steps
	$(CLAUDE) plugin test plugins/secret-guard
	$(CLAUDE) plugin test plugins/replay-theater

notify-test:
	$(NODE) config/hooks/notify.js test

update:
	git pull --ff-only
	$(INSTALL)
