$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_OS -ne 'Windows') {
  throw 'Only run on a disposable Windows runner'
}
$compiler = Join-Path ${env:ProgramFiles(x86)} 'NSIS\makensis.exe'
if (!(Test-Path $compiler)) {
  choco install nsis --version=3.11 -y --no-progress
  if ($LASTEXITCODE) { throw 'NSIS setup failed' }
}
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
