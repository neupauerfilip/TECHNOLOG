Unicode true
RequestExecutionLevel user
Name "TECHNOLOG Integration"
OutFile "..\dist\technolog-test.exe"
SetCompressor zlib
SilentInstall silent
Function .onInit
  ReadEnvStr $0 "GITHUB_ACTIONS"
  StrCmp $0 "true" +2 0
  Abort
  StrCmp $INSTDIR "" 0 +2
  Abort
FunctionEnd
Section
  SetOutPath "$INSTDIR"
  ; Make the launcher available only after the remaining files arrive.
  File /r /x TECHNOLOG.exe "..\dist\windows\*.*"
  ReadEnvStr $0 "TECHNOLOG_TEST_PAUSE"
  StrCmp $0 "1" 0 launch
  FileOpen $1 "$INSTDIR\test-paused" w
  FileClose $1
  Sleep 60000
  SetErrorLevel 73
  Quit
launch:
  File "..\dist\windows\TECHNOLOG.exe"
SectionEnd
