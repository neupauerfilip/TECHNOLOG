# Volat jen z verify-install.ps1 v dočasné instalaci na jednorázovém runneru.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_OS -ne 'Windows') { throw 'CI only' }
if ($userRoot -ne (Join-Path $env:LOCALAPPDATA 'Programs\TECHNOLOG-Test\0.0.2')) { throw 'Wrong root' }
node tools/shortcut-fixture.mts
if ($LASTEXITCODE) { throw 'Fixture failed' }
& $csc /nologo /target:winexe /codepage:65001 /out:dist\shortcut-probe\TechnologStart.exe /reference:System.Windows.Forms.dll /reference:System.Web.Extensions.dll /resource:dist\reference-0.0.1.json,0.0.1 /resource:dist\reference-probe.json,0.0.2 tools\WindowsLauncher.cs
if ($LASTEXITCODE) { throw 'Native probe build failed' }
$backup = "$userRoot-clean"
$fixture = "$userRoot-probe"
if ((Test-Path $backup) -or (Test-Path $fixture)) { throw 'Test directory occupied' }
Copy-Item -LiteralPath 'dist\shortcut-probe' -Destination $fixture -Recurse
$traceFile = 'dist\shortcut-pids.txt'
$modeFile = 'dist\shortcut-case.txt'
$launcherPath = Join-Path $userRoot 'TechnologStart.exe'
$oldExe = Join-Path $oldApp 'TECHNOLOG.exe'
function Wait-TestProcess([string]$Name,[string]$Path,[string]$Title) {
  $clock = [Diagnostics.Stopwatch]::StartNew()
  do {
    $found = Get-Process -Name $Name -ErrorAction SilentlyContinue | Where-Object {
      $_.Path -eq $Path -and (!$Title -or $_.MainWindowTitle -eq $Title)
    } | Select-Object -First 1
    if ($found) { return $found }
    Start-Sleep -Milliseconds 150
  } while ($clock.Elapsed.TotalSeconds -lt 25)
  throw "Expected process missing: $Name $Title"
}
function Assert-TestTrace([string]$Expected) {
  $actual = @((Get-Content -LiteralPath $traceFile) | ForEach-Object { ($_ -split ' ')[1] }) -join ','
  if ($actual -ne $Expected) { throw "Unexpected launch sequence: $actual" }
}
function Move-TestFolder([string]$Source,[string]$Target) {
  # Po ukončení editoru může Windows krátce držet adresář. ERROR_SHARING_VIOLATION nebo ERROR_ACCESS_DENIED.
  $retryCodes = @(-2147024864, -2147024891)
  $attempts = 0
  $release = [Diagnostics.Stopwatch]::StartNew()
  while ($true) {
    try {
      [System.IO.Directory]::Move($Source, $Target)
      break
    } catch {
      $cause = $_.Exception.GetBaseException()
      if ($cause.HResult -notin $retryCodes -or $release.Elapsed.TotalSeconds -ge 5) { throw }
      if (!(Test-Path -LiteralPath $Source -PathType Container) -or (Test-Path -LiteralPath $Target)) { throw }
      if (++$attempts -eq 1) { Write-Host "Retry folder move ($($cause.HResult)): $Source" }
      Start-Sleep -Milliseconds 100
    }
  }
  if ((Test-Path -LiteralPath $Source) -or !(Test-Path -LiteralPath $Target)) { throw 'Test folder move failed' }
}
Move-TestFolder $userRoot $backup
try {
  Move-TestFolder $fixture $userRoot
  # Předchozí kopii vytváříme až po ověření startu bez záložní verze.
  if (Test-Path -LiteralPath $oldRoot) { throw 'Previous fixture already present' }
  Set-Content $modeFile 'exit' -Encoding utf8NoBOM
  Start-Process -FilePath $link
  $message = Wait-TestProcess TechnologStart $launcherPath 'TECHNOLOG'
  $null = $message.Handle
  if (!$message.CloseMainWindow() -or !$message.WaitForExit(10000) -or $message.ExitCode -ne 3) {
    throw 'Expected a controlled stop without a previous version'
  }
  Assert-TestTrace 'exit'
  Write-Host 'NATIVE NO PREVIOUS STOP OK'
  [System.IO.File]::Move((Resolve-Path -LiteralPath $traceFile).Path, (Join-Path $PWD 'dist\shortcut-no-previous.txt'))
  New-Item $oldRoot -ItemType Directory | Out-Null
  Copy-Item -LiteralPath $previous -Destination $oldApp -Recurse

  Set-Content $modeFile 'hang' -Encoding utf8NoBOM
  Start-Process -FilePath $link
  $supervisor = Wait-TestProcess TechnologStart $launcherPath ''
  $null = $supervisor.Handle
  $clock = [Diagnostics.Stopwatch]::StartNew()
  while (!(Test-Path $traceFile) -or !(Get-Content $traceFile -Raw)) {
    if ($clock.Elapsed.TotalSeconds -gt 25) { throw 'No editor checkpoint' }
    Start-Sleep -Milliseconds 100
  }
  $candidateId = [int]((Get-Content $traceFile -First 1) -split ' ')[0]
  $blocked = Get-Process -Id $candidateId
  $null = $blocked.Handle
  if ($blocked.Path -ne (Join-Path $appPath 'TECHNOLOG.exe')) { throw 'Unexpected probe path' }
  $started = $blocked.StartTime
  if (!$blocked.WaitForExit(65000)) { throw 'Native launch deadline exceeded' }
  $ended = $blocked.ExitTime
  $duration = ($ended - $started).TotalSeconds
  if ($duration -lt 44.9 -or $duration -gt 62 -or $blocked.ExitCode -eq 72) { throw "Wrong timeout: $duration" }
  $restored = Wait-TestProcess TECHNOLOG $oldExe 'TECHNOLOG 0.0.1 · Předchozí verze'
  $gap = ($restored.StartTime - $ended).TotalMilliseconds
  if ($gap -lt 0) { throw 'The two profile owners overlapped' }
  if (!$restored.CloseMainWindow() -or !$restored.WaitForExit(15000)) { throw 'Previous editor remained open' }
  if (!$supervisor.WaitForExit(10000) -or $supervisor.ExitCode -ne 0) { throw 'Launcher did not finish' }
  Assert-TestTrace 'hang'
  Write-Host "NATIVE TIMEOUT OK seconds=$duration gapMs=$gap"

  Set-Content $modeFile 'exit' -Encoding utf8NoBOM
  Test-Shortcut $oldApp 'TECHNOLOG 0.0.1 · Předchozí verze'
  Assert-TestTrace 'hang,exit'
  Write-Host 'NATIVE EARLY EXIT OK'

} catch {
  Write-Host "Recovery test failed before cleanup: $($_.Exception.Message) $($_.ScriptStackTrace)"
  throw
} finally {
  if (Test-Path $userRoot) { Move-TestFolder $userRoot $fixture }
  Move-TestFolder $backup $userRoot
}
Test-Shortcut $appPath 'TECHNOLOG 0.0.2'
node tools/installed.mts $appPath restore 0.0.2
if ($LASTEXITCODE) { throw 'STEP project unavailable after recovery tests' }
Write-Host 'NATIVE PROJECT RECOVERY OK'
