# Responsive and PIN QA

Date: 2026-12-23  
Command: `npm run qa:responsive`  
Browser: Playwright Chromium, local Vite preview, demo mode.

## Viewports checked

- 360×800 — small Android phone
- 390×844 — iPhone-size phone
- 768×1024 — tablet portrait
- 1024×768 — tablet landscape / small laptop
- 1440×900 — desktop

## Pages checked at every viewport

- Customer home
- Order
- Track order
- Owner login/PIN
- Owner dashboard
- Dashboard orders

Total automated page checks: **30**.  
Result: **passed**, no horizontal overflow issues and no console errors.

Screenshots are generated in `qa-screenshots/` locally and intentionally
excluded from Git/ZIP. Representative screenshots were visually inspected:
360×800 home, 390×844 order, 768×1024 dashboard, 1024×768 dashboard orders
and 1440×900 home. The light chopped-firewood hero is visible, headline/body
text is bright white/cream, buttons are high contrast, mobile bottom
navigation is clear, tablet dashboard uses an icon rail, and desktop uses full
navigation/sidebar layout.

## Navigation/security interactions checked

- Mobile customer drawer opens and closes with Escape.
- Mobile order submit button is not covered by bottom navigation.
- Direct `/#/dashboard` before PIN does not open dashboard.
- Public home opens without PIN.
- Wrong demo PIN shows “Incorrect PIN”.
- Correct demo PIN opens dashboard.
- Lock button returns to PIN entry.
- Refresh after unlock does not keep dashboard unlocked.
- Dashboard mobile drawer opens/closes.
- Dashboard Orders navigation works from mobile bottom bar and tablet/desktop
  sidebar/rail.

## Limitations

- QA used demo mode because no Supabase project/credentials were provided.
  Production Auth, RLS, Edge Functions, realtime and PIN RPCs still need a
  live Supabase test after project setup.
- Android/iOS native projects were generated and synced, but this Linux VM has
  no Java/Android SDK or Xcode, so APK/AAB/IPA binaries and real-device push
  were not built/tested here.
- Store screenshots still need final capture on Android/iOS devices/emulators
  with production/demo data approved by the owner.
