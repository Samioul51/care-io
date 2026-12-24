# Care.IO — Implementation Plan (from `docs/code_review.md`)

**Status:** Draft implementation plan
**Source of findings:** `docs/code_review.md` (C1–C5, H1–H7, M1–M12, L1–L10)
**Target:** Harden security/data integrity first, then runtime/deploy reliability, then UX/performance/a11y, then docs/CI.

---

## 1. Guiding decisions

Assumed defaults unless the team decides otherwise:

1. **Keep JS/JSX (no TypeScript migration in this plan).** Add runtime validation with `zod` (new dependency) and focused unit tests.
2. **Keep NextAuth v4 for now.** Verify session access inside server actions early (`getServerSession(authOptions)`). If Next 16 async `cookies()`/`headers()` breaks it, implement a `getToken`-based session helper or scope an Auth.js v5 migration separately.
3. **MongoDB via `MONGODB_URI`** (preferred) with `DB_NAME`; keep temporary backward-compatible fallback for `USER_NAME`/`PASSWORD` during transition, then remove hardcoded cluster host.
4. **Soft-cancel bookings** (`status: "cancelled"`) instead of deleting records, preserving invoices/history.
5. **Booking ownership key:** store `userId` on new orders; support legacy email fallback (`order.userId === user.id || order.email === user.email`) until backfilled.
6. **Email delivery is best-effort:** booking succeeds even if SMTP fails; return `emailSent` status.
7. **Newsletter decision needed:** implement real subscription endpoint/store or remove/relabel the section. Plan below assumes implementation if kept.
8. **Rate limiting decision needed:** in-memory is insufficient on serverless; plan proposes a small rate-limit interface with in-memory dev fallback and optional Redis/Upstash adapter for production.
9. **Test stack:** Vitest for unit tests of pure validation/pricing/serializers; optional Playwright e2e later. Add GitHub Actions CI.

---

## 2. PR / workstream breakdown

| PR | Workstream | Findings covered |
|---|---|---|
| PR-1 | Foundation: env, DB, validation, session helper | H7, M1, M2 (indexes), partial C3/C1 prerequisites |
| PR-2 | Auth hardening | C3, H2, M2 (email norm/races), M3, M4, L4, L5 |
| PR-3 | Orders/bookings security & correctness | C1, C2, C4, H1, H3, H4, H6, M5, M6, M11 |
| PR-4 | Runtime, build, deploy & casing | C5, H5, M10, M12 |
| PR-5 | UX, features, performance, accessibility | M7, M8, M9, L1, L2, L3, L6, L7, L8 |
| PR-6 | Docs, CI, tests, housekeeping | L9, L10, plus tests/CI for PR-1–5 |

**Ordering:** PR-1 → PR-2 → PR-3 → PR-4 → PR-5 → PR-6.
PR-3 can start in parallel with PR-2 after PR-1 (session helper + validation schemas exist), but keep auth split in PR-2 separate from order changes.

---

## 3. PR-1 — Foundation: env, DB connection, validation, session helper

### Files
- `src/lib/dbConnect.js`
- `src/lib/validation.js` (new)
- `src/lib/session.js` (new)
- `.env.example` (new)
- `README.md` (environment section; coordinate final README pass in PR-6)
- `package.json` / `package-lock.json` (add `zod`; add `engines.node >= 20.9` optional here)
- `scripts/init-db.mjs` (new index/seed helper or documented script)

### Tasks

1. **Environment contract (`H7`)**
   - Update `dbConnect.js` to use `MONGODB_URI` and `DB_NAME` (or parse DB from URI). Remove hardcoded Atlas host.
   - Fail fast with a clear thrown error if required env is missing or malformed.
   - During transition optionally fall back to `USER_NAME`/`PASSWORD` to avoid breaking existing local `.env`, then remove fallback in a follow-up.
   - Add `.env.example` listing all required vars:
     `MONGODB_URI`, `DB_NAME`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `EMAIL_USER`, `EMAIL_PASS`, `NEXT_PUBLIC_DEMO_EMAIL`, `NEXT_PUBLIC_DEMO_PASSWORD` (note demo vars are public/bundled).
   - Update README setup steps (replace `MONGODB_URI` example mismatch; remove deprecated Google+ API wording).

