; Installateur de Deep Sweep, en un clic : une barre de progression, puis le jeu démarre. Par utilisateur, sans droits d'administrateur.
; Fabriqué par build.mjs : makensis -DVERSION=… -DAPPLI=<dossier> -DSORTIE=<exe> -DTAILLE=<Ko> installeur.nsi
; « /S » (mise à jour par le jeu, à sa fermeture) : aucune fenêtre, et le jeu n'est pas relancé.
Unicode true
!include "LogicLib.nsh"
!include "FileFunc.nsh"
!ifdef RAPIDE ; exe d'essai : build.mjs --rapide
  SetCompressor zlib
!else
  SetCompressor /SOLID lzma
  SetCompressorDictSize 64
!endif

!define NOM "Deep Sweep"
!define EXE "Deep Sweep.exe"
!define CLE "Software\Microsoft\Windows\CurrentVersion\Uninstall\Deep Sweep"
; Ancien jeu Windows (Unreal, versions 0.x) : celui-ci le remplace.
!define ANCIEN "Software\Microsoft\Windows\CurrentVersion\Uninstall\{8C2F5E7A-3D41-4B8E-9A6C-DEE95EE7A001}_is1"

Name "${NOM}"
Caption "${NOM} ${VERSION}"
OutFile "${SORTIE}"
Icon "icone.ico"
UninstallIcon "icone.ico"
RequestExecutionLevel user
ManifestDPIAware true
XPStyle on
BrandingText " "
ShowInstDetails nevershow
ShowUninstDetails nevershow
AutoCloseWindow true
SetOverwrite on
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles
LoadLanguageFile "${NSISDIR}\Contrib\Language files\French.nlf"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${NOM}"
VIAddVersionKey "FileDescription" "Installateur de ${NOM}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "CompanyName" "ErwannL"
VIAddVersionKey "LegalCopyright" "© 2026 ErwannL"

Var premiere ; "1" : le jeu n'était pas encore installé

; Le dossier est fixe : « /D= » ou une ancienne valeur ne peuvent pas faire vider autre chose.
!macro Dossier
  SetShellVarContext current
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\DeepSweep"
!macroend

; Attend que le jeu soit fermé : Windows refuse d'ouvrir en écriture un exe en marche. $R9 = "1" s'il l'est toujours.
!macro AttendreFermeture
  StrCpy $R9 ""
  ${If} ${FileExists} "$INSTDIR\${EXE}"
    ${For} $R8 1 40
      ClearErrors
      FileOpen $R7 "$INSTDIR\${EXE}" a
      ${IfNot} ${Errors}
        FileClose $R7
        StrCpy $R9 ""
        ${Break}
      ${EndIf}
      StrCpy $R9 "1"
      Sleep 500
    ${Next}
  ${EndIf}
!macroend

Function .onInit
  !insertmacro Dossier
  ReadRegStr $0 HKCU "${CLE}" "DisplayVersion"
  ${If} $0 == ""
    StrCpy $premiere "1"
  ${EndIf}
  ; Cette version est déjà installée : on lance le jeu.
  ${If} $0 == "${VERSION}"
  ${AndIf} ${FileExists} "$INSTDIR\${EXE}"
    ${IfNot} ${Silent}
      SetOutPath $INSTDIR
      Exec '"$INSTDIR\${EXE}"'
    ${EndIf}
    Quit
  ${EndIf}
FunctionEnd

