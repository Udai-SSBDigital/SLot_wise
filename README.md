# Slotwise

A small appointment-booking application built for a take-home assignment. Providers publish time slots; customers discover and book them. The example domain is doctor appointments, but the scheduling logic is domain-independent.

## Run with Docker

Prerequisites: Docker Engine/Desktop with Docker Compose v2 and internet access for the initial image/dependency downloads. From the project root:

```bash
docker compose up --build
```

After the services become healthy:

- Web application: http://localhost:8080
- Provider login: http://localhost:8080/login/provider
- Customer login: http://localhost:8080/login/customer
- Swagger UI: http://localhost:8080/api-docs/ (or http://localhost:3000/api-docs/)
- OpenAPI JSON: http://localhost:8080/api-docs.json
- Database readiness: http://localhost:8080/api/health

PostgreSQL runs in its own container with a named volume; it is not exposed to the host. A one-shot `migrate` service applies checked-in Prisma migrations before the API starts, and the backend seeds demo data after migration succeeds. No manual database setup is required. `docker compose down` stops the app while retaining data. **`docker compose down -v` deletes all project data**, including seeded accounts and bookings; use only to reset a local demo.

## Sample login details

| Role | Email | Password |
| --- | --- | --- |
| Provider | provider@slotwise.test | DemoPass123! |
| Customer | customer@slotwise.test | DemoPass123! |
| Second provider | provider2@slotwise.test | DemoPass123! |
| Second customer | customer2@slotwise.test | DemoPass123! |

Use the **Use demo login** button or enter credentials manually. Each role has its own login route and protected screens. The demo seeds nine future slots per provider on the first startup; they are not overwritten on later starts. If the initial slots expire, publish new slots or reset the local demo. To try both roles at once, open separate browser profiles or use a private window.

## Main workflows

1. Provider logs in, adds a start/end time, publishes a slot, sees confirmed customers, and withdraws an unbooked future slot.
2. Customer logs in, filters available slots by provider, confirms one, checks My bookings, and cancels a future booking. A cancellation releases the slot without deleting booking history.
3. Both roles can register independently. An email is unique across roles. Wrong-role login and unauthorized API calls are rejected.
4. If two customers try to book the same slot, one receives a confirmation and the other a clear conflict message; the UI refreshes its availability list after either result.

## Architecture and design decisions

```text
Browser (React + TypeScript)
      │ same-origin HTTP / Bearer JWT
      ▼
Nginx (static frontend and reverse proxy)
      ▼
Express API (Node.js, ES modules)
      │ Prisma ORM / PostgreSQL transactions
      ▼
PostgreSQL 16 (persistent volume)
```

- **React + TypeScript / Vite:** a small SPA with role-specific routes, typed API responses, centralized auth state, reusable components, responsive CSS, and explicit loading/error/empty states. No large UI library is necessary for this assignment.
- **Express:** follows a layered layout with route, validator, policy, middleware, controller, service and data-access modules. Controllers handle HTTP, services own business logic, and a shared Prisma client manages database access. `server.js` composes routes, JSON logging, health checks and Swagger; it exports an app factory for HTTP integration testing.
- **PostgreSQL + Prisma:** relational tables, migrations, foreign keys and database constraints make correctness independent of a browser or a Node process. PostgreSQL-specific invariants are explicitly declared in migration SQL because Prisma's schema does not express partial unique indexes or exclusion constraints. Do not replace `migrate deploy` with `db push`.
- **JWT:** signed HS256 tokens expire after two hours. Issuer, audience, algorithm and role are verified; passwords use bcrypt (12 rounds). The frontend stores tokens in sessionStorage for tab-local reload persistence and sends Bearer headers. The API enforces roles and resource ownership regardless of UI guards. Logout removes the browser token, not a server-side revocation record. No patient medical information is stored.
- **Time:** ISO 8601 offsets accepted by the API; PostgreSQL `TIMESTAMPTZ` represents instants, and the frontend displays browser-local time and its timezone. Slots are half-open intervals `[start,end)`, so adjoining times are permitted. Durations range from 5 minutes to 8 hours; past-started slots cannot be booked, withdrawn or cancelled. Customer bookings with different providers are not checked for customer-side time overlaps (not required by the brief).

### Concurrent booking correctness

Booking, cancellation and withdrawal use the same PostgreSQL `SELECT ... FOR UPDATE` lock on the slot row within a Prisma interactive transaction at `ReadCommitted`. The second writer waits, then reads the committed state and either succeeds or returns a conflict. Only one active booking is allowed by an independent database partial unique index on `Booking(slotId) WHERE status = 'CONFIRMED'`. If the same customer retries an already-confirmed future booking, the original booking is returned (`200`); new bookings return `201`. Cancellation is idempotent and historical rows remain. A booking/withdrawal race is serialized by the same lock. No application-memory locks or single-server assumptions are used.

Provider creation and withdrawal additionally lock the provider row to serialize same-provider schedule changes. A PostgreSQL GiST exclusion constraint (using `btree_gist`) prevents overlapping open slots even if writes bypass the service. Different providers and different slot bookings can proceed independently. List endpoints use bounded pages of 30 and indexed queries; the provider directory is deliberately small and unpaginated. Under exceptional connection-pool or transaction contention, the API returns a retryable `503` rather than claiming success. This design ensures the stated invariant; it is not a measured throughput/SLA guarantee.

