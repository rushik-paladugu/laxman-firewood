# Laxman Firewood — Website + Android + iOS

One production codebase for:

- Responsive customer website and PWA, deployed by the owner on **Vercel**
- Android app through **Capacitor**
- iOS app through **Capacitor**
- One common **Supabase** backend/database for orders, customers, products,
  owner dashboard, realtime alerts, push-device registration and notification
  outbox

App name: **Laxman Firewood**  
App ID / bundle ID: **`in.laxmanfirewood.app`**

> Current status: production foundation is built and locally verified, but it
> is **not deployed or published**. Owner already has Vercel, GitHub and Supabase accounts;
> projects/repo still need setup. Google Play, Apple, Firebase/APNs and domain
> accounts still need owner setup. Without Supabase
> environment variables, the app runs in a clearly marked local demo mode.

## Business rules included

- Customer website opens first; owner dashboard is separate behind Supabase
  Auth email/password and an owner/admin/staff profile role.
- Homepage headline: “Dry firewood for your kitchen, delivered across
  Hyderabad”.
- Light user-supplied chopped-firewood hero photo with bright white/cream text.
- Products only: Neem, Babool, Mango.
- Prices negotiable and owner-editable; blank price means negotiable.
- Calling: 8919349920 and 9398061959.
- Production WhatsApp default: **9398061959 only**. The older Muse Space
  temporarily used 8919349920 for testing; production does not carry that over.
- Customer WhatsApp is a customer-to-business enquiry.
- Owner dashboard WhatsApp tools use the exact admin greeting:
  “Hi Sir/Madam, This is Laxman Firewood. How much is your requirement in
  kgs/quintal and what type of wood you need?”
- Approximate quantity ranges only: 1–100 kg, 100–200 kg, continuing to
  7900–8000 kg, final 8000–8500 kg.
- “Exact weight may vary. Final weight will be confirmed on the weighbridge.”
- No exact total is calculated from a range. Owner sets final agreed amount
  and optional actual weighbridge weight.
- Order heading is exactly “Your delivery address”.
- Tracking uses order code + mobile.
- Dashboard: overview, orders, deliveries, payments, customers/notes,
  wood/prices, notifications, settings, WhatsApp tools, realtime + 15-second
  polling alerts, bell/badge/banner/sound/browser notification/test.
- Public privacy, terms, support and data-deletion pages.

## Responsive UI

Mobile-first responsive layout for small Android phones, iPhones, tablets,
laptops and large desktops:

- Sticky customer header, desktop navigation, mobile drawer and bottom
  Home/Order/Track/WhatsApp/Call bar.
- Dashboard desktop sidebar, tablet icon rail, mobile drawer and bottom
  Dashboard/Orders/Deliveries/Payments/Customers/More navigation.
- Fluid grids, stacked mobile forms, two-column forms only where space permits,
  order/customer cards instead of squeezed tables, safe-area padding,
  44px-plus touch targets, visible focus, keyboard/Escape drawer handling,
  reduced-motion support and no intended horizontal scrolling.
- Android hardware-back handling and iOS safe-area handling are included.

## Local development

Requirements: Node.js 22+ and npm. Python 3 + Pillow only for regenerating
assets.

```bash
npm install
npm run dev
```

Open the local Vite URL. With no `.env`, demo mode is active and data stays in
that browser. Demo owner login accepts any email, a 4+ character password and demo PIN 1234;
this is only for preview/screenshots and must never be used for real orders.

Copy `.env.example` to `.env` for Supabase:

```bash
cp .env.example .env
```

Client-safe variables only:

```text
VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY
VITE_PUBLIC_SITE_URL
VITE_TURNSTILE_SITE_KEY   # optional
VITE_APP_VERSION
```

