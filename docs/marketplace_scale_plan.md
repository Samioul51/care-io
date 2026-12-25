# Care.IO: Production-Ready Regional Care Marketplace

## Implementation checkpoint (2026-12-25)

The first marketplace implementation is in place across the existing Next.js and MongoDB app. It provides working customer, provider, and admin screens, but it does not complete the production-readiness phase of this plan.

Implemented in the repository:

- Customer account editing and saved covered locations; service search, category/price filters, booking history, payment state, reviews, support reports, and in-app booking updates.
- Provider applications with weekly availability, blackout dates, private S3-compatible verification uploads, DB-backed admin approval, provider booking actions, and schedule-conflict checks.
- Admin service catalog operations, paid booking assignment, private verification review, support-case resolution, notifications, and audit records.
- Stripe test-mode Checkout with server-calculated totals, webhook signature verification, idempotent event receipts, separate payment/booking states, and post-payment invoice delivery.
- Shared branded UI patterns and responsive layouts for public, customer, caregiver, and operations pages.

Still required before a regional production launch:

- Shared rate-limit storage, durable notification/email jobs, monitored retries, live payment eligibility and refund processing, and documented cancellation/refund policy.
- Full provider multi-area editing, customer-provider communication policy/tools, operational SLAs, production alerting, request tracing, backups and restore drills, and deployment/rollback runbooks.
- End-to-end browser and accessibility coverage for role boundaries, checkout outcomes, provider approval/assignment, and concurrent booking changes. Existing unit coverage and build checks do not replace these release gates.
- Production-like staging evidence for payment/account configuration, object-storage policy, abuse controls, and incident handling.

## Summary

Grow Care.IO from a customer booking demo into a regional marketplace for customers, vetted caregivers, and operations staff. Make provider supply, reliable bookings, and safe operations the core product. Keep the current Next.js, JavaScript, MongoDB, and NextAuth foundation initially, while adding clear domain boundaries and production infrastructure where growth requires them.

The repo already has customer auth, service browsing, server-validated booking and cancellation, MongoDB indexes, email invoices, and unit tests. Build on those pieces; first reconcile the older review and implementation documents with the current code so completed work is not repeated.

## Implementation Changes

1. **Product and account model**
   - Add first-class customer, provider, and admin experiences. Keep admin authorization server-side; the existing `role` field alone does not protect routes or actions.
   - Add provider profiles with service categories, coverage areas, availability, experience, profile documents, verification status, and operational status.
   - Add provider onboarding and review by operations staff. Keep sensitive verification documents private and access-controlled.
   - Add customer profiles and saved addresses/contact preferences; let customers manage their own data and account.

2. **Booking and service operations**
   - Evolve bookings into a defined lifecycle: requested, accepted, scheduled, in progress, completed, declined, cancelled, and disputed. Record who made each transition, when, and why.
   - Match eligible providers by service, coverage area, availability, and verification state. Initially let operations assign or reassign providers; add provider self-acceptance after the workflow is stable.
   - Support booking details, schedule changes, cancellation rules, customer/provider notes, and status history. Preserve price and service details as booking-time snapshots.
   - Add service and provider search/filtering, clear availability and pricing, and customer reviews after completed bookings. Prevent duplicate or unauthorized reviews.

3. **Admin and support operations**
   - Add protected dashboards for provider verification, service/catalog management, booking assignment, cancellations, disputes, and user support.
   - Add audit records for administrative actions and important booking changes.
   - Add operational search, filtering, pagination, and safe empty/error states. Avoid exposing customer or provider personal data to roles that do not need it.

4. **Payments, notifications, and communication**
   - Start with a Stripe test-mode integration using Stripe-hosted Checkout. Create a pending booking first, calculate its amount on the server, then create a Checkout Session tied to that booking. Never accept a client-supplied amount or payment status.
   - Track booking and payment states separately. Store the Checkout Session ID and payment status; create sessions idempotently. A signature-verified Stripe webhook is the source of truth for payment completion, failure, and session expiration. The success page must not mark an order as paid, and duplicate webhook deliveries must be safe.
   - Use current whole-taka prices as BDT amounts and convert them to paisa for Stripe requests. Send the invoice only after a verified successful payment. Keep refund processing out of the first sandbox milestone and define cancellation/refund policy before production payments.
   - Add server-only Stripe test secret and webhook signing keys to environment configuration and documentation. Never expose secret keys to client code.
   - Replace best-effort invoice-only email with a notification service for booking updates, reminders, cancellations, and receipts. Use a durable queue for delivery and retries.
   - Add in-app notification history. Keep customer-provider communication within a controlled booking context if messaging is added; include abuse reporting and retention rules.

