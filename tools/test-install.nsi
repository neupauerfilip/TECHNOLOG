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
  File /r "..\dist\windows\*.*"
SectionEnd
