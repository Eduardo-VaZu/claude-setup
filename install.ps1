# claude-setup: Windows installer (PowerShell 5.1+).
# Usage:  .\install.ps1            install / update everything
#         .\install.ps1 -DryRun    show what would happen, change nothing
# Messages are ASCII on purpose: PowerShell 5.1 misreads UTF-8 files without a BOM.

param([switch]$DryRun)

$ErrorActionPreference = 'Stop'

# GNU make for Windows is a 32-bit program, so `make install` starts the 32-bit
# PowerShell, and installers then believe Windows itself is 32-bit (Claude Code's
# refuses). On a 64-bit Windows, run this script again in the 64-bit PowerShell.
if ([Environment]::Is64BitOperatingSystem -and -not [Environment]::Is64BitProcess) {
    $ps64 = Join-Path $env:SystemRoot 'Sysnative\WindowsPowerShell\v1.0\powershell.exe'
    if (Test-Path $ps64) {
        $relaunch = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $PSCommandPath)
        if ($DryRun) { $relaunch += '-DryRun' }
        & $ps64 @relaunch
        exit $LASTEXITCODE
    }
}
$Repo = $PSScriptRoot
$ClaudeDir = if ($env:CLAUDE_CONFIG_DIR) { $env:CLAUDE_CONFIG_DIR } else { Join-Path $HOME '.claude' }
$Summary = New-Object System.Collections.Generic.List[string]

function Step($msg) { Write-Host "`n==> $msg" -ForegroundColor Cyan }
function Note($msg) { if ($DryRun) { Write-Host "  [dry-run] $msg" } else { Write-Host "  $msg" } }
function Has($cmd) { [bool](Get-Command $cmd -ErrorAction SilentlyContinue) }

function Refresh-Path {
    $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
    $user = [Environment]::GetEnvironmentVariable('Path', 'User')
    $local = Join-Path $HOME '.local\bin'
    $env:Path = "$machine;$user;$local"
    if ($script:NodeAlias) { $env:Path = "$script:NodeAlias;$env:Path" }
}

# fnm keeps each Node version in its own folder; aliases\default always points
# at the default one, a fixed path that apps started outside a shell can use.
function Get-FnmDir {
    try { $d = (fnm env --json | ConvertFrom-Json).FNM_DIR; if ($d) { return $d } } catch { }
    return Join-Path $env:APPDATA 'fnm'
}

function Add-UserPath($dir) {
    $user = [Environment]::GetEnvironmentVariable('Path', 'User')
    $parts = @($user -split ';' | Where-Object { $_ })
    if ($parts -contains $dir) { Note "PATH already has $dir"; return }
    if ($DryRun) { Note "would add to user PATH: $dir"; return }
    [Environment]::SetEnvironmentVariable('Path', (@($dir) + $parts) -join ';', 'User')
    Note "added to user PATH: $dir"
}

function Add-ProfileLine($line) {
    $profilePath = $PROFILE.CurrentUserAllHosts
    if ((Test-Path $profilePath) -and (Select-String -Path $profilePath -SimpleMatch 'fnm env' -Quiet)) { Note 'PowerShell profile already loads fnm'; return }
    if ($DryRun) { Note "would add fnm to $profilePath"; return }
    New-Item -ItemType Directory -Force (Split-Path $profilePath) | Out-Null
    Add-Content -Path $profilePath -Value "`n# fnm (claude-setup)`n$line" -Encoding UTF8
    Note "fnm added to $profilePath"
}

function Invoke-Native($desc, [scriptblock]$block) {
    if ($DryRun) { Note "would run: $desc"; return $true }
    $global:LASTEXITCODE = 0
    & $block | Out-Host
    if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) {
        Write-Warning "$desc failed (exit $LASTEXITCODE)"
        return $false
    }
    return $true
}

function Ensure-Tool($name, $cmd, [scriptblock]$install) {
    if (Has $cmd) { Note "$name already installed"; $Summary.Add("$name : already installed"); return }
    if ($DryRun) { Note "would install $name"; $Summary.Add("$name : would install"); return }
    Note "installing $name..."
    & $install
    Refresh-Path
    if (Has $cmd) { $Summary.Add("$name : installed") }
    else { $Summary.Add("$name : FAILED (open a new terminal and run again)") }
}

function Read-JsonFile($path) {
    if (-not (Test-Path $path)) { return $null }
    try { return Get-Content $path -Raw -Encoding UTF8 | ConvertFrom-Json } catch { return $null }
}

Refresh-Path

# 1. Tools ------------------------------------------------------------------
Step 'Tools'
if (-not (Has 'winget')) { throw 'winget not found. Install "App Installer" from the Microsoft Store and run again.' }

Ensure-Tool 'fnm (Node version manager)' 'fnm' { winget install --id Schniz.fnm -e }

