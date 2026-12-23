# Deployment: Netlify Website + Supabase Backend

Netlify hosts only the static Vite website build (`dist`). Supabase remains the
common backend for the website, Android app, iOS app, and owner dashboard.

## 1. Upload to GitHub

Upload the contents of the extracted `laxman-firewood` folder to
`rushik-paladugu/laxman-firewood`, including `netlify.toml`, `package.json`,
`src`, `public`, `android`, `ios`, and `supabase`.

## 2. Import into Netlify

1. Sign in to Netlify.
2. Choose **Add new project → Import an existing project**.
3. Connect GitHub and select `rushik-paladugu/laxman-firewood`.
4. Use these settings if Netlify does not detect them from `netlify.toml`:

   - Branch: `main`
   - Base directory: leave blank
   - Build command: `npm run build`
   - Publish directory: `dist`
   - Node version: `22`

## 3. Add Netlify environment variables

In **Site configuration → Environment variables**, add:

```text
VITE_SUPABASE_URL=https://slmtulymfhmmmjoteaym.supabase.co
VITE_SUPABASE_ANON_KEY=<Supabase publishable or anon key>
VITE_PUBLIC_SITE_URL=https://laxman-firewood.netlify.app
VITE_APP_VERSION=1.0.0
```

Only use the Supabase publishable/anon key in Netlify. Never add the Supabase
service-role key, database password, or other private secret as a `VITE_*`
variable.

After adding or changing environment variables, trigger a new Netlify deploy.

## 4. Configure Supabase for the Netlify URL

After Netlify gives the production URL, for example
`https://laxman-firewood.netlify.app`:

1. Supabase → **Authentication → URL Configuration**
   - Site URL: the Netlify production URL
   - Redirect URLs:
     - `https://laxman-firewood.netlify.app/**`
     - `http://localhost:5173/**`
     - `http://localhost:4173/**`
     - `in.laxmanfirewood.app://**`
2. Supabase → **Authentication → Providers → Email**
   - Keep email login enabled for the owner.
   - Disable public sign-up after creating the owner user.
3. Supabase → **Edge Functions → Secrets**
   - `ALLOWED_ORIGINS=https://laxman-firewood.netlify.app`
   - `NOTIFY_WEBHOOK_SECRET=<long random private value>`

## 5. Test

1. Open the Netlify URL on mobile and desktop.
2. Confirm the light firewood photo, bright text, navigation, call buttons, and
   WhatsApp button.
3. Place a test order with an approximate kg range.
4. Sign in as owner, enter the PIN, and confirm the new-order alert.
5. Accept the order, enter final amount and actual weighbridge weight, mark it
   delivered, and record payment.
6. Track the order as a customer using its order code and mobile number.
7. Refresh `/order`, `/track`, `/owner`, and `/dashboard` to confirm Netlify
   routing works.

## Free-plan note

Netlify's free plan can be used for a small commercial website within its
monthly credit limit. If the credit limit is reached, the site can pause until
the next cycle or until the plan is upgraded. Check current Netlify pricing and
limits before public launch.