2. **Reliable Mongo connection (`M1`)**
   - Implement cached client/promise pattern suitable for Next dev HMR and serverless.
   - Do not log `"MongoDB Connected"` before an actual connection/ping.
   - Do not swallow errors and return `undefined`; let errors propagate with context (`throw new Error(...)`).
   - Set reasonable `serverSelectionTimeoutMS` (e.g. 5000–10000) and other options.
   - Ensure `dbName` missing does not silently fall back to Mongo's default `test`.

3. **Indexes (`M2`)**
   - Add script/migration that creates:
     - `users`: unique index on normalized `email`
     - `orders`: `{ userId: 1, createdAt: -1 }`, `{ email: 1, createdAt: -1 }`
     - `services`: `{ pricePerHour: -1 }`
   - Document running it in README/AGENTS; optionally call idempotent `createIndexes` at startup behind a guarded once-per-process helper.

4. **Validation module**
   - Add `src/lib/validation.js` with zod schemas/helpers:
     - `signupSchema`: normalized/valid email, required trimmed fields, password policy (min 6–8 with upper/lower/digit per product decision), length limits.
     - `loginSchema`.
     - `bookingSchema`: `serviceId` valid 24-hex, `duration` integer min 1 max bound, location fields non-empty referenced strings.
     - `objectIdSchema` helper.
   - Keep schemas server-side; client can reuse only for UX but server remains authoritative.

5. **Session helper**
   - Create `src/lib/session.js`:
     - `getCurrentUser()` returns `{ id, email, name, role }` or `null`.
     - `requireUser()` throws a controlled `UnauthorizedError` or returns null handled by callers.
   - Verify compatibility with NextAuth v4 on Next 16 in a small server action test before PR-3 depends on it.
   - Fallback path if `getServerSession` fails: read cookies with `await cookies()` and use `getToken({ req, secret: process.env.NEXTAUTH_SECRET })`, then fetch minimal user info if needed.

### Acceptance criteria
- App starts with only documented env vars; missing env gives clear error.
- DB connection errors are logged once and surfaced (no `Cannot read properties of undefined`).
- Unique email index enforced in DB; duplicate insert raises E11000 and is handled by callers.
- Session helper works in a server action and returns only server-derived identity.

---

## 4. PR-2 — Auth hardening

### Files
- `src/lib/auth.js` (new — **no** `"use server"`)
- `src/actions/server/auth.js`
- `src/lib/authOptions.js`
- `src/app/api/signup/route.js`
- `src/Components/Signup/Signup.jsx`
- `src/Components/Login/Login.jsx`

### Tasks

1. **Move auth logic out of server action module (`C3`)**
   - Implement in `src/lib/auth.js`:
     - `registerUser(payload)`: schema validation, email `.trim().toLowerCase()`, duplicate check + unique-index error handling, bcrypt hash, insert with `provider: "credentials"`, `role: "user"`, `createdAt`.
     - `authenticateUser({ email, password })`: normalized email lookup; **guard missing password hash** (`if (!user?.password) return null;`) for Google-only accounts (`H2`); bcrypt compare; return minimal safe user `{ id: String(user._id), email, name, role, image }`. Never return raw doc/hash.
   - `src/actions/server/auth.js`: keep `"use server"` only for actual callable action (`postUser`/`signUp`); delegate to `registerUser`; return `{ success, insertedId? }` or `{ success: false, error }`, never user docs/hashes. Remove `export const loginUser`.
   - `authOptions.js`: import `authenticateUser` from `@/lib/auth`; `authorize` returns safe user. Add `token.id = user.id` and expose `session.user.id`/role/email in callbacks; remove redundant second `dbConnect` call in Google `signIn`.

