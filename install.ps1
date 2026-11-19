# claude-setup: Windows installer (PowerShell 5.1+).
# Usage:  .\install.ps1            install / update everything
#         .\install.ps1 -DryRun    show what would happen, change nothing
# Messages are ASCII on purpose: PowerShell 5.1 misreads UTF-8 files without a BOM.

param([switch]$DryRun)

$ErrorActionPreference = 'Stop'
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

Ensure-Tool 'Node.js LTS' 'node' { winget install --id OpenJS.NodeJS.LTS -e }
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
        elseif ($knownText -match [regex]::Escape("`"$market`"")) { Note "marketplace $market already added" }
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
    & node @nodeArgs
    if ($LASTEXITCODE -eq 0) { $Summary.Add('Config : applied' + $(if ($DryRun) { ' (dry-run)' } else { '' })) }
    else { $Summary.Add('Config : check the messages above') }
} else {
    Note 'node not available yet: config step needs Node (installed in step 1).'
    $Summary.Add('Config : pending Node')
}

# Summary -------------------------------------------------------------------
Step 'Summary'
$Summary | ForEach-Object { Write-Host "  $_" }
if (-not $DryRun) { Write-Host "`nRestart Claude (app or CLI) to load hooks and plugins." -ForegroundColor Green }
