# claude-setup bootstrap for Windows: make sure GNU make exists, then run a make target.
# Usage:  powershell -ExecutionPolicy Bypass -File bootstrap.ps1            -> make install
#         powershell -ExecutionPolicy Bypass -File bootstrap.ps1 dry-run    -> make dry-run
# Messages are ASCII on purpose: PowerShell 5.1 misreads UTF-8 files without a BOM.

param([string]$Target = 'install')

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

function Has($cmd) { [bool](Get-Command $cmd -ErrorAction SilentlyContinue) }

function Refresh-Path {
    $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
    $user = [Environment]::GetEnvironmentVariable('Path', 'User')
    $links = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Links'
    $env:Path = "$machine;$user;$links"
}

if (-not (Has 'make')) {
    if (-not (Has 'winget')) { throw 'winget not found. Install "App Installer" from the Microsoft Store and run again.' }
    Write-Host '==> Installing GNU make (ezwinports.make)' -ForegroundColor Cyan
    winget install --id ezwinports.make -e
    Refresh-Path
    if (-not (Has 'make')) { throw 'make was installed but is not on PATH yet. Open a new terminal and run bootstrap again.' }
}

Write-Host "==> make $Target" -ForegroundColor Cyan
make $Target
exit $LASTEXITCODE
