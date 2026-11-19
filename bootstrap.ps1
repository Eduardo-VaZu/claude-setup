# claude-setup bootstrap for Windows: install GNU make, nothing else.
# Usage:  powershell -ExecutionPolicy Bypass -File bootstrap.ps1
# Then use make for everything: make dry-run, make install, ...
# Messages are ASCII on purpose: PowerShell 5.1 misreads UTF-8 files without a BOM.

$ErrorActionPreference = 'Stop'

function Has($cmd) { [bool](Get-Command $cmd -ErrorAction SilentlyContinue) }

function Refresh-Path {
    $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
    $user = [Environment]::GetEnvironmentVariable('Path', 'User')
    $links = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Links'
    $env:Path = "$machine;$user;$links"
}

if (Has 'make') {
    Write-Host 'make is already installed.' -ForegroundColor Green
} else {
    if (-not (Has 'winget')) { throw 'winget not found. Install "App Installer" from the Microsoft Store and run again.' }
    Write-Host '==> Installing GNU make (ezwinports.make)' -ForegroundColor Cyan
    winget install --id ezwinports.make -e
    Refresh-Path
    if (Has 'make') { Write-Host 'make installed.' -ForegroundColor Green }
    else { Write-Host 'make installed. Open a new terminal so it is on PATH.' -ForegroundColor Yellow }
}

Write-Host "`nNext:  make dry-run   (see what install would do)"
Write-Host '       make install   (install everything)'
Write-Host '       make           (list all commands)'
