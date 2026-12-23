# Store Listing Drafts

Replace bracketed placeholders only with owner-confirmed legal/support details.
Do not submit until privacy/support URLs are live on the production domain.

## App identity

- App name: **Laxman Firewood**
- Android application ID: `in.laxmanfirewood.app`
- iOS bundle ID: `in.laxmanfirewood.app`
- Category suggestion: Business / Food & Drink
- Service area: Hyderabad, India
- Support email: `[OWNER SUPPORT EMAIL]`
- Support phone: 8919349920 / 9398061959
- Privacy policy URL: `https://[DOMAIN]/#/privacy` or clean redirect
  `https://[DOMAIN]/privacy`
- Support URL: `https://[DOMAIN]/support`
- Data deletion URL: `https://[DOMAIN]/delete-account`

## Google Play short description

Order dry neem, babool & mango firewood for Hyderabad kitchens.

## Google Play full description

Laxman Firewood helps restaurants, bakeries, hostels, sweet shops and other
commercial kitchens order dry firewood across Hyderabad.

Choose neem, babool or mango wood and select an approximate quantity range in
kg. Exact weight may vary, and final weight is confirmed on the weighbridge.
Prices are negotiable and confirmed with you before delivery.

With the app you can:

- View neem, babool and mango firewood
- Place an order with delivery address, date and time
- Track your order using order code and mobile number
- Call or WhatsApp Laxman Firewood
- Request repeat delivery for your kitchen
- Owner dashboard for order, delivery, payment and customer management

Delivery is available across Hyderabad, subject to confirmation and
availability.

## Apple subtitle

Firewood delivery Hyderabad

## Apple promotional text

Order dry neem, babool and mango firewood for your Hyderabad kitchen.
Approximate kg ranges, negotiable prices and weighbridge-confirmed final
weight.

## Apple description

Use the Google Play full description, replacing “app” wording where needed.
Mention that customers do not need an account to order and owner dashboard
access is restricted to the business owner.

## Keywords

firewood, Hyderabad, neem wood, babool wood, mango wood, restaurant supply,
bakery, hostel, sweet shop, kitchen fuel, wood delivery

## Screenshot plan

Capture real screenshots from the production build with demo/test data clearly
removed or replaced by owner-approved sample data:

1. Home hero with light firewood photo, headline, Order/WhatsApp/Call.
2. Wood types: Neem/Babool/Mango, negotiable price.
3. Order form with approximate kg range and weighbridge note.
4. Order confirmation with order code.
5. Track order status.
6. Owner dashboard overview with new orders/deliveries/payments.
7. Owner order detail with final amount and weighbridge weight.
8. Tablet dashboard/orders layout.

Required sizes must be checked in Play Console/App Store Connect at submission
time. Do not use screenshots with real customer mobile numbers or addresses.

## Reviewer notes draft

```text
Laxman Firewood is a Hyderabad firewood ordering app for commercial kitchens.
Customers can order as guests without creating an account. Quantity is an
approximate kg range; final weight is confirmed on a weighbridge and price is
negotiable/confirmed by the owner.

Owner dashboard is restricted to the business owner. Demo reviewer account:
Email: [CREATE REVIEWER OWNER EMAIL]
Password: [PROVIDE ONLY IN STORE REVIEW CONSOLE, NEVER IN GIT]

To test customer flow: Home -> Order Wood -> select Neem approx. 100-200 kg ->
enter test shop/mobile/address -> Place order -> copy order code -> Track.
To test owner flow: Owner login -> Dashboard -> Orders -> open order -> update
status/final amount/weighbridge weight.

Call and WhatsApp buttons open the device dialer/WhatsApp. Push notifications
are for owner new-order alerts and require owner sign-in plus notification
permission. SMS/WhatsApp automatic alerts are not enabled in this version.
```

Create a separate reviewer account with owner role and test data; disable or
rotate it after review if needed.

## Assets prepared

- `store-assets/app-icon-1024.png`
- `store-assets/google-play-feature-graphic-1024x500.png`
- `store-assets/splash-preview.png`
- `resources/icon.png`
- `resources/splash.png`
- Responsive hero images in `public/assets/`

Final store screenshots still need capture from Android/iOS devices or
emulators after Supabase/demo data is finalized.