# Node LTS through fnm, set as the default version.
if (Has 'fnm') {
    $script:NodeAlias = Join-Path (Get-FnmDir) 'aliases\default'
    if (Test-Path (Join-Path $script:NodeAlias 'node.exe')) {
        Note 'fnm default Node already set'; $Summary.Add('Node (fnm default) : already set')
    } else {
        $lts = ((fnm ls-remote --lts --latest) -split '\s+')[0]
        if ($DryRun) { Note "would run: fnm install $lts; fnm default $lts"; $Summary.Add("Node $lts : would install") }
        else {
            fnm install $lts | Out-Host
            fnm default $lts | Out-Host
            $Summary.Add("Node $lts (fnm default) : installed")
        }
    }
    Add-UserPath $script:NodeAlias
    Add-ProfileLine 'fnm env --use-on-cd --shell powershell | Out-String | Invoke-Expression'
    Refresh-Path
} elseif ($DryRun) {
    Note 'would run: fnm install <latest LTS>; fnm default <it>; add aliases\default to PATH'
    $Summary.Add('Node LTS (fnm) : would install')
}
Ensure-Tool 'Claude Code CLI' 'claude' { Invoke-RestMethod https://claude.ai/install.ps1 | Invoke-Expression }
Ensure-Tool 'RTK' 'rtk' { winget install --id rtk-ai.rtk -e }

# 2. RTK hook ---------------------------------------------------------------
# --auto-patch never prompts, so the API proxy and "delegate reads" on-ramps are
# never offered; RTK_TELEMETRY_DISABLED skips the telemetry prompt (off by default).
Step 'RTK hook'
if ((Has 'rtk') -or $DryRun) {
    $env:RTK_TELEMETRY_DISABLED = '1'
    $env:RTK_ONRAMP_DISABLED = '1'
    if (Invoke-Native 'rtk init -g --auto-patch' { rtk init -g --auto-patch }) { $Summary.Add('RTK hook : ' + $(if ($DryRun) { 'would configure' } else { 'configured' })) }
} else { Write-Warning 'rtk not available, hook skipped' }

# 3. Plugins ----------------------------------------------------------------
Step 'Plugins'
$known = Read-JsonFile (Join-Path $ClaudeDir 'plugins\known_marketplaces.json')
$installed = Read-JsonFile (Join-Path $ClaudeDir 'plugins\installed_plugins.json')
$knownText = if ($known) { $known | ConvertTo-Json -Depth 10 -Compress } else { '' }
$installedText = if ($installed) { $installed | ConvertTo-Json -Depth 10 -Compress } else { '' }

if (-not (Has 'claude') -and -not $DryRun) {
    Write-Warning 'claude CLI not available, plugins skipped. Open a new terminal and run again.'
} else {
    $addedMarkets = @{}
    foreach ($line in Get-Content (Join-Path $Repo 'plugins.txt')) {
        $line = $line.Trim()
        if (-not $line -or $line.StartsWith('#')) { continue }
        $parts = $line -split '\s+'
        $source = $parts[0]; $plugin = $parts[1]
        # "./" = this repo's own marketplace (plugins/ folder), by absolute path
        if ($source.StartsWith('./') -or $source.StartsWith('.\')) { $source = [IO.Path]::GetFullPath((Join-Path $Repo $source)) }
        $market = $plugin.Split('@')[1]

        if ($addedMarkets.ContainsKey($market)) { }
        elseif ($knownText -match [regex]::Escape("`"$market`"")) {
            # Refresh it so plugins added to it since the last install are found.
            [void](Invoke-Native "claude plugin marketplace update $market" { claude plugin marketplace update $market })
        }
        else { [void](Invoke-Native "claude plugin marketplace add $source" { claude plugin marketplace add $source }) }
        $addedMarkets[$market] = $true

        if ($installedText -match [regex]::Escape("`"$plugin`"")) {
            Note "$plugin already installed"; $Summary.Add("$plugin : already installed")
        } elseif (Invoke-Native "claude plugin install $plugin" { claude plugin install $plugin }) {
            $Summary.Add("$plugin : " + $(if ($DryRun) { 'would install' } else { 'installed' }))
        } else { $Summary.Add("$plugin : FAILED") }
    }
}

# 4. Config files -----------------------------------------------------------
Step 'Config (settings.json, CLAUDE.md, styles, skills)'
if (Has 'node') {
    $nodeArgs = @((Join-Path $Repo 'scripts\apply-config.js'))
    if ($DryRun) { $nodeArgs += '--dry-run' }
    # Our hooks call this Node by absolute path, so they work even where PATH lacks it.
    if ($script:NodeAlias) { $env:CLAUDE_SETUP_NODE = Join-Path $script:NodeAlias 'node.exe' }
    & node @nodeArgs
    if ($LASTEXITCODE -eq 0) { $Summary.Add('Config : applied' + $(if ($DryRun) { ' (dry-run)' } else { '' })) }
    else { $Summary.Add('Config : check the messages above') }
} else {
    Note 'node not available yet: config step needs Node (installed in step 1).'
    $Summary.Add('Config : pending Node')
}

# 5. MCP servers ------------------------------------------------------------
Step 'MCP servers (mcp-servers.json)'
if ((Has 'node') -and ((Has 'claude') -or $DryRun)) {
    $nodeArgs = @((Join-Path $Repo 'scripts\apply-mcp.js'))
    if ($DryRun) { $nodeArgs += '--dry-run' }
    & node @nodeArgs
    if ($LASTEXITCODE -eq 0) { $Summary.Add('MCP servers : ' + $(if ($DryRun) { 'would apply' } else { 'applied' })) }
    else { $Summary.Add('MCP servers : check the messages above') }
} else {
    Write-Warning 'node or claude not available, MCP servers skipped. Open a new terminal and run again.'
    $Summary.Add('MCP servers : skipped')
}

# 6. Retired pieces ---------------------------------------------------------
Step 'Retired pieces (retired.json)'
if (Has 'node') {
    $nodeArgs = @((Join-Path $Repo 'scripts\retire.js'))
    if ($DryRun) { $nodeArgs += '--dry-run' }
    & node @nodeArgs
    if ($LASTEXITCODE -ne 0) { $Summary.Add('Retired : check the messages above') }
}

# Summary -------------------------------------------------------------------
Step 'Summary'
$Summary | ForEach-Object { Write-Host "  $_" }
if (-not $DryRun) { Write-Host "`nRestart Claude (app or CLI) to load hooks, plugins and MCP servers." -ForegroundColor Green }