### API conventions

Base path `/api/v1`. Success envelope `{ "success": true, "data": ... }`; errors `{ "success": false, "error": "..." }`. Status codes: 400 invalid input, 401 unauthenticated, 403 wrong role, 404 absent/non-owned resource, 409 booking/schedule conflict, 503 transient database contention. In Swagger, use `POST /api/v1/auth/login`, copy `data.token`, click **Authorize**, and paste the token without the `Bearer` prefix. Swagger merges checked-in auth, slot and booking JSON fragments.

| Method | Path (relative to `/api/v1`) | Role |
| --- | --- | --- |
| POST | `/auth/register`, `/auth/login` | Public |
| GET | `/auth/me` | Either |
| GET | `/slots/mine` | Provider |
| POST | `/slots` | Provider |
| DELETE | `/slots/:id` | Provider |
| GET | `/slots/providers`, `/slots/available` | Customer |
| POST | `/bookings` | Customer |
| GET | `/bookings/mine` | Customer |
| PATCH | `/bookings/:id/cancel` | Customer |

### Project layout

```text
slotwise/
├── compose.yaml
├── README.md
├── backend/
│   ├── Dockerfile
│   ├── package-lock.json       # reproducible backend dependencies
│   ├── prisma7.config.js       # Prisma CLI database configuration
│   ├── prisma/                 # schema, migration, demo seed
│   ├── tests/                  # Node test runner, HTTP/PostgreSQL tests
│   └── src/
│       ├── Assets/
│       ├── config/
│       ├── controllers/
│       ├── docs/               # modular OpenAPI JSON
│       ├── middlewares/
│       ├── models/             # Prisma client
│       ├── policies/
│       ├── routes/
│       ├── services/
│       ├── util/
│       ├── validators/
│       └── server.js
└── frontend/
    ├── Dockerfile
    ├── package-lock.json       # reproducible frontend dependencies
    ├── nginx.conf
    └── src/
        ├── api/
        ├── components/
        ├── context/
        ├── pages/
        ├── types/
        ├── utils/
        ├── App.tsx
        └── styles.css
```

## Tests

Run the test suite against an isolated PostgreSQL database (not the app database):

```bash
docker compose --profile test run --rm --build tests
```

Stop the test database afterwards if desired: `docker compose stop test-db`. Tests use Node's built-in test runner and actual HTTP requests, not mocked database transactions. Coverage targets the highest-risk behavior: 20 customers racing for one slot, same-customer retries, cancellation/rebooking, concurrent provider overlap, adjacent availability, booking versus withdrawal, direct constraint violations, ownership, role enforcement, JWT tampering, invalid dates, and Swagger merge. To run only unit tests after installing backend dependencies: `cd backend && npm run test:unit` (development environment defaults are provided).

Manual UI smoke test: log in as a provider, publish a new future slot; in two independent customer sessions, attempt to reserve that exact slot. Confirm only one succeeds and the provider sees the winner. Cancel from the winning account and book again from the other account. Check mobile-width layouts and refresh persistence.

**Verification status:** `docker compose up --build --detach --wait` completes with healthy database, backend and frontend services after the migration container exits successfully. The frontend production command runs a strict TypeScript check before Vite builds. The Docker-backed backend suite runs against PostgreSQL and currently contains 14 passing tests, including concurrent booking, booking/withdrawal races, overlapping slot constraints, authentication, authorization, validation, structured logging and OpenAPI merging. The lockfiles are committed and Docker uses `npm ci` for reproducible installs.

## What I would improve with more time

- Add a CI pipeline that runs linting, the existing type check, migrations, integration tests and Playwright end-to-end tests, including mobile and keyboard navigation.
- Add load tests to quantify throughput, latency and contention under realistic parallel traffic; tune database pooling and introduce a pooler if needed. Use cursor pagination and paginated provider lookup at scale.
- Production authentication: HTTPS, secure HttpOnly cookies or a carefully designed refresh/revocation flow with CSRF protection as applicable, distributed login throttling, email verification, account recovery and stronger security monitoring. SessionStorage is a scoped demo trade-off, not immunity to XSS.
- Add provider-side cancellation, notifications, rescheduling, recurring availability, explicit timezone preference and daylight-saving ambiguity handling, if product requirements justify them.
- Add observability (metrics and traces), backup/restore drills, automated deploys, security scans, and stronger operational controls around seed accounts and migration permissions. For production, disable demo seeding and set unique JWT/database secrets, restrict network exposure, and use TLS. The defaults in Compose are local-demo credentials only.

## Local development (optional)

The Docker path is recommended. For native development, start a local PostgreSQL database, set `DATABASE_URL` and `JWT_SECRET` (or use `backend/.env.development` after matching its credentials). In the backend directory, run `npm ci`, `npm run db:generate`, and `npm run db:migrate` with `DATABASE_URL` exported to your shell, then `npm run db:seed` and `npm run dev`. In the frontend directory run `npm ci` and `npm run dev`. Vite proxies `/api` to port 3000. No third-party service credentials are required.
#   S L o t _ w i s e  
 