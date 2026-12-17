$ErrorActionPreference = "Stop"
$pidFile = Join-Path $PSScriptRoot ".foodie-server.pid"

if (-not (Test-Path -LiteralPath $pidFile)) {
  Write-Host "Foodie was not started with StartFoodie.bat, or it is already stopped."
  exit 0
}

$serverId = 0
if (-not [int]::TryParse((Get-Content -LiteralPath $pidFile -Raw).Trim(), [ref]$serverId)) {
  Remove-Item -LiteralPath $pidFile -Force
  Write-Host "Removed an outdated Foodie server marker."
  exit 0
}

$processInfo = Get-CimInstance Win32_Process -Filter "ProcessId = $serverId" -ErrorAction SilentlyContinue
if ($processInfo -and $processInfo.Name -eq "node.exe" -and $processInfo.CommandLine -match '--title=FoodieLocalServer' -and $processInfo.CommandLine -match 'server\.js') {
  Stop-Process -Id $serverId -Force
  Write-Host "Foodie server stopped."
} else {
  Write-Host "The Foodie server is already stopped."
}
Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
