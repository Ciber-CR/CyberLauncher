; Always offer the registry-derived language choices, including on reinstalls.
!define MUI_LANGDLL_ALWAYSSHOW

!macro customWelcomePage
  !insertmacro skipPageIfUpdated
  !insertmacro MUI_PAGE_WELCOME
!macroend
