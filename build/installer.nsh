; Ultron custom NSIS installer script
; Runs after electron-builder's generated installer sections

!macro customInstall
  ; Write uninstall info to registry for Add/Remove Programs
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Ultron" \
    "DisplayName" "Ultron AI Assistant"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Ultron" \
    "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Ultron" \
    "Publisher" "Ultron AI"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Ultron" \
    "URLInfoAbout" "https://ultron.ai"
!macroend

!macro customUninstall
  ; Remove registry entries on uninstall
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Ultron"
  ; Remove auto-start entry if present
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Ultron"
  ; Remove app data directory (optional — only if user checked "remove data")
  ; RMDir /r "$APPDATA\Ultron"
!macroend
