# claude-setup

Mi entorno de Claude Code en un solo comando, para **Windows**, **macOS** y **Linux**. Toda la configuración es una sola para cualquier sistema; los scripts detectan el sistema operativo por dentro.

## Qué instala

| Pieza | Para qué |
|---|---|
| [fnm](https://github.com/Schniz/fnm) + Node.js LTS | Gestor de versiones de Node para los tres sistemas. Instala la última LTS como versión por defecto, que es la que usan los hooks. En cada proyecto cambia de versión sola según `.nvmrc` o `.node-version` |
| Claude Code CLI | Instalar plugins y usar `claude` en la terminal |
| [RTK](https://github.com/rtk-ai/rtk) | Filtra lo que devuelven los comandos de shell antes de que entre al contexto (ahorra tokens de entrada) |
| Plugins de `plugins.txt` | Por defecto [Ponytail](https://github.com/DietrichGebert/ponytail) (menos código) y [Caveman](https://github.com/JuliusBrussee/caveman) (respuestas más cortas) |
| `config/` | Se aplica a `~/.claude`: `settings.json`, `CLAUDE.md`, hooks, estilos y skills |
| Permisos globales | Permite comandos de solo lectura (`git status`, `git diff`, `ls`…) y bloquea leer `.env`, claves y `~/.ssh`, `git push --force` y `git reset --hard` |
| Statusline | Barra fija configurable: `🤖 Opus 5.5 │ 📁 carpeta │ ⎇ main* │ 🧠 ▓▓░░░░░░░░ 45k/200k 22% │ ⏱ 12m │ 💲0.42 │ ✏️ +120 -34`. Se ajusta en `config/hooks/statusline.config.json` |
| Notificaciones con sonido | Avisa cuando una respuesta tarda 60 s o más (`NOTIFY_MIN_SECONDS`) y cuando Claude espera tu permiso. Tiene un sonido distinto para cada caso (`NOTIFY_SOUND=0` lo silencia) |
| Copia antes de compactar | Guarda la conversación completa (`.jsonl` y `.md` legible) en `~/.claude/backups/`, últimas 20 |
| Contexto al iniciar | Claude recibe la fecha, el sistema y el estado de git (~40–80 tokens) |
| Registro de sesiones | Una fila por sesión en `~/.claude/logs/AAAA-MM.md`: fecha, carpeta, duración, turnos, ediciones y tema |
| Tema Catppuccin | Familia de temas de [matcra587/claude-themes](https://github.com/matcra587/claude-themes) (solo colores, sin código). Elige la variante con `/theme` |
| Mod `session-files` | Panel lateral **Archivos** con lo que Claude leyó (👁), editó (✏️) o creó (✨) en la sesión, agrupado por carpeta. Se abre solo o con `/archivos` |
| Mod `next-steps` | Banda sobre el cuadro de texto, después de cada turno, con botones de un clic: **Explica el error**, **Correr los tests**, **Ver el diff**, **Hacer commit** (teclas 1–3). Usa reglas fijas, sin llamadas al modelo |

Es un arranque **único por máquina** para la configuración global de Claude Code, no para proyectos concretos.

Requisitos, instalación manual y detalles de cada pieza: **[docs/guia-instalacion.md](docs/guia-instalacion.md)**.

## Uso

Requisito previo: **git**, y además **winget** en Windows, **Homebrew** en macOS o **brew, apt, dnf, pacman o zypper** en Linux. El resto lo instala el script.

**Windows (PowerShell):**
```powershell
git clone <url-del-repo> claude-setup
cd claude-setup
.\install.ps1 -DryRun   # ver qué haría
.\install.ps1
```
Si PowerShell bloquea el script: `powershell -ExecutionPolicy Bypass -File .\install.ps1`

**macOS (requiere [Homebrew](https://brew.sh)) y Linux:**
```bash
git clone <url-del-repo> claude-setup
cd claude-setup
./install.sh --dry-run
./install.sh
```

Se puede ejecutar varias veces: salta lo que ya está instalado y solo aplica los cambios.

### Con `make` (opcional)

Los mismos comandos en cualquier sistema. El Makefile elige `install.ps1` o `install.sh` solo. `make` viene en macOS y Linux; en Windows se instala con `winget install ezwinports.make`.

| Comando | Qué hace |
|---|---|
| `make` | Lista los comandos |
| `make dry-run` | Muestra qué haría la instalación, sin tocar nada |
| `make install` | Instala o actualiza todo |
| `make update` | `git pull` y vuelve a instalar |
| `make config` / `make config-dry` | Solo aplica `config/` a `~/.claude` (o muestra qué cambiaría) |
| `make validate` | Valida los mods y el marketplace |
| `make test` | Corre las pruebas de los mods |
| `make notify-test` | Envía las dos notificaciones de prueba |

Si `node` o `claude` no están en el PATH, se indica su ruta: `make test CLAUDE=/ruta/a/claude`.

## Cómo se aplica la config

- **`settings.json`**: se **fusiona** con el que ya tengas. Los valores del repo ganan, las listas se suman y no se borra nada tuyo. Antes de cambiarlo guarda una copia `settings.json.bak-<fecha>`.
- **`CLAUDE.md`**: el contenido del repo va dentro de un bloque `<!-- claude-setup:start -->…<!-- claude-setup:end -->`. Lo que esté fuera del bloque (tuyo o de RTK) se respeta.
- **`hooks/`, `output-styles/`, `skills/`, `agents/`, `commands/`**: se copian archivo por archivo a `~/.claude`.
- **`{{NODE}}`** en `settings.json` se sustituye por la ruta absoluta del Node por defecto de fnm, para que los hooks no dependan del PATH.
- **`{{CLAUDE_DIR}}`** en `settings.json` se sustituye por la ruta absoluta de `~/.claude` de cada máquina, así los comandos de la statusline y los hooks funcionan igual en Windows y macOS.
- Para cambiar permisos o la espera de la notificación, edita `config/settings.json` antes de ejecutar.

Solo la config, sin instalar nada:
```bash
node scripts/apply-config.js --dry-run
```

## Decisiones de seguridad

- RTK se configura con `--auto-patch`, que **nunca** activa su proxy de API ni el "delegate reads". La telemetría queda apagada (`RTK_TELEMETRY_DISABLED=1`).
- Ponytail: deja su `webhookUrl` vacío, así no sale nada de tu máquina.
- **No pongas secretos** (API keys, tokens) en este repo, y mantenlo **privado**.

## Versiones revisadas (2026-11-18)

| Repo | Versión | Commit |
|---|---|---|
| rtk-ai/rtk | 0.49.0 | `3ab08be` |
| DietrichGebert/ponytail | 5.3.3 | `96608e0` |
| JuliusBrussee/caveman | 4.1.0 | `a192894` |

Los plugins se actualizan solos desde su repo. Revisa los cambios antes de actualizar a versiones mayores.

## Desinstalar

```bash
rtk init -g --uninstall
claude plugin uninstall ponytail@ponytail
claude plugin uninstall caveman@caveman
```
Y el binario de RTK: `winget uninstall rtk-ai.rtk` (Windows) o `brew uninstall rtk` (macOS y Linux con brew).