2. **Password hashing & DoS (`M3`)**
   - Lower bcrypt cost from 14 to 12 (or use native bcrypt/argon2 async worker; benchmark). Keep server-side password policy validation.
   - Add constant-time-ish dummy compare for unknown emails to reduce enumeration timing.
   - Implement rate limiting on signup/login (helper interface + in-memory dev adapter; document production Redis/Upstash adapter). Apply per IP and per email.

3. **Google OAuth & roles (`M4`)**
   - Normalize Google email before lookup/insert; store `emailVerified`/provider as appropriate.
   - Verify Google `email_verified` before auto-linking existing credentials account (or require explicit linking).
   - Add `id` to JWT/session for ownership checks (supports PR-3/M11).
   - Document that `role` is not an authorization boundary until admin routes exist; add helper `requireRole` if/when needed.

4. **API signup route (`L4`)**
   - Have `src/app/api/signup/route.js` call `registerUser` directly with proper HTTP statuses (`400` validation, `409` duplicate, `201` success, `500` unexpected). Either mark as legacy compatibility endpoint or remove if unused; ensure no duplicate divergent logic.

5. **Auth UI error handling (`L5`)**
   - `Signup.jsx`: wrap action in try/catch/finally, reset loading, show server validation/duplicate errors, keep client regex only as UX.
   - `Login.jsx`: handle thrown errors and `res.error`, remove dead unused `error` state or use it, reset loading finally. Demo credentials: show feedback if env vars missing; document public demo-credential caveat.
   - Optional: pass callbackUrl through login→signup links preserving query.

### Acceptance criteria
- No server action or API route returns password hashes or full user documents.
- Credentials login against Google-only account returns null/failure (no 500).
- Duplicate/concurrent signup cannot create duplicates; normalized emails (`User@X.com` == `user@x.com`) behave consistently.
- Session includes `user.id` and `user.role`; Google login/signup still works.
- Auth actions rate-limited and server-validated.

---

## 5. PR-3 — Orders/bookings security & correctness

### Files
- `src/actions/server/order.js`
- `src/actions/server/service.js`
- `src/lib/serializers.js` (new, or inline helpers)
- `src/lib/orderInvoice.js`
- `src/lib/sendEmail.js`
- `src/Components/BookingForm/BookingForm.jsx`
- `src/app/booking/[id]/page.jsx`
- `src/app/services/[id]/page.jsx`
- `src/app/my_bookings/page.jsx`

### Tasks

1. **Authorization & identity (`C1`, `H1`, `M11`)**
   - `postOrder(payload)`:
     - `requireUser()`.
     - Accept only `{ serviceId, duration, division, district, city, area }` via `bookingSchema`.
     - Fetch service by ObjectId server-side; reject missing/invalid.
     - Validate location values against `public/data/locations.json` hierarchy (region/district/city/covered_area).
     - Compute `price = duration * service.pricePerHour` server-side.
     - Build order explicitly: `{ userId, name, email, serviceId, service_name, duration, price, division, district, city, area, status: "pending", createdAt: new Date() }`.
   - `getOrders()`:
     - Remove email parameter; `requireUser()`.
     - Query `{ $or: [{ userId: user.id }, { email: user.email }] }` (legacy fallback).
     - Return serialized orders.
   - `deleteOrder(id)` / `cancelOrder(id)`:
     - `requireUser()`, validate ObjectId.
     - Fetch order, verify ownership via `userId`/session email.
     - Allow only `status === "pending"` to cancel.
     - Soft-cancel: `updateOne({ _id, ... }, { $set: { status: "cancelled", cancelledAt: new Date() } })`; return `{ success: true, cancelledId: id }`.
     - Return failure for missing/unauthorized/invalid-state without leaking other users' data.

2. **Serialization (`C4`)**
   - Add `serializeOrder(order)` returning plain object with `_id: String(order._id)`, `createdAt` ISO string, other ObjectId fields stringified.
   - Apply to `getOrders`; return `orderId: String(res.insertedId)` from `postOrder`; audit `service.js` actions for any raw ObjectId returns (convert `_id` for list results too for future client use).
   - Update `my_bookings` to rely on string IDs.

