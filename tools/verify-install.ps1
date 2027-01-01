$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_OS -ne 'Windows') {
  throw 'Only run on a disposable Windows runner'
}
$compiler = Join-Path ${env:ProgramFiles(x86)} 'NSIS\makensis.exe'
if (!(Test-Path $compiler)) {
  choco install nsis --version=3.11 -y --no-progress
  if ($LASTEXITCODE) { throw 'NSIS setup failed' }
}
node tools/record-build.mts 0.0.1
if ($LASTEXITCODE) { throw 'Reference creation failed' }
& $compiler /V2 tools\test-install.nsi
if ($LASTEXITCODE) { throw 'NSIS failed' }
$target = Join-Path $env:RUNNER_TEMP "TECHNOLOG test $([guid]::NewGuid())"
$installer = Resolve-Path 'dist\technolog-test.exe'
function Install-TestPackage {
  $setup = Start-Process -FilePath $installer.Path -ArgumentList "/S /D=$target" -PassThru -Wait
  if ($setup.ExitCode -ne 0) { throw 'Installation failed' }
  node tools/installed.mts $target
  if ($LASTEXITCODE) { throw 'Packaged editor failed' }
}
Install-TestPackage
# The candidate lives beside the unchanged installation. Never copy over it.
$previous = $target
$target = Join-Path $env:RUNNER_TEMP "TECHNOLOG next $([guid]::NewGuid())"
$metadata = 'dist\windows\resources\app\package.json'
$package = Get-Content -Raw $metadata | ConvertFrom-Json
$package.version = '0.0.2'
$package | ConvertTo-Json | Set-Content -Encoding utf8NoBOM $metadata
node tools/record-build.mts 0.0.2
if ($LASTEXITCODE) { throw 'Reference creation failed' }
& $compiler /V2 tools\test-install.nsi
if ($LASTEXITCODE) { throw 'Second build failed' }
# Interrupt only the child started by this test, after extracting its payload.
function Get-Inventory([string]$folder) {
  Get-ChildItem -LiteralPath $folder -File -Recurse -Force | Sort-Object FullName | ForEach-Object {
    "$($_.FullName) $((Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash)"
  }
}
$before = @(Get-Inventory $previous)
$partial = Join-Path $env:RUNNER_TEMP "TECHNOLOG interrupted $([guid]::NewGuid())"
$child = Start-Process -FilePath $installer.Path -ArgumentList "/S /D=$partial" -Environment @{ TECHNOLOG_TEST_PAUSE = '1' } -PassThru
try {
  $timer = [Diagnostics.Stopwatch]::StartNew()
  while (!(Test-Path -LiteralPath (Join-Path $partial 'test-paused'))) {
    if ($child.HasExited -or $timer.Elapsed.TotalSeconds -gt 120) { throw 'Checkpoint not reached' }
    Start-Sleep -Milliseconds 250
  }
  $partialMetadata = Join-Path $partial 'resources\app\package.json'
  if ((Get-Content -Raw -LiteralPath $partialMetadata | ConvertFrom-Json).version -ne '0.0.2') {
    throw 'Missing candidate payload'
  }
  if ($child.HasExited) { throw 'Installer exited before interruption' }
  $child.Kill()
  if (!$child.WaitForExit(15000)) { throw 'Installer still running' }
} finally {
  if (!$child.HasExited) { $child.Kill() }
  $child.Dispose()
}
if (Test-Path -LiteralPath (Join-Path $partial 'TECHNOLOG.exe')) { throw 'Partial version launchable' }
if (Compare-Object $before @(Get-Inventory $previous)) { throw 'Previous installation changed' }
node tools/installed.mts $previous restore 0.0.1
if ($LASTEXITCODE) { throw 'Original project unavailable after interruption' }
Write-Host 'INTERRUPTED INSTALL RECOVERY OK'

$next = Start-Process -FilePath $installer.Path -ArgumentList "/S /D=$target" -PassThru -Wait
if ($next.ExitCode -ne 0) { throw 'Second installation failed' }
# Change one byte without changing file size, only in the new disposable installation.
$sample = Join-Path $target 'resources\app\index.html'
$original = [System.IO.File]::ReadAllBytes($sample)
$changed = $original.Clone()
$changed[0] = $changed[0] -bxor 1
try {
  [System.IO.File]::WriteAllBytes($sample, $changed)
  node tools/installed.mts $target restore 0.0.1 $previous
  if ($LASTEXITCODE) { throw 'Corrupt candidate recovery failed' }
  Write-Host 'CORRUPT INSTALL RECOVERY OK'
} finally {
  [System.IO.File]::WriteAllBytes($sample, $original)
}
node tools/installed.mts $target restore 0.0.1 $previous candidate
if ($LASTEXITCODE) { throw 'Early exit recovery failed' }
node tools/installed.mts $target restore 0.0.1 $previous both
if ($LASTEXITCODE) { throw 'Both-failed stop condition failed' }
node tools/installed.mts $target restore 0.0.1 $previous timeout
if ($LASTEXITCODE) { throw 'Timeout recovery failed' }
Write-Host 'TIMEOUT STEP RECOVERY OK'
node tools/installed.mts $target restore 0.0.2
if ($LASTEXITCODE) { throw 'Upgrade lost project' }
node tools/installed.mts $previous restore 0.0.1
if ($LASTEXITCODE) { throw 'Rollback lost project' }

