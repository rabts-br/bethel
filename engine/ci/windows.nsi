Unicode true
!include "MUI2.nsh"
Name "Bethel"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\Bethel"
RequestExecutionLevel user
!define MUI_ICON "..\..\brand\out\app.ico"
!define MUI_UNICON "..\..\brand\out\app.ico"
!insertmacro MUI_PAGE_LICENSE "${SRC}\LICENSE-ENGINE.txt"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
; última tela com "Abrir a Bethel" já marcado
!define MUI_FINISHPAGE_RUN "$INSTDIR\Bethel.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "PortugueseBR"
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Spanish"
Section
  SetOutPath "$INSTDIR"
  File /r "${SRC}\*"
  CreateShortcut "$SMPROGRAMS\Bethel.lnk" "$INSTDIR\Bethel.exe"
  CreateShortcut "$DESKTOP\Bethel.lnk" "$INSTDIR\Bethel.exe"
  WriteUninstaller "$INSTDIR\uninstall.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Bethel" "DisplayName" "Bethel ${VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Bethel" "Publisher" "Rabts"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Bethel" "UninstallString" "$INSTDIR\uninstall.exe"
SectionEnd
Section "Uninstall"
  Delete "$SMPROGRAMS\Bethel.lnk"
  Delete "$DESKTOP\Bethel.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Bethel"
  Delete "$INSTDIR\Bethel.exe"
  Delete "$INSTDIR\Bethel_console.exe"
  Delete "$INSTDIR\LICENSE-ENGINE.txt"
  Delete "$INSTDIR\THIRD-PARTY.txt"
  Delete "$INSTDIR\uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
