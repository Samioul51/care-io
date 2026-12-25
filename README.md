# Care.IO

Care.IO is a regional care marketplace built with Next.js App Router, React, MongoDB, and NextAuth. Customers can discover services, schedule care, pay through Stripe Checkout in test mode, manage their details, and follow booking updates. Caregivers apply for verification and manage availability. Operations staff review applications, assign providers, manage the service catalog, and handle booking issues.

## Current features

- **Accounts and roles:** credentials and Google sign-in; customer profile and saved covered locations; DB-backed `user`, `provider`, and `admin` authorization. Grant admin access only with the trusted setup script or a manual database operation.
- **Service discovery:** MongoDB-backed catalog, categories, service search, price filters, pagination, service details, verified caregiver summaries, and customer reviews.
- **Provider onboarding:** caregiver profiles, service and location coverage, weekly availability, blackout dates, private verification document uploads, and admin review.
- **Booking operations:** server-calculated prices, date and start-time selection in Bangladesh time, server-checked caregiver availability, provider assignment, conflict checks, lifecycle history, and provider status actions.
- **Payments:** Stripe-hosted Checkout in test mode; BDT-to-paisa conversion on the server; signed webhook verification; separate booking/payment states; idempotent webhook receipts; and receipt email after confirmed payment.
- **Customer support:** customers can report a paid booking issue. Operations can resume, complete, or close the booking with a resolution note. Closing a booking does not automatically issue a refund.
- **In-app updates:** booking and payment notifications are stored in MongoDB and shown in the customer booking area.
- **UI and accessibility:** responsive blue and white Care.IO branding with warm care-oriented accents, shared page patterns, loading and error states, reduced-motion support, and keyboard-friendly controls.

## Routes

| Route | Access | Purpose |
| --- | --- | --- |
| `/` | Public | Care.IO landing page and service discovery entry point |
| `/services` | Public | Search, filter, and browse the active service catalog |
| `/services/[id]` | Public | Service details, pricing, reviews, and verified provider summaries |
| `/booking/[id]` | Signed in | Select a care date, start time, duration, and covered location |
| `/booking/payment/success` | Signed in for payment details | Show webhook-confirmed payment status |
| `/booking/payment/cancel` | Public | Explain that a canceled Checkout did not confirm payment |
| `/my_bookings` | Signed in | Booking history, statuses, reviews, support reports, and updates |
| `/account` | Signed in | Update contact details and saved care locations |
| `/provider/apply` | Signed in | Apply to become a caregiver and upload private verification documents |
| `/provider` | Verified provider | Manage availability, blackout dates, and assigned bookings |
| `/admin` | Admin | Review providers, assign paid bookings, and handle support cases |
| `/admin/services` | Admin | Create, edit, and archive services |

API routes:

- `/api/auth/[...nextauth]` — credentials and Google authentication.
- `/api/signup` — validated signup endpoint.
- `/api/newsletter` — validated and rate-limited newsletter subscription.
- `/api/stripe/webhook` — raw-body signature verification and payment event processing.

## Setup

### Requirements

- Node.js 20.9 or later and npm
- MongoDB Atlas or a MongoDB deployment
- Google OAuth credentials if Google sign-in is enabled
- Stripe test-mode credentials for sandbox payments
- A private S3-compatible bucket for caregiver verification documents
- Gmail SMTP app password if booking receipt emails should be delivered

### Install and configure

```bash
npm install
cp .env.example .env.local
```

Set `MONGODB_URI`, `DB_NAME`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, and `NEXT_PUBLIC_SITE_URL`. Configure OAuth, email, Stripe, and object storage values for the features you plan to use. Keep secret values in server-only environment variables; do not add them to `NEXT_PUBLIC_*` variables.

### MongoDB indexes

```bash
npm run db:init
```

The initializer creates indexes for user email, service prices, orders by customer/provider and schedule, Stripe Checkout sessions, provider profiles, reviews, audit records, in-app notifications, and support cases. If the unique email indexes fail, normalize and deduplicate existing records before retrying.

### Private document bucket

The bucket must remain private with public access blocked. Care.IO signs short-lived PUT and GET URLs. Configure bucket CORS to allow the app origins, `PUT` requests, and the `Content-Type` and `x-amz-server-side-encryption` headers. Example for local development (add the exact production origin before deployment):

