$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

Write-Host '[1/3] Checking Node.js...' -ForegroundColor Cyan
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  throw 'Node.js not found. Please install Node.js 18+ from https://nodejs.org/'
}
node -v

Set-Location $root

Write-Host '[2/3] Installing dependencies...' -ForegroundColor Cyan
& npm install --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw 'npm install failed.' }

Write-Host '[3/3] Building Windows installers...' -ForegroundColor Cyan
& npm run dist
if ($LASTEXITCODE -ne 0) { throw 'npm run dist failed.' }

Write-Host ''
Write-Host 'Build finished. Artifacts are in the dist folder:' -ForegroundColor Green
Get-ChildItem -Path (Join-Path $root 'dist') -Filter '*.exe' | Select-Object -ExpandProperty Name
