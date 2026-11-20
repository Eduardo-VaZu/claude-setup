---
description: Analiza las skills de los proyectos de Interviews y crea el plugin project-kit (skills genéricas de back, front, migraciones, scaffold, Docker y Terraform)
---

Mis proyectos están en la carpeta de trabajo (Interviews) y mi setup global en la carpeta claude-setup agregada a la sesión. Primero detecta las rutas reales de las dos carpetas (puede ser Windows o macOS).

Objetivo: crear skills genéricas para arrancar proyectos desde cero según el stack (por ejemplo FastAPI + React o NestJS + Next.js), a partir de las skills que ya tienen mis proyectos.

Proyectos:
- interviewer-platform: FastAPI + React/Vite
- interview-starter: NestJS + React/Vite (no es repo git)
- bmi-tracker: NestJS sobre Bun + React/Vite + Terraform
- Take_Home: .NET 9 + Next.js
- codingTest: no tiene .claude

Las skills están en <proyecto>/.claude/skills/ (backend-structure, frontend-structure, project-structure, auto-migrate, troubleshooting), además de CLAUDE.md, .claude/settings.json y .claude/hooks/.

Notas extra del usuario (puede estar vacío): $ARGUMENTS

FASE 1: análisis. No crees archivos todavía.
1. Lista todos los archivos de cada .claude y CLAUDE.md, con su número de líneas.
2. Lee completas las skills de estructura de back y front, y sus reference/. Dime cómo está organizada cada una (secciones) y qué carpetas y nombres de archivo propone.
3. Tabla de backend: capas como filas (entrada HTTP, caso de uso, unit of work, repositorio, modelo, migraciones, errores, tests) y una columna por stack (Nest, FastAPI, .NET), con rutas y nombres reales.
4. Tabla de frontend: rutas, componente, llamadas a la API, hooks, cliente HTTP y tests, por stack (React+Vite con TanStack Router, React+Vite simple, Next App Router).
5. Compara las tres skills auto-migrate (TypeORM, Alembic, EF Core): qué es común y qué depende del ORM.
6. Revisa Docker (etapas de cada Dockerfile, servicios de cada docker-compose.yml), Terraform (bmi-tracker/infrastructure e interviewer-platform/infra/terraform: estructura, módulos, cómo manejan el state) y CI (.github/workflows). Comprueba con git ls-files que no haya tfstate ni tfvars con secretos commiteados, sin imprimir valores.
7. Cruza los `make <target>` que mencionan las skills con los targets reales de cada Makefile y lista los que no existen.
8. Propón la estructura final y espera mi OK antes de la fase 2.

FASE 2: crear las skills, después de mi OK.
- Crea un plugin nuevo `project-kit` en claude-setup/plugins/, registrado en el marketplace propio del repo y en plugins.txt, siguiendo cómo están hechos los otros plugins de esa carpeta (lee el README, plugins.txt y .claude-plugin/marketplace.json primero).
- Cada skill tiene un SKILL.md con las reglas comunes y un reference/<stack>.md por tecnología:
  - backend-structure: reference/nestjs.md, fastapi.md, dotnet.md
  - frontend-structure: reference/react-vite.md, nextjs.md
  - migrations: reference/typeorm.md, alembic.md, efcore.md
  - scaffold-project: pregunta el stack y crea las carpetas y los archivos base (repositorio base, unit of work, handler base, health, configuración de entorno validada, cliente HTTP del front, Makefile, docker-compose, Dockerfiles multi-stage, .env.example, CI), usando las skills de arriba.
  - docker y terraform, a partir de los patrones que se repiten en mis proyectos.
- Toma como base la forma de interview-starter (project-structure) y Take_Home, y lleva FastAPI a esa misma forma.
- Las skills no deben llevar nombres de dominio de mis proyectos: usa Foo/foos como placeholder.
- Que los comandos sirvan en Windows y en macOS.
- Valida con `claude plugin validate` y agrégalo al Makefile (target validate) y al README de claude-setup como los otros plugins.
- Commit en main de claude-setup sin línea de co-author. No hagas push sin preguntarme.