3. **Email safety & resilience (`H4`)**
   - HTML-escape all interpolated values in `orderInvoiceTemplate` (`escapeHtml` helper).
   - Recipient from server-derived order/session, never arbitrary payload.
   - Wrap `sendEmail` in `try/catch` in `postOrder`; log failure with order ID; return `{ success: true, orderId, emailSent: false }`. Configure Nodemailer timeouts (`connectionTimeout`, `greetingTimeout`, `socketTimeout`).
   - Update `BookingForm` UI to handle `emailSent === false` gracefully (success toast + optional warning).
   - Consider removing/validating `orderInvoice` reliance on driver-mutated `_id` by using explicit `insertedId` when building template.

4. **Validation/404s (`H6`, `H3`)**
   - `getSingleService(id)`: validate ObjectId (`ObjectId.isValid`), return `null` when not found (not `{}`).
   - `services/[id]/page.jsx`: `if (!service) notFound();`; fix metadata not-found title double suffix; provide valid fallback image or remove broken `/placeholder.png`.
   - `booking/[id]/page.jsx`: `if (!service) notFound();`.
   - Ensure `getServices`/`getFeaturedServices` handle DB errors or let phase-4 error boundary catch; optionally return empty list with logged error.

5. **BookingForm (`M5`, `H3`)**
   - Add `required` to duration and location selects.
   - Treat empty/invalid duration as error (no `0` price).
   - Submit only new payload with `serviceId`.
   - Check `res.success` before success toast/navigation; reset loading in finally; consider redirect to `/my_bookings` or booking confirmation.
   - Fix city filtering to key by region+district+city (future-proof duplicate city names).
   - Keep price preview derived from `service.pricePerHour`; handle missing service via page 404.

6. **MyBookings (`M6`)**
   - Call `getOrders()` with no args.
   - Handle session loading/unauth explicitly so spinner resolves; add error state distinct from empty state; guard missing `status`.
   - Update cancel handler for soft-cancel response: update row status in state rather than removing; only show Cancel for `pending`.
   - Handle string `_id` consistently; add response guard for missing modal elements/focus basics.

### Acceptance criteria
- Unauthenticated/tampered calls cannot read/create/cancel other users' orders; price cannot be tampered.
- Invalid booking input rejected server-side; booking form surfaces errors.
- All action return values are plain serializable objects (no ObjectId console errors).
- No HTML injection/arbitrary recipient in emails; SMTP failure does not fail booking or create duplicates on retry.
- Missing/invalid service/booking routes render 404; cancel changes status and preserves history.

---

## 6. PR-4 — Runtime, build, deploy & casing

### Files
- `src/Components/Loading/loading.jsx` → `Loading.jsx`
- `src/Components/animate-ui/primitives/animate/slot.jsx` → `Slot.jsx`
- `components.json`
- `src/app/page.jsx`, `src/app/services/page.jsx`
- `src/app/error.jsx`, `src/app/global-error.jsx` (new), route `loading.jsx` files as needed
- `next.config.mjs` (optional security headers / image config if adopting next/image)

### Tasks

1. **Case-sensitive file names (`C5`)**
   - Force git renames with two-step `git mv` (temp name then final case) for `loading.jsx` → `Loading.jsx` and `slot.jsx` → `Slot.jsx`.
   - Verify `git ls-files` matches all imports exactly (`@/Components/Loading/Loading`, `@/Components/animate-ui/primitives/animate/Slot`).
   - Test in Linux/Vercel preview or case-sensitive checkout; add CI check if practical (`git ls-files` grep or build on Linux runner).

2. **`components.json` casing (`M12`)**
   - Align aliases with actual directory (`@/Components`, `@/Components/ui`) or rename directory consistently; prevent shadcn CLI generating mismatched imports.

