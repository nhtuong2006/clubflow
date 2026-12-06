# Runs the contract-check on each docs/api file on its own, on a fresh seed,
# and prints one result line per file: "<file>: <pass>/<total>  <n> FAIL".
#
# Prerequisites (set before running):
#   $env:PGPASSWORD  - password of the postgres user
#   node on PATH, PostgreSQL 17 running on localhost:5432
# Usage, from the repository root:
#   powershell -NoProfile -ExecutionPolicy Bypass -File checks/run-contract-perfile.ps1

param(
  [string]$DbName = 'clubflow_check',
  [int]$Port = 3007
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
if (-not $env:PGPASSWORD) {
  Write-Error 'Set $env:PGPASSWORD for the postgres user first.'
  exit 2
}

$root = Split-Path -Parent $PSScriptRoot
$serverDir = Join-Path $root 'server'
$dbUrl = 'postgres://postgres:' + [uri]::EscapeDataString($env:PGPASSWORD) + '@localhost:5432/' + $DbName
$files = @('01-auth.md', '02-campaigns.md', '03-setup.md', '04-applications.md', '05-schedule.md', '06-assessments.md')

$totals = @{ pass = 0; total = 0; fail = 0 }

foreach ($file in $files) {
  # Fresh database for this file.
  psql -U postgres -h localhost -q -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$DbName' AND pid <> pg_backend_pid();" | Out-Null
  psql -U postgres -h localhost -q -c "DROP DATABASE IF EXISTS $DbName;"
  psql -U postgres -h localhost -q -c "CREATE DATABASE $DbName;"

  # Seed the fresh database (env vars win over server/.env).
  $env:DATABASE_URL = $dbUrl
  $env:BCRYPT_ROUNDS = $null
  Push-Location $serverDir
  try {
    npm run seed 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) {
      Write-Output "$file : SEED FAILED"
      $totals.fail++
      continue
    }
  } finally {
    Pop-Location
  }

  # Start the server on a private port (the child inherits this process's env).
  $env:PORT = "$Port"
  $env:APP_TODAY = '2026-11-14'
  $env:JWT_SECRET = 'contract-check-run'
  $env:UPLOAD_DIR = "$serverDir\uploads"
  $server = Start-Process -FilePath 'node' -ArgumentList 'src/server.js' -WorkingDirectory $serverDir -PassThru -WindowStyle Hidden -RedirectStandardOutput "$PSScriptRoot\server-out.log" -RedirectStandardError "$PSScriptRoot\server-err.log"
  $healthy = $false
  for ($i = 0; $i -lt 100; $i++) {
    if ($server.HasExited) { break }
    try {
      $response = Invoke-WebRequest -Uri "http://localhost:$Port/api/health" -UseBasicParsing -TimeoutSec 2
      if ($response.StatusCode -eq 200) { $healthy = $true; break }
    } catch { Start-Sleep -Milliseconds 300 }
  }
  if (-not $healthy) {
    Write-Output "$file : SERVER DID NOT START"
    Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue
    $totals.fail++
    continue
  }

  # Run the contract check for this file only.
  $output = & node (Join-Path $root 'tools/contract-check.mjs') --base "http://localhost:$Port" --repo $root --only $file 2>&1
  $exit = $LASTEXITCODE

  $passCount = ($output | Where-Object { $_ -match '^PASS' }).Count
  $failCount = ($output | Where-Object { $_ -match '^FAIL' }).Count
  $noteCount = ($output | Where-Object { $_ -match '^NOTE' }).Count
  $total = $passCount + $failCount

  $lastFail = ($output | Where-Object { $_ -match '^FAIL' }) | Select-Object -First 5

  Write-Output ('{0,-18} {1,3}/{2,-3} {3} FAIL line(s)' -f $file, $passCount, $total, $failCount)
  foreach ($line in $lastFail) { Write-Output "  $line" }

  $totals.pass += $passCount
  $totals.total += $total
  $totals.fail += $failCount

  Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue
  Start-Sleep -Milliseconds 500
}

Remove-Item "$PSScriptRoot\server-out.log", "$PSScriptRoot\server-err.log" -ErrorAction SilentlyContinue
Write-Output ('Total: {0}/{1}, {2} FAIL' -f $totals.pass, $totals.total, $totals.fail)
if ($totals.fail -gt 0) { exit 1 } else { exit 0 }
