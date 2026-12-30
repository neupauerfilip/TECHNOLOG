Unicode true
RequestExecutionLevel user
!include "MUI2.nsh"
!define VERSION "0.0.2"
!define LABEL "TECHNOLOG Test ${VERSION}"
!define ROOT "$LOCALAPPDATA\Programs\TECHNOLOG-Test\${VERSION}"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\TECHNOLOG-Test-${VERSION}"
Name "${LABEL}"
OutFile "..\dist\TECHNOLOG-Test-Setup.exe"
SetCompressor zlib
BrandingText "TECHNOLOG"
!define MUI_WELCOMEPAGE_TITLE "Instalace TECHNOLOGU pro Windows"
!define MUI_WELCOMEPAGE_TEXT "Tato zkušební verze se nainstaluje pouze pro váš účet. Starší verze zůstane dostupná. Před instalací uložte práci a zavřete TECHNOLOG."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Czech"

Function .onInit
  SetShellVarContext current
  StrCpy $INSTDIR "${ROOT}"
  IfFileExists "$INSTDIR\*.*" occupied 0
  IfFileExists "$SMPROGRAMS\${LABEL}.lnk" occupied 0
  Return
occupied:
  MessageBox MB_OK|MB_ICONSTOP "Tato verze již existuje. Před novou instalací ji odinstalujte." /SD IDOK
  SetErrorLevel 12
  Abort
FunctionEnd

Section
  SetOutPath "$INSTDIR\app"
  File /r /x TECHNOLOG.exe "..\dist\windows\*.*"
  File "..\dist\windows\TECHNOLOG.exe"
  SetOutPath "$INSTDIR"
  File "..\dist\TechnologStart.exe"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\${LABEL}.lnk" "$INSTDIR\TechnologStart.exe" "" "$INSTDIR\app\TECHNOLOG.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "${LABEL}"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\app\TECHNOLOG.exe"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  IfErrors failed
  Goto done
failed:
  SetErrorLevel 13
  Abort
done:
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  StrCpy $INSTDIR "${ROOT}"
  Delete "$INSTDIR\app\TECHNOLOG.exe"
  IfFileExists "$INSTDIR\app\TECHNOLOG.exe" busy 0
  Delete "$INSTDIR\TechnologStart.exe"
  !include "..\dist\remove-files.nsh"
  RMDir "$INSTDIR\app"
  Delete "$SMPROGRAMS\${LABEL}.lnk"
  DeleteRegKey HKCU "${KEY}"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  Goto done
busy:
  MessageBox MB_OK|MB_ICONSTOP "Zavřete TECHNOLOG a zkuste odinstalaci znovu." /SD IDOK
  SetErrorLevel 14
  Abort
done:
SectionEnd
