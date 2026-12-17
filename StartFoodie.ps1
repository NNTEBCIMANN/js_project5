$ErrorActionPreference = "Stop"
$projectDirectory = $PSScriptRoot
$sitePort = 3000
$environmentFile = Join-Path $projectDirectory ".env"
$pidFile = Join-Path $projectDirectory ".foodie-server.pid"
$siteUrl = "http://127.0.0.1:$sitePort/"

if (Test-Path -LiteralPath $environmentFile) {
  $portSetting = Get-Content -LiteralPath $environmentFile | Where-Object { $_ -match '^\s*PORT\s*=' } | Select-Object -First 1
  if ($portSetting -match '^\s*PORT\s*=\s*(\d+)\s*$') {
    $sitePort = [int]$Matches[1]
    $siteUrl = "http://127.0.0.1:$sitePort/"
  }
}

function Test-FoodieServer {
  try {
    $page = Invoke-WebRequest -Uri $siteUrl -UseBasicParsing -TimeoutSec 2
    return $page.StatusCode -eq 200 -and $page.Content.Contains('<main id="index">')
  } catch {
    return $false
  }
}

if (Test-FoodieServer) {
  Write-Host "Foodie is already running. Opening the site..."
  Start-Process $siteUrl
  exit 0
}

$nodeCommand = Get-Command node.exe -ErrorAction SilentlyContinue
if (-not $nodeCommand) {
  Write-Host "Node.js is not installed. Install Node.js 22.5 or newer, then click StartFoodie.bat again." -ForegroundColor Red
  exit 1
}

$nodeVersionText = & $nodeCommand.Source -p "process.versions.node"
if ($LASTEXITCODE -ne 0 -or [version]$nodeVersionText -lt [version]"22.5") {
  Write-Host "This project needs Node.js 22.5 or newer. Installed version: $nodeVersionText" -ForegroundColor Red
  exit 1
}

try {
  $listener = Get-NetTCPConnection -LocalPort $sitePort -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
} catch {
  $listener = $null
}
if ($listener) {
  Write-Host "Port $sitePort is already being used by another program. Close it or change PORT in .env, then click StartFoodie.bat again." -ForegroundColor Red
  exit 1
}

$stdoutLog = Join-Path $env:TEMP "foodie-server-output.log"
$stderrLog = Join-Path $env:TEMP "foodie-server-errors.log"
$serverProcess = Start-Process -FilePath $nodeCommand.Source `
  -ArgumentList @("--title=FoodieLocalServer", "server.js") `
  -WorkingDirectory $projectDirectory `
  -WindowStyle Hidden `
  -RedirectStandardOutput $stdoutLog `
  -RedirectStandardError $stderrLog `
  -PassThru
Set-Content -LiteralPath $pidFile -Value $serverProcess.Id -Encoding ASCII

Write-Host "Starting Foodie..."
for ($attempt = 0; $attempt -lt 60; $attempt++) {
  if (Test-FoodieServer) {
    Write-Host "Foodie is ready. Opening the site..."
    Start-Process $siteUrl
    exit 0
  }
  if ($serverProcess.HasExited) {
    Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
    Write-Host "The server stopped during startup. Check $stderrLog for details." -ForegroundColor Red
    exit 1
  }
  Start-Sleep -Milliseconds 500
}

Stop-Process -Id $serverProcess.Id -Force -ErrorAction SilentlyContinue
Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
Write-Host "The server did not start in time. Check $stderrLog for details." -ForegroundColor Red
exit 1