```json
[
  {
    "AllowedOrigins": ["http://localhost:3000"],
    "AllowedMethods": ["PUT", "GET", "HEAD"],
    "AllowedHeaders": ["content-type", "x-amz-server-side-encryption"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 300
  }
]
```

Provider document uploads are limited to PDF, JPEG, or PNG files up to 10 MB. The server checks the object type and size after upload. Only the document owner and an admin can request short-lived document URLs.

### Stripe test mode

1. Set `STRIPE_SECRET_KEY` to a Stripe test-mode secret.
2. Start the app and forward signed test events with the Stripe CLI:

   ```bash
   stripe listen --forward-to localhost:3000/api/stripe/webhook
   ```

3. Put the CLI `whsec_...` value in `STRIPE_WEBHOOK_SECRET` and restart the app.
4. Create a booking and pay with a Stripe test card from Stripe’s [testing guide](https://docs.stripe.com/testing).

The browser return page never marks payment as complete. Only a signature-verified webhook changes payment state. Prices are stored as whole Bangladeshi taka and converted to paisa for Stripe. This is a sandbox integration: Bangladesh is not listed as a supported Stripe account country, so a live launch requires an eligible merchant account and a reviewed payment/refund policy. See [Stripe country availability](https://stripe.com/global).

### Grant an admin role

Create the account first, then run this trusted operator command with the configured MongoDB environment:

```bash
npm run admin:grant -- operator@example.com
```

The command updates the existing account’s DB role. Admin access is checked against MongoDB in server pages and actions. A refreshed session should pick up role changes.

### Add services

Services can be added in `/admin/services` after an admin role is granted. They can also be inserted directly in MongoDB with this shape:

```js
db.services.insertOne({
  service_name: "Baby Care",
  category: "Child Care",
  description: "Professional babysitting support at home.",
  pricePerHour: 250,
  image: "https://example.com/baby-care.jpg",
  active: true
});
```

## Booking workflow

1. A customer chooses a service, location, start time, and duration. The server validates coverage, pricing, and current verified caregiver availability.
2. Care.IO creates an unpaid booking and a Stripe Checkout Session with an idempotency key.
3. A verified Stripe webhook updates payment state. A paid booking becomes `requested` for operations assignment; failed and expired payments do not enter assignment.
4. Admin selects a verified provider who covers the service, area, and time. Assignment uses a database reservation guard to prevent overlapping allocations.
5. The provider accepts, declines, starts, or completes the work. A decline releases the provider reservation and returns the booking to the assignment queue.
6. Customers may review a completed booking once or report a paid booking issue. Operations records a resolution note. Refunds are not automated.

Booking and payment status are separate. Typical booking states are `pending_payment`, `requested`, `accepted`, `in_progress`, `completed`, `disputed`, and `cancelled`; an unavailable provider can return a booking to `requested`. Payment states include `unpaid`, `processing`, `paid`, `failed`, and `expired`.

## Development

```bash
npm run dev
npm run lint
npm test
npm run build
npm start
```

`npm run build` uses webpack. Services and the landing page render dynamically and catch runtime database failures; a MongoDB connection is not required at build time.

## Architecture and operational limits

- Server actions derive identity from the NextAuth session and validate input with Zod. `requireRole()` reads the current DB role before granting privileged access.
- `src/lib/` contains database, auth, booking, scheduling, payment, and storage helpers. Collections are listed in `src/lib/dbConnect.js`.
- Provider documents and payment credentials are server-only. Provider files are private and accessed with signed URLs.
- Rate limiting currently uses in-memory storage. Replace it with a shared store before running multiple server instances.
- Notifications are persisted in MongoDB and shown in the app, but delivery does not yet use a durable worker queue or retry service.
- Stripe refunds, production payment configuration, customer-provider messaging, automated schedule changes, provider multi-region coverage editing, support SLAs, backups/restore drills, monitoring, and production runbooks remain follow-up work.
- Add browser-level workflows and authorization/concurrency tests before a production regional launch. CI currently runs the repository’s lint, unit tests, and build checks.

See [`docs/marketplace_scale_plan.md`](docs/marketplace_scale_plan.md) for the phased regional marketplace plan and remaining production-hardening work.
