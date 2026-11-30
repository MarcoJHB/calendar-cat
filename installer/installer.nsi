; Calendar Cat installer: per-user install (no admin needed), Start menu entry,
; optional desktop shortcut, listed in Windows "Installed apps" with an uninstaller.
Unicode true
!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "appfiles.nsh"

!define APPNAME "Calendar Cat"
!define VERSION "1.3.1"
!define PUBLISHER "Easily Distracted Games"
!define EXE "Calendar Cat.exe"
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\CalendarCat"

Name "${APPNAME}"
OutFile "Calendar Cat Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\${APPNAME}"
InstallDirRegKey HKCU "${UNINSTKEY}" "InstallLocation"
RequestExecutionLevel user
SetCompressor zlib
BrandingText "${APPNAME} ${VERSION}"

VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APPNAME}"
VIAddVersionKey "FileDescription" "${APPNAME} Setup"
VIAddVersionKey "CompanyName" "${PUBLISHER}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "${PUBLISHER}"

!define MUI_ICON "app\cat.ico"
!define MUI_UNICON "app\cat.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Meet Calendar Cat 🐱"
!define MUI_WELCOMEPAGE_TEXT "A little ginger cat that sits on your taskbar, shows what you should be working on, and gets grumpy when you wander off to Reddit.$\r$\n$\r$\nThis installs it for you only, so you don't need admin rights.$\r$\n$\r$\nClick Next to continue."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Start Calendar Cat now"
!define MUI_FINISHPAGE_SHOWREADME "$INSTDIR\README.txt"
!define MUI_FINISHPAGE_SHOWREADME_TEXT "Open the README"
!define MUI_FINISHPAGE_SHOWREADME_NOTCHECKED
!define MUI_COMPONENTSPAGE_NODESC

Var Reinstall
!define MUI_PAGE_CUSTOMFUNCTION_PRE SkipIfReinstall
!insertmacro MUI_PAGE_WELCOME
!define MUI_PAGE_CUSTOMFUNCTION_PRE SkipIfReinstall
!insertmacro MUI_PAGE_COMPONENTS
!define MUI_PAGE_CUSTOMFUNCTION_PRE SkipIfReinstall
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Section "Calendar Cat (required)" SecApp
  SectionIn RO
  ; close a running cat so its files can be replaced
  nsExec::Exec 'taskkill /IM "${EXE}" /F'
  Sleep 800
  ; Reinstall: start from a clean folder so no old files linger. Your settings
  ; live in %APPDATA%\Calendar Cat, so they're untouched.
  StrCmp $Reinstall "1" 0 +3
    IfFileExists "$INSTDIR\${EXE}" 0 +2
      !insertmacro RemoveAppFiles
  SetOutPath "$INSTDIR"
  File /r "app\*.*"
  WriteUninstaller "$INSTDIR\Uninstall Calendar Cat.exe"
  CreateShortcut "$SMPROGRAMS\${APPNAME}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\cat.ico" 0
  ; show up in Settings > Apps > Installed apps
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayName" "${APPNAME}"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINSTKEY}" "Publisher" "${PUBLISHER}"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\cat.ico"
  WriteRegStr HKCU "${UNINSTKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINSTKEY}" "UninstallString" '"$INSTDIR\Uninstall Calendar Cat.exe"'
  WriteRegStr HKCU "${UNINSTKEY}" "QuietUninstallString" '"$INSTDIR\Uninstall Calendar Cat.exe" /S'
  WriteRegDWORD HKCU "${UNINSTKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINSTKEY}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKCU "${UNINSTKEY}" "EstimatedSize" "$0"
SectionEnd

Section "Desktop shortcut" SecDesktop
  CreateShortcut "$DESKTOP\${APPNAME}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\cat.ico" 0
SectionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /IM "${EXE}" /F'
  Sleep 800
  ; stop it starting with Windows (Electron's login item)
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "electron.app.Calendar Cat"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "${APPNAME}"
  Delete "$SMPROGRAMS\${APPNAME}.lnk"
  Delete "$DESKTOP\${APPNAME}.lnk"
  !insertmacro RemoveAppFiles
  DeleteRegKey HKCU "${UNINSTKEY}"
  ; Your settings (calendar link, sites, position) stay in %APPDATA%\Calendar Cat,
  ; so reinstalling picks up where you left off.
SectionEnd

; ---- already installed? offer a one-click reinstall ----
Function .onInit
  StrCpy $Reinstall "0"
  ReadRegStr $0 HKCU "${UNINSTKEY}" "InstallLocation"
  StrCmp $0 "" done
  IfFileExists "$0\${EXE}" 0 done
  ReadRegStr $1 HKCU "${UNINSTKEY}" "DisplayVersion"
  MessageBox MB_YESNO|MB_ICONQUESTION "Calendar Cat $1 is already installed.$\r$\n$\r$\nReinstall it with version ${VERSION}? You don't need to uninstall first, and your settings (calendar link, tasks, sites, where the cat sits) are kept." /SD IDYES IDYES +2
  Abort
  StrCpy $INSTDIR $0
  StrCpy $Reinstall "1"
  ; keep the desktop shortcut only if there already was one
  IfFileExists "$DESKTOP\${APPNAME}.lnk" done
  SectionSetFlags ${SecDesktop} 0
  done:
FunctionEnd

Function SkipIfReinstall
  StrCmp $Reinstall "1" 0 +2
  Abort
FunctionEnd