5. **Architecture and data integrity**
   - Keep Next.js as the web application and server-side entry point. Organize business logic into domain services for accounts, providers, catalog, bookings, payments, notifications, and reviews; keep route handlers/actions thin.
   - Define and validate data contracts at every external boundary. Introduce explicit schemas and indexes for provider profiles, availability, booking status/history, payments, reviews, and notifications.
   - Add migrations/backfills for new fields and indexes, including a plan for legacy orders and email-based ownership fallback. Preserve existing records and booking snapshots.
   - Add optimistic concurrency or conditional updates for booking transitions so simultaneous actions cannot accept, cancel, or complete the same booking inconsistently.
   - Keep MongoDB for the regional launch. Revisit database or service decomposition only when measured load, query patterns, or team ownership justify it.

6. **Production readiness and user experience**
   - Replace in-memory rate limits with shared storage before multi-instance deployment. Add secure session/cookie settings, CSRF and origin checks where applicable, authorization tests, input limits, and secret management.
   - Add structured logs, request/correlation IDs, error monitoring, uptime checks, and dashboards for booking failures, provider response times, payment outcomes, and notification delivery.
   - Add automated backups, restore drills, deployment environments, and documented rollback procedures. Use a managed queue and object storage for durable jobs and private provider documents.
   - Improve mobile accessibility, keyboard and screen-reader support, reduced-motion behavior, image handling, SEO, and loading/error feedback. Remove dead links and misleading UI; ensure every listed feature works end-to-end.
   - Keep the current visual identity, but make marketplace trust visible through provider credentials, verification state, transparent pricing, policies, and clear booking updates.

## Delivery Order and Acceptance

1. **Stripe sandbox checkout:** integrate Stripe-hosted test-mode Checkout into the existing customer booking flow. Create pending bookings with server-computed BDT amounts, add payment state and Stripe session reference, verify webhook signatures, handle completion/failure/expiration idempotently, and make the booking UI show payment state. Acceptance: successful test payments become paid only after webhook processing; failed and abandoned sessions do not; invoice delivery follows confirmed payment.
2. **Baseline and product contracts:** reconcile current docs with code; define roles, provider verification requirements, booking lifecycle, cancellation/refund policy, and regional launch boundaries. Acceptance: documented workflows and permission matrix.
3. **Marketplace foundation:** add provider profiles/onboarding, admin authorization, service/provider data contracts, migrations, and indexes. Acceptance: providers can apply, admins can review, and protected actions reject unauthorized users.
4. **Booking operations:** add provider matching/assignment, lifecycle transitions, schedule changes, and audit history. Acceptance: concurrent and invalid transitions are rejected; customers, providers, and admins see only permitted bookings.
5. **Customer trust and engagement:** add search/filtering, provider profiles, availability, reviews, and notification history. Acceptance: completed bookings can be reviewed once, and booking changes reach the relevant users.
6. **Production payments and operations:** after confirming an eligible merchant account and policies, add production payment configuration/refunds, durable notification jobs, shared rate limiting, monitoring, backups, and runbooks. Acceptance: retries do not duplicate financial operations; restore and rollback procedures are documented and exercised.
7. **Release hardening:** add end-to-end coverage for signup, provider approval, booking assignment, cancellation, payment outcomes, and role boundaries; run lint, unit tests, build, and accessibility checks in CI. Acceptance: all critical workflows pass in a production-like staging environment before regional launch.

## Interfaces and Tests

- Add explicit provider, booking lifecycle, payment, review, notification, and audit data contracts; expose role-appropriate server actions or route handlers with server-derived identity.
- Test validation, authorization, ownership, state transitions, concurrency conflicts, migration/backfill behavior, payment idempotency, notification retries, and provider matching. For Stripe, cover BDT-to-paisa conversion, Checkout creation errors, invalid webhook signatures, duplicate event delivery, paid/failed/expired transitions, and success, decline, and cancellation journeys.
- Add browser-level tests for critical customer, provider, and admin journeys, plus accessibility checks for core booking and dashboard flows.

## Assumptions

- The first target is a production-ready regional marketplace with customer, caregiver/provider, and admin roles.
- Stripe integration begins in test mode with hosted Checkout. It is a sandbox milestone, not production payment availability. Stripe currently lists BDT as a supported presentment currency, while Bangladesh is not listed as a supported Stripe account country; production use requires an eligible account setup. See [Stripe currency support](https://docs.stripe.com/currencies) and [Stripe country availability](https://stripe.com/global).
- JavaScript/JSX and MongoDB remain in place for the initial expansion; TypeScript or database replacement is a separate decision driven by team or operational needs.
- Provider verification and operations-led assignment come before automated matching and provider self-service acceptance.
- Payment, refunds, provider documents, and messaging require explicit business and privacy policies before their implementation.