3. **DB-backed page rendering strategy (`H5`)**
   - For `/` and `/services`, choose explicit strategy in pages/components:
     - Option A: `export const dynamic = "force-dynamic"` — always fresh, no DB at build.
     - Option B: `export const revalidate = 60` (ISR) — allow static-ish with periodic updates; build still needs DB unless fallback.
   - Wrap DB calls in try/catch and render friendly fallback/empty state if DB unavailable, rather than crashing build/page.
   - Document strategy and ensure README/build instructions match.

4. **Error/loading boundaries (`M10`)**
   - Add `src/app/error.jsx` (client error boundary with retry) and `global-error.jsx`; add route-level `loading.jsx` for `/services`, `/services/[id]`, `/booking/[id]`, `/my_bookings` where useful.
   - Ensure server data helpers have consistent error handling/logging.

5. **Optional hardening**
   - Add standard security headers in `next.config.mjs` (X-Content-Type-Options, Referrer-Policy, X-Frame-Options/CSP as feasible) — track separately if CSP requires external image/script audit.

### Acceptance criteria
- Fresh Linux clone/Vercel build resolves all imports.
- Build can complete without DB connectivity for dynamic routes (or documented build env requirement if ISR chosen).
- Service data updates reflect per chosen caching strategy.
- DB outage shows fallback/error UI instead of white 500 page.

---

## 7. PR-5 — UX, features, performance, accessibility

### Files
- `src/Components/Home/Newsletter/Newsletter.jsx`
- `src/Components/Home/Services/Services.jsx`
- `src/Components/Home/Banner/Banner.jsx`
- `src/Components/layout/Footer/Footer.jsx`
- `src/Components/layout/Navbar/Navbar.jsx`
- `src/Components/TextType.jsx`
- `src/Components/SplitText.jsx` (if SSR/a11y adjustments needed)
- `src/Components/Particles.jsx`
- `src/hooks/use-motion-value-state.jsx`
- `src/Components/animate-ui/primitives/animate/scroll-progress.jsx`
- `src/Components/animate-ui/primitives/animate/Slot.jsx`
- `src/Components/Home/Testimonials/Testimonials.jsx`, `Review/Review.jsx`
- `src/Components/Home/About/About.jsx`
- `src/Components/BookingForm/BookingForm.jsx` (labels/ids)
- `src/Components/Login/Login.jsx`, `Signup.jsx`
- `src/app/layout.jsx`, `src/app/globals.css`
- `public/` assets

### Tasks

1. **Fake/dead UI (`M7`)**
   - Newsletter: choose implement or remove.
     - If implement: add `newsletter_subscribers` collection + unique email index, `src/app/api/newsletter/route.js` (or server action) with zod validation + rate limiting, store email, UI loading/success/error real states, don't claim "check inbox" without sending.
     - If remove: delete section or relabel as non-functional demo; update README.
   - Home Services cards: replace `motion.button` no-op with `<Link href="/services">` or real service links; remove conflicting hardcoded prices or make them clear static category labels backed by data.
   - Footer: replace `href="#"` with real routes/anchors or remove unavailable items; add accessible names to social links.
   - Banner CTA: use `<Link href="/services">` instead of button + router.push.

2. **Animated text SSR/a11y & pause bug (`M8`, `L1`)**
   - Render accessible full text (sr-only or `aria-label`) while animating visual span; ensure headings exist in SSR HTML for SEO.
   - Respect `prefers-reduced-motion` (skip typing/splitting or render final state).
   - Fix `pauseDuration` no-op (`setTimeout(() => {}, ...)`): implement actual delay before next sentence, cleanup timers properly.
   - Review `SplitText` SSR/no-JS fallback and reduced motion.

