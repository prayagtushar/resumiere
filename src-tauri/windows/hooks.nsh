; What the app wrote for the user while it ran goes with it: the claim on its links from the browser.
!macro NSIS_HOOK_POSTUNINSTALL
  DeleteRegKey HKCU "Software\Classes\resumiere"
!macroend
