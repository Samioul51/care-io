# AGENTS.md

## Stack & layout
- Next.js 16.1 App Router in plain JS/JSX (no TypeScript), React 19.2, Tailwind CSS v4 + DaisyUI 5 via `@tailwindcss/postcss` (no `tailwind.config`; theme/plugin live in `src/app/globals.css`). `reactCompiler: true` in `next.config.mjs`.
- Path alias `@/*` -> `src/*` (`jsconfig.json`). Code layout: `src/app/` routes + API handlers, `src/Components/` UI, `src/actions/server/` server actions, `src/lib/` DB/auth/email/validation/booking, `src/provider/`.
- Dynamic route `params` are async in Next 16: `const { id } = await params` (see `src/app/services/[id]/page.jsx`).

## Commands
- `npm run dev`, `npm run build`, `npm start`, `npm run lint` (ESLint 9 flat config, `next/core-web-vitals`). Single file: `npx eslint src/path/to/file`.
- `npm test` runs Vitest unit tests (`src/**/__tests__/**/*.test.js`); `vitest.config.mjs` aliases `@` -> `src`.
- `npm run db:init` runs `scripts/init-db.mjs` to create MongoDB indexes (reads `.env.local` then `.env`).
- Node >= 20.9. `node_modules` is not installed in fresh clones; run `npm install` first.
- CI (`.github/workflows/ci.yml`) runs install, lint, tests, and build on Linux with no database env.
- Baseline verification: `npm run lint`, `npm test`, `npm run build`.

## Data, auth & environments
- `src/lib/dbConnect.js` requires `MONGODB_URI` and `DB_NAME` (or `MONGODB_DB_NAME`), caches a connection promise on `globalThis`, and fails fast with a clear error. See `.env.example`. There is no hardcoded Atlas host and no legacy `USER_NAME`/`PASSWORD` fallback.
- Collections (`collections` in `dbConnect.js`): `users`, `services`, `orders`, `newsletter_subscribers`. Services are inserted manually (`service_name`, `category`, `description`, `pricePerHour`, `image`); there is no seed script.
- Indexes (`scripts/init-db.mjs`): unique `users.email`, `orders.{userId,createdAt}`, `orders.{email,createdAt}`, `services.{pricePerHour}`, unique `newsletter_subscribers.email`. Emails are normalized lowercase on signup/login/Google login.
- Auth is NextAuth v4 JWT (`src/lib/authOptions.js`, `src/app/api/auth/[...nextauth]/route.js`): Credentials + Google. Auth logic lives in `src/lib/auth.js` (plain module, bcryptjs cost 12, never returns password hashes); only `postUser` is a callable server action in `src/actions/server/auth.js`. `src/app/api/signup/route.js` shares `registerUser`.
- Session identity is derived server-side in `src/lib/session.js` (`getCurrentUser`/`requireUser` using `cookies()` + NextAuth `getToken`); JWT/session expose `user.id`, `user.email`, `user.role` (role is not an authorization boundary; no admin routes).
- Server actions in `src/actions/server/order.js` require a session: `postOrder(payload)` accepts only `{ serviceId, duration, division, district, city, area }` (Zod in `src/lib/validation.js`), validates the location against `public/data/locations.json` (`src/lib/locations.js`), fetches the service, computes price in `src/lib/booking.js`, inserts a `pending` order, then attempts the invoice email. Email failure is logged and returns `{ success: true, orderId, emailSent: false }`; it never fails the booking.
- `getOrders()` takes no arguments and queries by `userId` + legacy `email` fallback (`getOrderOwnershipFilter`). `cancelOrder(id)` validates the ObjectId, checks ownership (`isOrderOwner`), and only soft-cancels `pending` orders (`status: "cancelled"`, `cancelledAt`). There is no `deleteOrder` and no admin/status workflow (`confirmed`/`completed` are not implemented).
- Server action return values must be plain serializable data. Use `serializeOrder`/`serializeService` (`src/lib/serializers.js`) to stringify `ObjectId`s and ISO dates. `getSingleService(id)` validates ObjectIds and returns `null` for invalid/missing IDs; service/booking pages call `notFound()`.
- `src/lib/sendEmail.js` uses Gmail SMTP with timeouts; `src/lib/orderInvoice.js` escapes all interpolated HTML via `src/lib/escapeHtml.js`.
- Rate limiting (`src/lib/rateLimit.js`) is in-memory fixed-window (signup per IP, login per email + IP, newsletter per IP). Replace storage with a shared store for multi-instance/serverless production.
- `public/data/locations.json` entries have `region`, `district`, `city`, `covered_area`, `status`, coordinates (unused `flowchart` fields were removed). `BookingForm` filters by region + district + city; the server re-validates the full chain.

## Rendering, UI & conventions
- `/` and `/services` set `export const dynamic = "force-dynamic"`; the build does not require MongoDB. `Services`/`Featured` catch DB errors and render fallback messages. `src/app/error.jsx`, `global-error.jsx`, `not-found.jsx`, and route `loading.jsx` files exist.
- Route protection is in `src/proxy.js` (Next 16 `proxy`, not `middleware`): private `/booking/*`, `/my_bookings/*`; auth routes `/login`, `/signup` redirect authenticated users home. Page proxy does not protect server actions; every action still calls `requireUser()`.
- Component folders/files are PascalCase; App Router route files are lowercase. `components.json` aliases point at `@/Components` and `@/Components/ui`; keep imports capital-C (`@/Components/ui/accordion`). Note `src/Components/Loading/Loading.jsx` and `src/Components/animate-ui/primitives/animate/Slot.jsx` are committed with matching casing (verified with `git ls-files`); keep them so Linux/Vercel builds resolve.
- `TextType` renders server-visible text via an `sr-only` span plus an `aria-hidden` animated span, supports `as` for heading tags, respects `prefers-reduced-motion`, and pauses between sentences. `Particles` has a WebGL fallback, reduced-motion path, visibility/IntersectionObserver pause, and context/resource cleanup.
- Newsletter UI posts to `/api/newsletter`; service cards and `BookButton` use `next/link`; dynamic service images use `ServiceImage` with a local `/placeholder.svg` fallback. Metadata URLs come from `NEXT_PUBLIC_SITE_URL` (fallback `http://localhost:3000`).
- DaisyUI classes (`btn`, `modal`) and shadcn/Radix primitives are both in use.
