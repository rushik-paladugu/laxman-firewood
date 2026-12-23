# Privacy, Google Play Data Safety and Apple Privacy Drafts

These are preparation drafts, not legal advice. Owner must confirm legal name,
address, support email, retention period and provider list before submission.

## Data collected

| Data | Who | Purpose | Shared with |
|---|---|---|---|
| Shop/customer name | Customer | Order confirmation/delivery | Supabase/hosting providers |
| Mobile number | Customer | Contact, delivery, tracking, WhatsApp/call | Supabase; WhatsApp only when user taps/opens chat |
| Delivery address | Customer | Delivery | Supabase |
| Order items, approximate kg range, date/time, notes | Customer | Fulfilment | Supabase |
| Payment status/method, final amount, amount received | Owner/customer order | Billing/records | Supabase |
| Actual weighbridge weight | Owner | Final quantity/billing | Supabase |
| Owner email/password authentication | Owner | Secure dashboard login | Supabase Auth |
| Push token/device platform/app version | Owner device | New-order push alerts | Supabase; FCM/APNs when enabled |
| IP/security/rate-limit logs | Website/app visitors | Abuse prevention | Supabase/hosting logs |
| Deletion request name/mobile/email/details | Requester | Privacy request handling | Supabase |

No precise location, contacts, photos, microphone, camera, health, financial
account credentials or advertising ID are intentionally collected by the app.
Payment is agreed offline/by UPI/bank/cash; the app records status/amount but
does not process card payments.

## Google Play Data safety draft

- Data collected: Personal info (name, phone number, address), app activity
  (order interactions), device or other IDs (push token for owner), and
  financial info only in the limited sense of order amount/payment status if
  Play Console requires declaring it.
- Data shared: Service providers for hosting/database/auth/notifications.
  Confirm final provider list and whether Play considers each transfer
  “sharing” under current policy.
- Purpose: App functionality, account management for owner, customer support,
  fraud prevention/security.
- Encryption in transit: Yes, HTTPS/TLS.
- Data deletion: Yes, through in-app/website deletion request page and support
  contact. Some tax/legal records may be retained.
- Account creation: Customers do not create accounts. Owner account is created
  by the business administrator.
- Ads: No ads. No sale of personal data.

## Apple privacy labels draft

Likely categories to review in App Store Connect:

- Contact Info: name, phone number, physical address, email if supplied.
- User Content: order notes/support/deletion request details.
- Identifiers: device push token for owner notifications.
- Purchases/Financial Info: order amount/payment status if Apple requires it
  for offline orders.
- Diagnostics/usage only if hosting/function logs are linked to a user/device.

Purposes: App Functionality, Customer Support, Account Management, Security.
Tracking: No cross-app/website tracking for advertising. Confirm no analytics
SDK is added later without updating labels.

## Permissions

Android:

- Internet: backend ordering/dashboard.
- Post notifications: owner new-order alerts, requested only when enabling.
- No camera, microphone, contacts or location permission.

iOS:

- Notifications: owner new-order alerts, requested only when enabling.
- No camera, microphone, contacts or location permission.

Call/WhatsApp actions open external apps and do not require contacts access.

## Retention suggestion to confirm

- Customer/order records: keep while customer relationship is active and for
  tax/dispute period chosen by owner/accountant.
- Deletion requests: keep proof of handling for a limited period.
- Rate-limit/security logs: short retention, then delete/aggregate.
- Push tokens: delete/deactivate when owner logs out, uninstalls or token
  becomes invalid.

## Public pages included

- `/#/privacy`
- `/#/terms`
- `/#/support`
- `/#/delete-account`

Before launch, replace legal name/address/support email placeholders in owner
Settings and verify the pages on the production domain.