Never put `SUPABASE_SERVICE_ROLE_KEY`, database passwords, FCM private keys,
APNs `.p8` keys or SMS/WhatsApp provider secrets in `.env`, Vercel client
variables, Android or iOS.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run qa:responsive
```

Responsive QA uses Playwright/Chromium and checks customer home/order/track,
owner login and dashboard/orders at 360×800, 390×844, 768×1024, 1024×768 and
1440×900. See `docs/responsive-qa.md`.

## Supabase setup

Supabase is the common backend. Vercel hosts only the static web frontend;
there are no required Vercel serverless/edge functions, analytics, image
optimization, cron, KV/Postgres or team features, so the build can run on
Vercel Hobby for testing.

1. Create a Supabase project.
2. Run `supabase/migrations/202612230001_initial_schema.sql` in SQL Editor,
   or link the Supabase CLI and push migrations.
3. Create the owner user in Supabase Auth. Disable public sign-up.
4. Edit the email in `supabase/bootstrap-owner.sql` and run it.
5. Deploy Edge Functions:
   - `place-order`
   - `track-order`
   - `request-data-deletion`
   - `notify-new-order`
   - `owner-pin`
6. Set Edge Function secrets:
   - `ALLOWED_ORIGINS` — comma-separated Vercel production/preview/custom
     domain origins, for example
     `https://YOUR-PROJECT.vercel.app,https://laxmanfirewood.in`
   - `NOTIFY_WEBHOOK_SECRET` — long random value generated by the owner
   - Optional `TURNSTILE_SECRET_KEY`
   - Later, only when ready: FCM/APNs/MSG91 secrets
   Supabase provides `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to Edge
   Functions; do not copy the service-role key into the client.
7. In Supabase Auth URL Configuration:
   - Site URL: production Vercel/custom-domain URL
   - Redirect URLs: localhost, Vercel production, Vercel preview pattern,
     custom domain and `in.laxmanfirewood.app://**`
8. Add the project URL and anon/publishable key to Vercel and local `.env`.
9. Open Owner login, sign in, set the owner PIN, lock, unlock with PIN, and
   confirm refresh/direct dashboard link asks for PIN again.
10. Place a real test order, confirm it appears in the dashboard, update it,
   and track it as a customer before launch.

Detailed steps: `docs/deployment-vercel-supabase.md`.

### Supabase free-tier note

Supabase free tier is suitable for setup/testing and a small start, but free
projects can pause after inactivity and have database, bandwidth, auth,
realtime and function limits. Check current limits in the owner’s Supabase
account. Before depending on it for daily customer orders, plan to upgrade or
monitor usage closely so ordering does not stop unexpectedly.

## Vercel deployment — owner deploys

The user chose **Vercel free/Hobby** and will deploy themselves. No account was
created and nothing was deployed by this build.

Import settings:

| Setting | Value |
|---|---|
| Root Directory | `production-app` folder / repository root containing this README |
| Framework Preset | Vite |
| Install Command | `npm install` |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Node.js | 22.x |
| Production domain first | Free `*.vercel.app` subdomain |
| Custom domain | Optional later, for example `laxmanfirewood.in` |

Environment variables for Production and Preview:

```text
VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY
VITE_PUBLIC_SITE_URL
VITE_TURNSTILE_SITE_KEY
VITE_APP_VERSION
```

`vercel.json` contains SPA redirects/rewrites, cache headers and security
headers. Clean routes such as `/order`, `/track`, `/owner`, `/privacy`,
`/terms`, `/support` and `/delete-account` redirect to the matching hash route
so refresh/deep links work while Capacitor keeps the same routing.

### Important Vercel Hobby warning

Vercel Hobby is intended for personal/non-commercial use. Using it for a live
customer-order business may violate Vercel terms and the site could be
limited or disabled. Use Hobby for testing/preview. For commercial launch,
either move to Vercel Pro — researched at about **$20/month platform fee
including usage credit; confirm current pricing/terms in the account** — or
migrate the same static `dist` build to a host whose free tier allows
commercial use, such as Cloudflare Pages. The app is not locked to Vercel
because Supabase remains the backend.

Redeploy: push/import a new version or use Vercel Deployments → Redeploy.
Rollback: Vercel Deployments → previous successful deployment → Promote to
Production / rollback, then verify Supabase Auth/CORS URLs still match.