3. **Performance / WebGL / motion (`M9`, `L3`)**
   - `Particles`: wrap Renderer creation in try/catch with CSS/static fallback; respect `prefers-reduced-motion`; pause rAF when offscreen/hidden (IntersectionObserver + `visibilitychange`); dispose WebGL resources/release context on unmount; handle dpr cap (e.g. `Math.min(devicePixelRatio, 2)`); memoize particle config props or split draw config from static options.
   - `useMotionValueState`: stabilize subscribe callback with `useCallback` dependent on `motionValue`.
   - `ScrollProgress`: avoid re-rendering React every scroll frame if possible (use `motion.div` style with MotionValue) or at least stabilize hook.
   - Evaluate consolidating `gsap` + `motion` + `styled-components` usage; at minimum lazy-load heavy banner/particles or SplitText if it meaningfully reduces initial JS. Convert Testimonials `styled-components` to Tailwind/CSS module if straightforward to drop dependency/SSR risk; make carousel width responsive (`min(400px, 100vw)`).
   - Replace raw `<img>` in `ServiceCard`/service detail with `next/image` + `remotePatterns`/validation or at least explicit dimensions, lazy loading, error fallback (coordinate with `H6` placeholder fix).

4. **Component bugs (`L2`)**
   - `Slot`: check `React.isValidElement(children)` before accessing `.type`; avoid hooks order issues.
   - `Navbar` (`L6`): close mobile menu on link click; handle `useSession` loading without auth-link flash; add `aria-expanded`, `aria-label`, dialog labels; optionally refactor duplicated desktop/mobile nav.

5. **Accessibility/visual polish (`L7`, `L8`)**
   - Associate labels with inputs (`htmlFor`/`id`) across BookingForm, Login, Signup; add dialog `aria-labelledby`/focus management.
   - Fix contrast: Banner heading dark text on blue; Newsletter white/60 text; About `text-[8px]` and competing `text-2xl` classes; define readable responsive typography.
   - Add missing assets or remove references: `/placeholder.png`, `/apple-touch-icon.png`; delete unused scaffold SVGs or reference in docs; replace placeholder `locations.json` flowchart URLs with real data or remove unused fields.
   - Ensure keyboard-usable hover-only elements and visible focus states.

### Acceptance criteria
- No dead/fake interactive controls or misleading success claims remain (or features genuinely implemented).
- Headings/content visible in SSR HTML and accessible to screen readers; reduced-motion path works.
- Particles don't crash unsupported browsers, don't run offscreen/hidden, don't leak contexts.
- Lighthouse/a11y smoke review shows no glaring contrast/label issues; no missing static asset 404s (except intentional externals).

---

## 8. PR-6 — Docs, CI, tests, housekeeping

### Files
- `README.md`
- `AGENTS.md` (commit; update env/commands as needed)
- `.github/workflows/ci.yml` (new)
- `package.json` (scripts, engines, maybe Vitest)
- Tests: `src/lib/__tests__/*.test.js` (new)
- `src/app/api/signup/route.js` cleanup (if deferred from PR-2)
- Remove unused scaffold assets / rename conventions as decided

### Tasks

1. **Tests & CI (`L10`)**
   - Add Vitest + `npm test` script. Unit tests:
     - validation schemas (signup password/email, booking duration/location/object id)
     - price computation (duration × pricePerHour, reject invalid)
     - order serialization (ObjectId → string, dates ISO)
     - email HTML escaping
     - permission helpers (ownership/status rules) if extracted as pure functions
   - Add GitHub Actions workflow: `npm ci`, `npm run lint`, `npm test`, `npm run build` (ensure env/secrets safe after H5 dynamic fix; use dummy/CI DB or build without DB).
   - Optional manual/e2e smoke checklist in `docs/` or README.

2. **Documentation drift (`L9`)**
   - Update README:
     - Actual env vars + `.env.example` reference (no `MONGODB_URI` mismatch).
     - Remove/qualify unimplemented features: real-time updates, status workflow (unless implemented), search, newsletter, confirmation/status emails.
     - Document manual service seeding (`service_name`, `category`, `description`, `pricePerHour`, `image`), index setup script, DB collections/fields.
     - Route table incl. auth protection and API routes.
     - Setup order (`npm install`, env, indexes, `npm run dev`), test/lint commands, Node version.
   - Replace hardcoded production canonical/OG URL in `layout.jsx` metadata with env-driven site URL (`NEXT_PUBLIC_SITE_URL` fallback) and fix branding typos (`Care.xyz`).
   - Update `AGENTS.md` with verified final commands/env/auth notes and ensure committed.

