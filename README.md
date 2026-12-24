# Care.IO - Baby Sitting & Elderly Care Service Platform

A full-stack caregiving booking platform built with Next.js 16 (App Router), MongoDB, NextAuth, and Nodemailer. Users can browse care services, book a service for a duration and location, track bookings, and cancel pending bookings.

## Features

- **Authentication**: credentials (email + password) and Google OAuth via NextAuth v4 JWT sessions.
- **Services**: service listing, featured services, and service detail pages backed by the `services` collection.
- **Booking**: authenticated users select a duration and a Division -> District -> City -> Area location. Duration, service existence, location validity, and price are all validated/recomputed on the server.
- **My Bookings**: users see only their own bookings (matched by `userId` or legacy `email`) and can soft-cancel bookings that are still `pending` (`status: "cancelled"` with `cancelledAt`).
- **Invoice email**: a booking saves first, then attempts to email an HTML invoice through Gmail SMTP. Email failure does not fail the booking; the action returns `emailSent: false` and the UI informs the user.
- **Newsletter**: subscriptions are validated, rate-limited, and stored in `newsletter_subscribers` (duplicate subscriptions are treated as success).
- **Error/loading states**: app-level error boundaries, route loading states, and friendly fallbacks when services fail to load.
- **SEO/accessibility**: database-backed pages render dynamically; animated headings include server-rendered accessible text and respect `prefers-reduced-motion`.

Not implemented: admin dashboards, service search, real-time updates, payment processing, booking confirmation/status update emails (only the invoice email is sent), and status transitions other than `pending -> cancelled`.

## Route Summary

| Route | Description | Access |
|---|---|---|
| `/` | Landing page: banner, about, services overview, featured services, testimonials, newsletter, FAQ. | Public |
| `/login` | Credentials/Google login. | Public (authenticated users redirect home) |
| `/signup` | Account registration. | Public (authenticated users redirect home) |
| `/services` | All services from the database. | Public |
| `/services/[id]` | Service details; invalid/missing IDs return 404. | Public |
| `/booking/[id]` | Booking form for a service; invalid/missing IDs return 404. | Authenticated (page + server action) |
| `/my_bookings` | Current user's bookings with view/cancel. | Authenticated (page + server actions) |

API routes:

| Route | Description |
|---|---|
| `/api/auth/[...nextauth]` | NextAuth handlers (credentials + Google). |
| `/api/newsletter` | `POST { email }` - validates and stores a newsletter subscription. |
| `/api/signup` | `POST` - legacy HTTP signup endpoint sharing the same validation/registration logic as the signup action. |

## Getting Started

### Prerequisites

- Node.js **>= 20.9** and npm
- MongoDB (Atlas or local) with a database name
- Google OAuth credentials (for Google login)
- Gmail account with an App Password (for invoice emails)

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` (Next.js also supports `.env`; scripts read `.env.local` first, then `.env`):

```bash
cp .env.example .env.local
```

Required variables:

```env
MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster.example.mongodb.net/?retryWrites=true&w=majority&appName=care-io
DB_NAME=careio
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=<output of: openssl rand -base64 32>
NEXT_PUBLIC_SITE_URL=http://localhost:3000
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-gmail-app-password
NEXT_PUBLIC_DEMO_EMAIL=demo@example.com
NEXT_PUBLIC_DEMO_PASSWORD=ChangeMe1
```

Notes:

- Generate strong credentials/password hashes if you actually use the demo button; `NEXT_PUBLIC_DEMO_*` values are public because they are bundled into client JavaScript. Never point them at a privileged account in production.
- `MONGODB_SERVER_SELECTION_TIMEOUT_MS` is optional (default `10000`).
- `NEXTAUTH_SECRET`, `EMAIL_USER`, `EMAIL_PASS`, and OAuth credentials are server-only. Email is best-effort, but configure it for invoices to be delivered.

### 3. Initialize MongoDB indexes

```bash
npm run db:init
```

This creates:

- unique index on `users.email`
- `orders`: `{ userId: 1, createdAt: -1 }` and `{ email: 1, createdAt: -1 }`
- `services`: `{ pricePerHour: -1 }`
- unique index on `newsletter_subscribers.email`

If the script reports duplicate values, normalize/deduplicate existing emails first (emails are stored lowercase) and rerun.

### 4. Add services

Collections are created automatically. There is no seed script; insert service documents into the `services` collection manually, for example with `mongosh`:

```js
db.services.insertMany([
  {
    service_name: "Baby Care",
    category: "Child Care",
    description: "Professional babysitting support at home.",
    pricePerHour: 250,
    image: "https://example.com/baby-care.jpg",
  },
]);
```

Required shape: `service_name`, `category`, `description`, `pricePerHour`, `image`.

### 5. Set up Google OAuth

In Google Cloud Console create an OAuth 2.0 Client ID (Web application) and add the authorized redirect URI:

```text
http://localhost:3000/api/auth/callback/google
```

For production add `https://<your-domain>/api/auth/callback/google` and set `NEXTAUTH_URL` / `NEXT_PUBLIC_SITE_URL` accordingly.

### 6. Set up Gmail SMTP

Enable 2-Step Verification on the Google account and create an App Password; use that as `EMAIL_PASS`.

### Run the app

```bash
npm run dev        # development server at http://localhost:3000
npm run lint       # ESLint
npm test           # Vitest unit tests
npm run build      # production build (no database needed at build time)
npm start          # start production server
```

Database-backed pages (`/` and `/services`) are rendered dynamically; `build` does not connect to MongoDB. Runtime database/email errors are handled with fallbacks and logged server-side.

## Security & Architecture Notes

- **Server actions authorize every request** in `src/actions/server/order.js` and `src/actions/server/auth.js`. Identity comes from the NextAuth JWT (`src/lib/session.js`); clients never supply `email`, `name`, or `price`.
- **Booking snapshots** store `userId`, session email/name, `serviceId`, server-fetched `service_name`, `duration`, server-computed `price`, location fields, `status`, and `createdAt`.
- **Auth helpers** live in `src/lib/auth.js` (not a `"use server"` module); password hashes are never returned to clients. Credentials/Google accounts without a password hash fail credentials login cleanly.
- **Rate limiting** (`src/lib/rateLimit.js`) is an in-memory fixed-window limiter intended for local/single-instance use. For serverless/multi-instance production, swap its storage for a shared store such as Upstash Redis while keeping the interface.
- **Validation** uses Zod schemas in `src/lib/validation.js`; pricing/ownership helpers are in `src/lib/booking.js`; location validation reads `public/data/locations.json` (`src/lib/locations.js`).
- **Serialization**: server actions return plain objects with `_id`, `serviceId`, and dates normalized to strings (`src/lib/serializers.js`).
- **Order statuses**: current implementation uses `pending` and `cancelled`. There is no admin workflow for `confirmed`/`completed` yet.

## Tech Stack

- **Framework**: Next.js 16.1 (App Router), React 19.2
- **Styling/UI**: Tailwind CSS v4 + DaisyUI 5, Radix Accordion, Lucide/React Icons
- **Animation**: GSAP, Motion, OGL particles (with reduced-motion/WebGL fallbacks)
- **Database**: MongoDB driver 7
- **Auth**: NextAuth 4 (JWT) + bcryptjs
- **Email**: Nodemailer
- **Validation/Tests**: Zod, Vitest, ESLint 9

## Author

- **A. K. M Samioul Islam** - [Samioul51](https://github.com/Samioul51)