## Android

Native project is in `android/`.

```bash
npm run build
npx cap sync android
npx cap open android
```

In Android Studio:

1. Confirm application ID `in.laxmanfirewood.app`.
2. Add `android/app/google-services.json` from the owner’s Firebase project
   before testing push. It is intentionally absent.
3. Create/protect the upload keystore; never commit passwords.
4. Build a signed Android App Bundle (`.aab`) for Play Console.
5. Test on a real Android phone: order, track, call, WhatsApp, owner login,
   dashboard, back button, notifications and landscape/tablet layout.

This Linux VM has no Java/Android SDK, so no APK/AAB was built here.

## iOS

Native project is in `ios/`.

```bash
npm run build
npx cap sync ios
npx cap open ios
```

On a Mac with Xcode:

1. Select the owner’s Apple Developer team.
2. Confirm bundle ID `in.laxmanfirewood.app`.
3. Enable Push Notifications capability and confirm `App.entitlements`.
4. Create APNs key in Apple Developer and store it only as a Supabase secret.
5. Test on a real iPhone/iPad, then archive and upload to TestFlight/App Store
   Connect.

This Linux VM has no Xcode, so no iOS binary was built here.

## Owner PIN security

- Public customer ordering/tracking does not need a PIN.
- Owner must sign in with Supabase Auth and enter the correct PIN before the
  dashboard opens.
- PIN is stored only as a bcrypt hash in `owner_security`; the client never
  stores or checks the production PIN.
- Correct PIN creates a short-lived server unlock session. The unlock token is
  kept only in memory and sent as a header so RLS requires Auth + owner role +
  fresh PIN unlock for owner data/actions.
- Refresh, app restart, returning to the customer website, manual Lock and
  15 minutes without use lock the dashboard.
- Five wrong PIN attempts lock PIN entry for 15 minutes; Edge Function rate
  limits also apply.
- First-time setup: create owner Auth user, run `bootstrap-owner.sql`, sign in,
  set PIN. Change PIN in Dashboard → Settings → Owner PIN security.
- Forgot PIN: there is no in-app bypass. Verify owner identity, then a Supabase
  administrator deletes the owner row from `owner_security` and revokes unlock
  sessions; owner signs in and sets a new PIN. Never share PIN/password/secret
  keys in chat.
- Store reviewer: create a separate reviewer Auth user with owner role and a
  reviewer PIN; provide credentials only in Play/App Store review consoles.

## Push, SMS and WhatsApp alerts

Implemented now:

- Website/dashboard realtime + polling alerts.
- Android/iOS push permission and token registration plumbing.
- `push_devices` storage and `notification_outbox`.
- Server-side `notify-new-order` processor that keeps rows `setup_pending`
  until provider credentials/templates and adapters are activated/tested.

Not active yet:

- FCM sending for Android.
- APNs sending for iOS.
- Automatic SMS alerts.
- Automatic WhatsApp alerts.

The system never marks SMS/WhatsApp/push as sent without provider
confirmation. Manual owner-to-customer WhatsApp buttons work through
`wa.me` links and do not need a messaging provider.

## Project structure

```text
src/                 React website/PWA/dashboard shared UI
android/             Capacitor Android project
ios/                 Capacitor iOS project
supabase/migrations/ Database schema, seed, RLS, RPCs
supabase/functions/  Guest order/tracking/deletion/notification functions
public/              PWA manifest, service worker, icons, hero images
resources/           Icon/splash/hero source assets
store-assets/        App icon, feature graphic, splash preview
docs/                Deployment, store, privacy, QA and release docs
scripts/             Asset generation and responsive QA
vercel.json          Vercel Hobby-compatible static deployment config
```

## Assets

Regenerate icons, splash, hero sizes and store feature graphic:

```bash
npm run assets
```

Hero photo is user-supplied. See `docs/asset-sources.md`; confirm commercial
usage rights before store submission if asked.