3. **Housekeeping (`L10`, `M7`, `L8`)**
   - Add `engines.node >= 20.9`; review dependency placement (`daisyui` dev-only if build-time plugin); run `npm audit` and document/address major findings if available.
   - Standardize data names/order status enum constants (`USER_ROLES`, `ORDER_STATUSES`) in one module.
   - Remove unused scaffold `public/*.svg` or document; remove dead `src/app/api/signup/route.js` if redundant; clean `TextType` unused props/comments.
   - Decide whether admin/status workflow (confirm/complete) is in scope; if not, remove README claims and keep only cancel status. If yes, create separate plan/PR with protected admin routes.

### Acceptance criteria
- CI passes lint/test/build on Linux runner.
- README matches actual env, commands, schema, features, routes.
- No stale claims or hardcoded unrelated production URLs.
- Tests cover critical validation/pricing/serialization/security helpers.

---

## 9. Cross-cutting verification checklist

### Security
- [ ] Unauthenticated and cross-user server action calls fail for get/create/cancel orders.
- [ ] Client-supplied price/name/email ignored; price recomputed server-side.
- [ ] No action/route returns password hashes or raw user documents.
- [ ] Google-only account credentials login fails cleanly; duplicate/weak signup rejected server-side.
- [ ] Email template escaped; recipient server-derived; SMTP failure doesn't fail booking.
- [ ] Rate limits active on auth endpoints.

### Data/runtime
- [ ] All action returns serialize without ObjectId errors.
- [ ] Missing/invalid service IDs render 404 pages.
- [ ] Cancel updates status and blocks non-pending cancellation.
- [ ] DB indexes/unique constraints exist; normalized emails.
- [ ] Build works on Linux/case-sensitive path and without DB at build (per chosen rendering strategy).
- [ ] Error/loading boundaries show friendly UI on failures.

### UX/docs/quality
- [ ] Newsletter/cards/footer links either work or are removed.
- [ ] SSR headings/text accessible; reduced motion respected; labels/contrast fixed.
- [ ] Particles/WebGL fallback and lifecycle fixed.
- [ ] README/AGENTS/.env.example accurate; CI green; tests added.

---

## 10. Suggested execution checkpoints

1. **Checkpoint A (PR-1):** env + DB + validation + session helper verified; lint/build baseline.
2. **Checkpoint B (PR-2):** auth endpoints clean, no hash leak, normalized emails/indexes, tests for auth validators.
3. **Checkpoint C (PR-3):** booking/my-bookings end-to-end works with tamper tests; serialization verified; email safe/optional.
4. **Checkpoint D (PR-4):** Linux build passes; DB pages dynamic/ISR; error boundaries; casing fixed.
5. **Checkpoint E (PR-5):** UI cleanup/a11y/perf changes; visual smoke across mobile/desktop; reduced motion tested.
6. **Checkpoint F (PR-6):** CI green; docs match reality; final review against `docs/code_review.md` IDs (traceability table below).

---

## 11. Traceability matrix (finding → workstream)

| Finding | PR |
|---|---|
| C1, C2, C4, H1, H3, H4, H6, M5, M6 | PR-3 |
| C3, H2, M2, M3, M4, L4, L5 | PR-2 |
| C5, H5, M10, M12 | PR-4 |
| H7, M1 | PR-1 |
| M7, M8, M9, L1, L2, L3, L6, L7, L8 | PR-5 |
| L9, L10, tests/CI | PR-6 |
| M11 | PR-2 (userId in session) + PR-3 (ownership query) |

---

## 12. Open questions to confirm before starting

1. Keep NextAuth v4 (verify helper) or schedule Auth.js v5 migration separately?
2. Newsletter: implement backend subscription or remove section?
3. Cancellation: soft-cancel status (recommended) vs hard delete?
4. Do we need admin/status management (confirm/complete orders), or only update README to remove claims?
5. Rate-limit storage for production (Upstash/Redis vs database vs edge provider)?
6. Is adding `zod` and Vitest acceptable dependencies?