Section
  !insertmacro AttendreFermeture
  ${If} $R9 == "1"
    MessageBox MB_OK|MB_ICONEXCLAMATION "Deep Sweep est ouvert. Fermez-le, puis relancez l'installation." /SD IDOK
    SetErrorLevel 2
    Quit
  ${EndIf}

  ; Tout est déballé à côté, puis échangé d'un coup : une installation coupée laisse l'ancienne version intacte.
  RMDir /r "$INSTDIR.nouveau"
  ClearErrors
  SetOutPath "$INSTDIR.nouveau"
  File /r "${APPLI}\*"
  WriteUninstaller "$INSTDIR.nouveau\desinstaller.exe"
  SetOutPath $TEMP
  ${If} ${Errors}
    RMDir /r "$INSTDIR.nouveau"
    MessageBox MB_OK|MB_ICONEXCLAMATION "Deep Sweep n'a pas pu s'installer. Il faut 500 Mo libres sur le disque, et que l'antivirus laisse passer le jeu." /SD IDOK
    SetErrorLevel 1
    Quit
  ${EndIf}
  ; L'antivirus garde souvent un exe tout neuf quelques instants : on insiste.
  ${For} $R8 1 30
    RMDir /r $INSTDIR
    ClearErrors
    Rename "$INSTDIR.nouveau" $INSTDIR
    ${IfNot} ${Errors}
      ${Break}
    ${EndIf}
    Sleep 500
  ${Next}
  ${IfNot} ${FileExists} "$INSTDIR\${EXE}"
    MessageBox MB_OK|MB_ICONEXCLAMATION "Deep Sweep n'a pas pu s'installer : Windows bloque le dossier $INSTDIR. Redémarrez le PC, puis relancez l'installation." /SD IDOK
    SetErrorLevel 1
    Quit
  ${EndIf}

  ; Ancien jeu : son désinstallateur rend la main avant d'avoir fini, et efface les raccourcis du même nom. On l'attend avant de créer les nôtres.
  ReadRegStr $0 HKCU "${ANCIEN}" "UninstallString" ; « "C:\…\unins000.exe" »
  ${If} $0 != ""
  ${AndIfNot} ${Silent}
    StrCpy $1 $0 -1 1
    ${If} ${FileExists} $1
      StrCpy $premiere "1"
      ExecWait '$0 /VERYSILENT /SUPPRESSMSGBOXES /NORESTART'
      ${For} $R8 1 120
        ReadRegStr $2 HKCU "${ANCIEN}" "UninstallString"
        ${If} $2 == ""
          ${Break}
        ${EndIf}
        Sleep 500
      ${Next}
      Sleep 1000
    ${Else} ; dossier du jeu déjà effacé à la main : il ne reste qu'une ligne morte dans la liste des applications
      DeleteRegKey HKCU "${ANCIEN}"
    ${EndIf}
  ${EndIf}

  SetOutPath $INSTDIR ; dossier de départ des raccourcis
  CreateShortcut "$SMPROGRAMS\${NOM}.lnk" "$INSTDIR\${EXE}"
  ${If} $premiere == "1" ; un raccourci que le joueur a effacé ne revient pas à chaque mise à jour
    CreateShortcut "$DESKTOP\${NOM}.lnk" "$INSTDIR\${EXE}"
  ${EndIf}
  WriteRegStr HKCU "${CLE}" "DisplayName" "${NOM}"
  WriteRegStr HKCU "${CLE}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${CLE}" "DisplayIcon" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${CLE}" "Publisher" "ErwannL"
  WriteRegStr HKCU "${CLE}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${CLE}" "UninstallString" '"$INSTDIR\desinstaller.exe"'
  WriteRegStr HKCU "${CLE}" "QuietUninstallString" '"$INSTDIR\desinstaller.exe" /S'
  WriteRegDWORD HKCU "${CLE}" "EstimatedSize" ${TAILLE}
  WriteRegDWORD HKCU "${CLE}" "NoModify" 1
  WriteRegDWORD HKCU "${CLE}" "NoRepair" 1
  ${IfNot} ${Silent}
    Exec '"$INSTDIR\${EXE}"'
  ${EndIf}
SectionEnd

Function un.onInit
  !insertmacro Dossier
FunctionEnd

; La progression du joueur (%APPDATA%\Deep Sweep) est gardée.
Section "Uninstall"
  !insertmacro AttendreFermeture
  ${If} $R9 == "1"
    MessageBox MB_OK|MB_ICONEXCLAMATION "Deep Sweep est ouvert. Fermez-le, puis recommencez." /SD IDOK
    SetErrorLevel 2
    Quit
  ${EndIf}
  SetOutPath $TEMP
  RMDir /r $INSTDIR
  Delete "$SMPROGRAMS\${NOM}.lnk"
  Delete "$DESKTOP\${NOM}.lnk"
  DeleteRegKey HKCU "${CLE}"
SectionEnd
