# Release Checklist

## Owner details/accounts needed

- [ ] Legal business name
- [ ] Business address for privacy/support/store listing
- [ ] Support email
- [ ] Confirm calling numbers: 8919349920, 9398061959
- [ ] Confirm production WhatsApp: 9398061959
- [ ] Confirm hero photo commercial-use rights
- [x] Supabase account exists; project still to create/configure
- [x] Vercel account exists for free testing deployment
- [x] GitHub account exists; private repo still to create
- [ ] Domain registrar account if buying `laxmanfirewood.in`
- [ ] Google Play Console developer account
- [ ] Apple Developer Program account
- [ ] Firebase project for Android push
- [ ] Mac/Xcode access for iOS build
- [ ] Android upload keystore created and backed up
- [ ] Reviewer demo owner account

## Backend

- [ ] Migration applied
- [ ] RLS verified with anon, customer guest functions and owner account
- [ ] Public sign-up disabled
- [ ] Owner profile role created
- [ ] Owner PIN set and tested: wrong PIN, correct PIN, lock, refresh, direct dashboard link, 15-minute auto-lock
- [ ] Edge Functions deployed
- [ ] `ALLOWED_ORIGINS` set to real Vercel/custom origins
- [ ] `NOTIFY_WEBHOOK_SECRET` set
- [ ] Auth Site URL/redirect URLs set
- [ ] Test order → dashboard alert → update → tracking
- [ ] Deletion request test
- [ ] Backup/export plan and Supabase plan limits checked

## Website/Vercel

- [ ] `npm run typecheck && npm run lint && npm test && npm run build`
- [ ] Vercel Root Directory/framework/install/build/output correct
- [ ] Production + Preview env vars added
- [ ] Free `*.vercel.app` deployment tested
- [ ] Hobby commercial-use warning understood; Pro or migration plan chosen
  before live business launch
- [ ] Custom domain/DNS/HTTPS if purchased
- [ ] Clean routes refresh correctly
- [ ] Hero photo light, text bright/readable at all viewports
- [ ] No demo banner in production
- [ ] Privacy/terms/support/delete pages have real details

## Android / Play Store

- [ ] `google-services.json` added from owner Firebase project
- [ ] Signed `.aab` built in Android Studio
- [ ] Real phone + tablet test
- [ ] Back button, call, WhatsApp, order, track, owner login, push token
- [ ] Play listing, icon, feature graphic, screenshots
- [ ] Data safety and privacy policy URL
- [ ] Closed testing completed if required for the account type
- [ ] Production review submitted

Known Google requirements discussed: Play developer registration is a $25
one-time fee; new personal accounts may need 12 testers opted in for 14
continuous days before production. Confirm current Play Console requirements.

## iOS / App Store

- [ ] Apple Developer membership active ($99/year discussed; confirm current)
- [ ] Bundle ID and Push capability configured
- [ ] APNs key created and stored only in Supabase secrets
- [ ] Xcode signing/team selected
- [ ] Real iPhone + iPad test
- [ ] TestFlight build tested
- [ ] App Store listing, screenshots, privacy labels, reviewer account/notes
- [ ] Submit for App Review

Apple risk: a thin website wrapper can be rejected. This app includes native
packaging, ordering/tracking, owner dashboard, push registration, call/WhatsApp
actions and offline PWA shell, but final approval is Apple’s decision. Keep
core functionality in the app and do not point the native app at a remote
website URL.

## Notifications

- [ ] Website alerts tested with dashboard open/background tab
- [ ] Browser notification permission/test
- [ ] FCM Android real-device send tested
- [ ] APNs iOS real-device send tested
- [ ] SMS provider/DLT/template only if owner approves cost
- [ ] WhatsApp provider/template only if owner approves cost
- [ ] Outbox shows sent only after provider confirmation

## Final business test

- [ ] Place order as restaurant customer
- [ ] Owner receives alert
- [ ] Owner WhatsApps customer with admin greeting
- [ ] Owner accepts order, sets final amount and weighbridge weight
- [ ] Mark out for delivery/delivered
- [ ] Record partial/full payment
- [ ] Customer tracks final status
- [ ] Repeat customer appears correctly
- [ ] Test order data cleaned or clearly marked
