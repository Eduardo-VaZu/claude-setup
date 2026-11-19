# Guía de instalación

Todo lo necesario para levantar el entorno de Claude Code con RTK, Ponytail y Caveman en **Windows** o **macOS**. Los instaladores (`install.ps1` / `install.sh`) hacen estos pasos automáticamente; esta guía explica qué se necesita y cómo hacerlo a mano.

## Requisitos

| Requisito | Windows | macOS | Para qué |
|---|---|---|---|
| Gestor de paquetes | winget ("App Installer" de Microsoft Store) | [Homebrew](https://brew.sh) | Instalar el resto |
| git | `winget install Git.Git` | `brew install git` | Clonar este repo |
| Node.js | `winget install OpenJS.NodeJS.LTS` | `brew install node` | Lo necesitan los hooks de Ponytail y Caveman y `apply-config.js`. Sin Node, Caveman se desactiva sin avisar y Ponytail da error en cada mensaje. |
| Claude Code CLI | `irm https://claude.ai/install.ps1 \| iex` | `curl -fsSL https://claude.ai/install.sh \| bash` | Instalar plugins de repos de terceros |
| RTK | `winget install rtk-ai.rtk` | `brew install rtk` | Filtrar lo que devuelven los comandos de shell |

Después de instalar Node y el CLI, abre una terminal nueva para que el `PATH` se actualice.

## Instalación automática

```powershell
# Windows
.\install.ps1 -DryRun
.\install.ps1
```
```bash
# macOS
./install.sh --dry-run
./install.sh
```

## Instalación manual

### 1. RTK
```bash
rtk init -g
```
Si lo ejecutas así, sin `--auto-patch`, hace 3 preguntas opcionales. Contesta **N** a todas:
1. *"Set up the RTK proxy (routes Claude Code's API traffic through a local daemon)?"* Pone `ANTHROPIC_BASE_URL` apuntando a un proxy local y desvía todo el tráfico con Claude por él. Solo aparece si `rtk-proxy` está instalado.
2. *"Delegate oversize reads to a cheaper model (needs a model API key)?"* Necesita una API key aparte.
3. *"Enable anonymous telemetry?"*

Comprueba que es el RTK correcto (en crates.io hay otro "rtk" distinto):
```bash
rtk gain
```

### 2. Ponytail
```bash
claude plugin marketplace add DietrichGebert/ponytail
claude plugin install ponytail@ponytail
```
Si pide `webhookUrl`, déjalo **vacío**.

### 3. Caveman
```bash
claude plugin marketplace add JuliusBrussee/caveman
claude plugin install caveman@caveman
```

### 4. Config
```bash
node scripts/apply-config.js
```

### 5. Reiniciar
Cierra y vuelve a abrir Claude (la app o el CLI) para que carguen los hooks.

## Qué hace cada pieza

| Pieza | Qué recorta | Detalles |
|---|---|---|
| RTK | Tokens de **entrada**: lo que devuelven los comandos de shell | Hook `PreToolUse` con `matcher: "Bash"`: solo actúa sobre la herramienta Bash, no sobre PowerShell, Read, Grep ni Glob. Funciona igual con suscripción que con API. |
| Ponytail | El **código** generado | Al iniciar cada sesión inyecta un mapa del proyecto (`git ls-files`, hasta 2000 caracteres, ~500 tokens). Guarda métricas en `~/.config/ponytail/band/`. |
| Caveman | El **texto** de las respuestas | Guarda su estado en `~/.claude` (`.caveman-active`, `.caveman-history.jsonl`). |

## Configuración global incluida

| Pieza | Archivo | Detalles |
|---|---|---|
| Permisos | `config/settings.json` → `permissions` | `allow`: comandos de solo lectura (`git status/diff/log/show/branch`, `ls`, `pwd`, `rtk gain`…). `deny`: leer `.env`, `*.pem`, `*.key`, `~/.ssh`, `~/.aws`, `~/.gnupg`, además de `git push --force`, `git reset --hard` y `rm -rf /` o `~` |
| Statusline | `config/hooks/statusline.js` + `statusline.config.json` | Configurable, ver abajo |
| Notificación | `config/hooks/notify.js` | Hooks `UserPromptSubmit` y `Stop`. Avisa solo si la respuesta tardó `NOTIFY_MIN_SECONDS` (60 por defecto). Usa un toast en Windows, `osascript` en macOS y `notify-send` en Linux |

Los permisos `deny` de lectura solo cubren la herramienta Read. Un comando de shell como `cat .env` no lo bloquean; por eso `cat` no está en `allow` y Claude Code pedirá confirmación.

## Personalizar la statusline

Edita `config/hooks/statusline.config.json` antes de instalar (o `~/.claude/hooks/statusline.config.json` después; los cambios se ven al instante):

```json
{
  "style": "icons",
  "segments": ["model", "folder", "git", "outputStyle", "context", "duration", "cost", "lines"],
  "context": { "showBar": true, "showTokens": true, "barWidth": 10, "warnAt": 50, "dangerAt": 80 },
  "git": { "showDirty": true }
}
```

| Opción | Valores | Efecto |
|---|---|---|
| `style` | `icons`, `minimal` | Con emojis (`🤖 📁 ⎇ 🧠 ⏱ 💲 ✏️`) o solo texto |
| `segments` | lista, en el orden en que se muestran | Quita un elemento de la lista para ocultarlo |
| `model` | | Modelo activo |
| `folder` | | Carpeta actual |
| `git` | | Rama, con `*` si hay cambios sin commit (`git.showDirty`) |
| `outputStyle` | | Estilo de salida activo; se oculta si es el normal |
| `context` | | Contexto usado: barra (`showBar`), tokens (`showTokens`) y %. Amarillo a partir de `warnAt` %, rojo a partir de `dangerAt` % |
| `duration` | | Duración de la sesión |
| `cost` | | Costo estimado de la sesión. Con suscripción es solo una referencia, no un cobro |
| `lines` | | Líneas añadidas y eliminadas en la sesión |

Si reinstalas, el archivo de `~/.claude` se sobrescribe con el del repo: guarda tus cambios en el repo.

## Revisión de seguridad (2026-11-18)

| Repo | Versión | Commit | Red |
|---|---|---|---|
| rtk-ai/rtk | 0.49.0 | `3ab08be` | Ninguna, salvo que se active la telemetría o el proxy |
| DietrichGebert/ponytail | 5.3.3 | `96608e0` | Ninguna, salvo que se configure `webhookUrl` |
| JuliusBrussee/caveman | 4.1.0 | `a192894` | Ninguna en los hooks |

Los plugins se actualizan solos desde su repo. Revisa los cambios antes de actualizar a versiones mayores.

## Uso diario

| Acción | Comando |
|---|---|
| Ver el ahorro de RTK | `rtk gain` |
| Ajustar o apagar Ponytail | `/ponytail lite\|full\|ultra\|off` |
| Apagar Caveman | "stop caveman" o "normal mode" |
| Estadísticas de Caveman | `/caveman-stats` |

## Desinstalar

```bash
rtk init -g --uninstall
claude plugin uninstall ponytail@ponytail
claude plugin uninstall caveman@caveman
```
Binario de RTK: `winget uninstall rtk-ai.rtk` (Windows) o `brew uninstall rtk` (macOS).
