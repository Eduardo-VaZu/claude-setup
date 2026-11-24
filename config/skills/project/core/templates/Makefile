# @@PROJECT@@: every target runs in a container, so the host needs only Docker and make.
# Windows: winget install ezwinports.make. Run `make` alone to list the targets.
# Recipes call docker compose and nothing else, so they work the same in cmd, PowerShell and sh.

# CI has no terminal, so compose must not ask for one.
RUN := docker compose run --rm $(if $(CI),-T)

.DEFAULT_GOAL := help
.PHONY: help up down clean build logs ps test @@SHELL_PHONY@@ @@MAKE_PHONY@@@@BMAD_PHONY@@

help:
	$(info @@PROJECT@@ - targets:)
	$(info   make up                    build and start everything in the background)
	$(info   make down                  stop the containers, keep the data)
	$(info   make clean                 stop and DELETE the database volume)
	$(info   make build                 rebuild the images: after a manifest, Dockerfile or config change)
	$(info   make logs                  follow the logs of every service)
	$(info   make ps                    list the containers)
	$(info   make test                  unit and integration tests)
@@MAKE_HELP@@@@BMAD_HELP@@
	@exit 0

up:
	docker compose up -d --build --wait

down:
	docker compose down

clean:
	docker compose down -v --remove-orphans

build:
	docker compose build

logs:
	docker compose logs -f

ps:
	docker compose ps

test: test-unit test-int

@@SHELL_TARGETS@@

@@MAKE_TARGETS@@
@@BMAD_TARGET@@