# Per-user installer on this disposable runner only. Preserve user-created files.
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
& $csc /nologo /target:winexe /codepage:65001 /out:dist\TechnologStart.exe /reference:System.Windows.Forms.dll /reference:System.Web.Extensions.dll /resource:dist\reference-0.0.1.json,0.0.1 /resource:dist\reference-0.0.2.json,0.0.2 tools\WindowsLauncher.cs
if ($LASTEXITCODE) { throw 'Launcher build failed' }
& $compiler /INPUTCHARSET UTF8 /V2 tools\windows-user.nsi
if ($LASTEXITCODE) { throw 'User installer build failed' }
$userRoot = Join-Path $env:LOCALAPPDATA 'Programs\TECHNOLOG-Test\0.0.2'
$link = Join-Path ([Environment]::GetFolderPath('Programs')) 'TECHNOLOG Test 0.0.2.lnk'
$key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\TECHNOLOG-Test-0.0.2'
if ((Test-Path $userRoot) -or (Test-Path $link) -or (Test-Path $key)) { throw 'Test location occupied' }
$packagePath = (Resolve-Path 'dist\TECHNOLOG-Test-Setup.exe').Path
. ./tools/wizard.ps1
Invoke-TestWizard $packagePath cancel
if ((Test-Path $userRoot) -or (Test-Path $link) -or (Test-Path $key)) { throw 'Cancel left installation files' }
Write-Host 'CANCEL CLEAN OK'
Invoke-TestWizard $packagePath install
if ((Get-ItemProperty $key).DisplayVersion -ne '0.0.2') { throw 'Registration failed' }
$shell = New-Object -ComObject WScript.Shell
$appPath = Join-Path $userRoot 'app'
if ($shell.CreateShortcut($link).TargetPath -ne (Join-Path $userRoot 'TechnologStart.exe')) { throw 'Shortcut missing' }
node tools/installed.mts $appPath restore 0.0.2
if ($LASTEXITCODE) { throw 'Installed version failed' }
# Install the verified previous fixture side by side for the shortcut test.
$oldRoot = Join-Path (Split-Path $userRoot) '0.0.1'
if (Test-Path $oldRoot) { throw 'Fallback location occupied' }
New-Item $oldRoot -ItemType Directory | Out-Null
$oldApp = Join-Path $oldRoot 'app'
Copy-Item -LiteralPath $previous -Destination $oldApp -Recurse
function Test-Shortcut([string]$Folder,[string]$Title) {
  $exe = Join-Path $Folder 'TECHNOLOG.exe'
  Start-Process -FilePath $link
  $timer = [Diagnostics.Stopwatch]::StartNew()
  do {
    Start-Sleep -Milliseconds 250
    $editor = Get-Process -Name TECHNOLOG -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe -and $_.MainWindowTitle -eq $Title } | Select-Object -First 1
    if ($timer.Elapsed.TotalSeconds -gt 55) { throw "Shortcut did not open $Title" }
  } until ($editor)
  # Spouštěč kontroluje okno každých 150 ms. Nezavírat ho během prvního průchodu.
  Start-Sleep -Milliseconds 350
  $editor.Refresh()
  if ($editor.HasExited -or $editor.MainWindowTitle -ne $Title) { throw "Shortcut window did not stay open: $Title" }
  if (!$editor.CloseMainWindow() -or !$editor.WaitForExit(15000)) { throw 'Editor did not exit' }
  for ($i=0; $i -lt 100 -and (Get-Process TechnologStart -ErrorAction SilentlyContinue); $i++) { Start-Sleep -Milliseconds 100 }
  if (Get-Process TechnologStart -ErrorAction SilentlyContinue) { throw 'Launcher still running' }
  Write-Host "SHORTCUT OK $Title"
}
Test-Shortcut $appPath 'TECHNOLOG 0.0.2'
$sample = Join-Path $appPath 'resources\app\index.html'
$original = [System.IO.File]::ReadAllBytes($sample)
try {
  [System.IO.File]::AppendAllText($sample,'test')
  Test-Shortcut $oldApp 'TECHNOLOG 0.0.1 · Předchozí verze'
} finally {
  [System.IO.File]::WriteAllBytes($sample, $original)
}
& ./tools/shortcut-recovery.ps1
$again = Start-Process $packagePath -ArgumentList '/S' -Wait -PassThru
if ($again.ExitCode -eq 0) { throw 'Second installation overwrote existing files' }
$sentinel = Join-Path $appPath 'user-file.txt'
Set-Content -LiteralPath $sentinel -Value 'preserve'
$uninstall = Join-Path $userRoot 'Uninstall.exe'
Invoke-TestWizard $uninstall remove
for ($i=0; $i -lt 100 -and (Test-Path $uninstall); $i++) { Start-Sleep -Milliseconds 100 }
if ((Test-Path $key) -or (Test-Path $link)) { throw 'Uninstall failed' }
if ((Get-Content -LiteralPath $sentinel) -ne 'preserve') { throw 'User file lost' }
if (@(Get-ChildItem -LiteralPath $userRoot -Recurse -File -Force).Count -ne 1) { throw 'Installation files remain' }
node tools/installed.mts $previous restore 0.0.1
if ($LASTEXITCODE) { throw 'Project unavailable after uninstall' }
Write-Host 'USER INSTALL SHORTCUT UNINSTALL RESTORE OK'
