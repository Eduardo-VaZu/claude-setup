# Guía de instalación

Todo lo necesario para levantar el entorno de Claude Code con RTK, Ponytail y Caveman en **Windows**, **macOS** o **Linux**. La configuración es una sola para todos los sistemas. Los instaladores (`install.ps1` / `install.sh`) hacen estos pasos automáticamente; esta guía explica qué se necesita y cómo hacerlo a mano.

## Requisitos

| Requisito | Windows | macOS | Linux | Para qué |
|---|---|---|---|---|
| Gestor de paquetes | winget ("App Installer" de Microsoft Store) | [Homebrew](https://brew.sh) | brew, apt, dnf, pacman o zypper | Instalar el resto |
| git | `winget install Git.Git` | `brew install git` | `sudo apt install git` (o el equivalente) | Clonar este repo |
| fnm (gestor de Node) | `winget install Schniz.fnm` | `brew install fnm` | `brew install fnm` o `curl -fsSL https://fnm.vercel.app/install \| bash` (necesita `unzip`) | Instalar y cambiar versiones de Node |
| Node.js LTS | `fnm install --lts` + `fnm default <versión>` | igual | igual | Lo necesitan los hooks y `apply-config.js`. Sin Node, Caveman se desactiva sin avisar y Ponytail da error en cada mensaje |
| Claude Code CLI | `irm https://claude.ai/install.ps1 \| iex` | `curl -fsSL https://claude.ai/install.sh \| bash` | igual que macOS | Instalar plugins de repos de terceros |
| RTK | `winget install rtk-ai.rtk` | `brew install rtk` | `brew install rtk` o el [script oficial](https://github.com/rtk-ai/rtk) | Filtrar lo que devuelven los comandos de shell |
| Notificaciones | incluidas en Windows | incluidas en macOS | `libnotify` (`notify-send`); sonido con `paplay` o `canberra-gtk-play` | Avisos de escritorio |

Después de instalar Node y el CLI, abre una terminal nueva para que el `PATH` se actualice.

## Instalación automática

```powershell
# Windows
.\install.ps1 -DryRun
.\install.ps1
```
```bash
# macOS y Linux
./install.sh --dry-run
./install.sh
```

O con `make`, igual en los tres sistemas (en Windows antes: `winget install ezwinports.make`):
```bash
make dry-run
make install
```
`make` sin argumentos lista todos los comandos (`config`, `validate`, `test`, `notify-test`, `update`).

## Versiones de Node con fnm

El instalador deja:
- **fnm** instalado, con la **última LTS** de Node como versión por defecto (`fnm default`).
- La carpeta fija de la versión por defecto en el PATH: `%APPDATA%\fnm\aliases\default` en Windows, `<FNM_DIR>/aliases/default/bin` en macOS y Linux. Así la encuentran también los programas que no se abren desde una terminal, como la app de Claude.
- La línea de fnm en tu shell, para que al entrar en un proyecto cambie de versión sola según `.nvmrc` o `.node-version`:

| Sistema | Archivo | Línea |
|---|---|---|
| Windows | perfil de PowerShell (`$PROFILE.CurrentUserAllHosts`) | `fnm env --use-on-cd --shell powershell \| Out-String \| Invoke-Expression` |
| macOS / Linux (zsh) | `~/.zshrc` y `~/.zprofile` | `eval "$(fnm env --use-on-cd --shell zsh)"` y el PATH de la versión por defecto |
| macOS / Linux (bash) | `~/.bashrc` y `~/.bash_profile` (macOS) o `~/.profile` (Linux) | igual, con `--shell bash` |

Otros shells (fish, nushell): configúralos a mano según la [guía de fnm](https://github.com/Schniz/fnm#shell-setup).

Los hooks de `config/hooks/` usan la **ruta absoluta** del Node por defecto (`{{NODE}}` en `settings.json`), así que funcionan aunque cambies de versión en un proyecto.

Uso diario:
```bash
fnm list                 # versiones instaladas
fnm install 20           # instalar Node 20
fnm use 20               # usarlo en esta terminal
echo "20" > .nvmrc       # fijarlo en un proyecto
fnm default 22           # cambiar la versión por defecto (también la de los hooks)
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
| Notificaciones | `config/hooks/notify.js` | Dos avisos, cada uno con su sonido (detalle abajo) |
| Copia antes de compactar | `config/hooks/backup-transcript.js` | Hook `PreCompact` (detalle abajo) |
| Contexto al iniciar | `config/hooks/session-context.js` | Hook `SessionStart` (detalle abajo) |
| Registro de sesiones | `config/hooks/session-log.js` | Hook `SessionEnd` (detalle abajo) |

### Notificaciones

| Aviso | Hook | Cuándo salta | Sonido Windows / macOS / Linux |
|---|---|---|---|
| **Terminó** | `UserPromptSubmit` + `Stop` | La respuesta tardó `NOTIFY_MIN_SECONDS` o más (60 por defecto) | `Notification.Default` / Glass / `complete` |
| **Necesita tu permiso** | `Notification` | Claude espera que apruebes una herramienta. Muestra la carpeta y qué quiere usar (`mi-proyecto · Bash`) | `Notification.Reminder` / Sosumi / `dialog-warning` |

El aviso de "esperando tu respuesta" se ignora a propósito, porque ya lo cubre el de "Terminó". `NOTIFY_SOUND=0` en `settings.json` silencia los sonidos y deja los avisos. Para probarlos después de instalar:
```bash
node ~/.claude/hooks/notify.js test
```

Los permisos `deny` de lectura solo cubren la herramienta Read. Un comando de shell como `cat .env` no lo bloquean; por eso `cat` no está en `allow` y Claude Code pedirá confirmación.

### Copia antes de compactar

Antes de que Claude Code resuma una conversación (automáticamente o con `/compact`), guarda la conversación completa:
```
~/.claude/backups/2026-11-19_143205_mi-proyecto_auto.jsonl   ← original
~/.claude/backups/2026-11-19_143205_mi-proyecto_auto.md      ← legible: "Tú:" / "Claude:"
```
Guarda las últimas `BACKUP_KEEP` copias (20 por defecto; con `0` se desactiva). `BACKUP_MARKDOWN=0` omite el `.md`.

### Contexto al iniciar

Al abrir una sesión, después de `/clear` y tras compactar, Claude recibe un bloque como este:
```
Fecha: miércoles 2026-11-19 14:32 · Sistema: Windows
Git: rama main · 2 archivos modificados · último commit "Fix login" (hace 3 h)
```
Fuera de un repo git solo envía la fecha y el sistema. Cuesta unos 40–80 tokens por sesión. `SESSION_CONTEXT=0` lo desactiva.

### Registro de sesiones

Al cerrar cada sesión añade una fila a `~/.claude/logs/<AAAA-MM>.md`:
```markdown
| Fecha | Hora | Carpeta | Duración | Turnos | Ediciones | Tema |
|---|---|---|---|---|---|---|
| 2026-11-19 | 14:30 | mi-proyecto | 45 min | 12 | 8 | arregla el error de login |
```
Los turnos son tus mensajes; las ediciones cuentan las veces que Claude creó o editó archivos; el tema son los primeros 60 caracteres de tu primer mensaje. Las sesiones vacías no se registran. `SESSION_LOG=0` lo desactiva y `SESSION_LOG_TOPIC=0` omite el tema.

### Opciones (en `config/settings.json` → `env`)

| Variable | Por defecto | Efecto |
|---|---|---|
| `NOTIFY_MIN_SECONDS` | `60` | Segundos mínimos para el aviso de "Terminó" |
| `NOTIFY_SOUND` | `1` | `0` silencia los sonidos |
| `BACKUP_KEEP` | `20` | Copias a conservar; `0` desactiva las copias |
| `BACKUP_MARKDOWN` | `1` | `0` no genera la versión `.md` |
| `SESSION_CONTEXT` | `1` | `0` no envía fecha, sistema ni git al iniciar |
| `SESSION_LOG` | `1` | `0` desactiva el registro |
| `SESSION_LOG_TOPIC` | `1` | `0` no guarda el tema en el registro |

## Mods de interfaz

Requieren Claude Code 2.1.319 o posterior. Se ven en el CLI y en la app de escritorio, no en las sesiones en la nube.

### Tema Catppuccin

Se instala `catppuccin@claude-themes`. El paquete solo contiene archivos JSON de colores, sin hooks ni código. Después de instalar:
```text
/theme
```
y elige **Latte** (claro), **Frappé**, **Macchiato** o **Mocha** (oscuros). Si no aparece, ejecuta `/reload-plugins`. Usa las variantes **(ANSI)** solo si tu terminal usa la paleta Catppuccin.

### Panel de archivos (`plugins/session-files`)

```
📁 src/
   auth.ts  ✏️ 2
   session.ts  👁
📁 tests/
   auth.test.ts  ✨
package.json  👁
2 leídos · 1 editados · 1 nuevos
```
👁 leído · ✏️ N editado N veces · ✨ creado en la sesión. Las rutas son relativas a la carpeta de la sesión. Solo cuenta las llamadas que funcionaron. Se abre solo con el primer archivo; si lo cierras, `/archivos` lo vuelve a abrir.

### Siguientes pasos (`plugins/next-steps`)

Al terminar un turno, sugiere hasta 3 pasos según lo que pasó:

| Si en el turno… | Botón | Envía |
|---|---|---|
| falló un comando de shell | **Explica el error** | "Explica el último error que salió y cómo arreglarlo." |
| se editó código o tests | **Correr los tests** | "Corre los tests relacionados con lo que cambiaste…" |
| hubo ediciones en un repo git | **Ver el diff** / **Hacer commit** | "Resume el git diff…" / "Haz commit de estos cambios…" |

Las teclas 1–3 pulsan los botones y ✕ oculta la banda. Desaparece al escribir el siguiente mensaje. Si el turno solo leyó archivos, no aparece. Las reglas son fijas y no gastan tokens.

### Desarrollo de los mods

Los dos mods viven en `plugins/`, y este repo es su propio marketplace (`.claude-plugin/marketplace.json`). En `plugins.txt`, `./` apunta a él. Para comprobarlos:
```bash
claude plugin validate plugins/session-files
claude plugin test plugins/session-files
```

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
Binario de RTK: `winget uninstall rtk-ai.rtk` (Windows) o `brew uninstall rtk` (macOS y Linux con brew).
