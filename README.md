# Restaurant Ordering System

Customers browse the menu and order, chefs work through the queue, admins manage the menu.
Frontend: Vue 3, TypeScript, Vue Router, Pinia, Vitest. Backend: NestJS, Prisma, PostgreSQL, JWT login with argon2.

## Repository layout

```
docs/proposal.md        proposal (M0 feedback applied)
docs/wireframes/        5 wireframes (SVG)
docs/components.md      component trees: props, events, state owners
docs/api-contract.md    API contract: resources, endpoints, roles, pages, errors
docs/erd.svg, erd.md    entity relationship diagram
api/                    NestJS + Prisma backend
  prisma/               schema.prisma, migrations/, seed.ts, seed-data.ts
  src/common/           JWT guard, roles guard, pagination, error filter
  src/config/           .env validation
  src/testing/          prisma-mock.ts and fixtures.ts for unit tests
  test/                 e2e tests (real test database)
frontend/               Vue app
  src/api/              http.ts (adds the token), token.ts, one file per resource
  src/stores/           auth, menu, orders (Pinia)
  src/views/            pages, including the admin menu
  src/__tests__/        component and unit tests
```

## How to run it

You need **Node 22 or 24** (check with `node -v`), npm, and Docker Desktop (start it first and wait for "Engine running").

**1. Database and API** (terminal 1, in `api/`):

```
docker compose up -d                      # PostgreSQL on port 5432
copy .env.example .env                    # macOS/Linux: cp .env.example .env
npm install                               # also generates the Prisma client
npx prisma migrate deploy                 # creates the tables from prisma/migrations
npx prisma db seed                        # demo data. Run it again any time to reset the data
npm run start:dev                         # API on http://localhost:3001
```

Open `.env` and set `JWT_SECRET` to a long random string of your own (at least 32 characters, or the API refuses to start). Never commit `.env`.

**2. Frontend** (terminal 2, in `frontend/`):

```
npm install
npm run dev                               # app on http://localhost:5173
```

To start over with an empty database: `docker compose down -v`, then repeat step 1.

## API documentation (Swagger)

With the API running, open **http://localhost:3001/docs**. Every route is listed with its parameters. Log in with `POST /auth/login`, press **Authorize**, paste the `accessToken`, and try the protected routes from the page. The written contract is `docs/api-contract.md`.

## Demo accounts

All use the password `password123`.

| Email                                                                      | Role                         |
| -------------------------------------------------------------------------- | ---------------------------- |
| sokha@example.com, dara@example.com, bopha@example.com, sophea@example.com | customer                     |
| vanna@example.com                                                          | chef                         |
| ratana@example.com                                                         | admin (can open Manage menu) |

## Tests

**API** (in `api/`):

```
npm test                 # unit tests: services, guards, env check. No database needed
npm run test:e2e         # e2e tests: the real app on a separate test database
npm run test:cov         # unit tests with a coverage report
npm run lint
```

The e2e tests use their own database, `restaurant_test`, so they never touch your data. Docker must be running. The database is created the first time the Docker volume is created. **If you started the database before M4**, create it once by hand:

```
docker exec restaurant-db psql -U restaurant -d restaurant -c "CREATE DATABASE restaurant_test;"
```

`npm run test:e2e` migrates the test database and resets it before every test.

What is tested: the order rules (owner, status steps, server-side total, unavailable items), menu items (search, filters, pages, delete or hide), categories, login and register, the two guards, the `.env` check, and the one error format. Each important route has a success case, a 401, a 403 and a 400 or 409.

**Frontend** (in `frontend/`):

```
npm run test:unit -- --run     # component and unit tests (the Menu page is tested like a user would use it)
npm run type-check
npm run lint
```

## Authentication

- Passwords are hashed with argon2id. Login returns a signed JWT (valid 1 hour by default).
- Two guards run on every request: the JWT guard (401 for a missing, bad or expired token), then the roles guard (403 for the wrong role). `@Public()` marks the routes that need no login.
- Services check ownership where users read or change their own data (an order can only be read or cancelled by its owner).
- The Vue app keeps the token in one place (`src/api/token.ts`), adds it in one place (`src/api/http.ts`), and logs out when the API answers 401.

## Lists, search and pages

Every list answers `{ items, total, page, pageSize }` and accepts `?page=` and `?pageSize=`. The menu also takes `?q=` (search), `?categoryId=`, `?sort=` and `?order=`. Orders take `?status=`. Details and limits are in `docs/api-contract.md`.

## Trying the API in PowerShell

```
$login = Invoke-RestMethod -Method Post -Uri http://localhost:3001/auth/login -ContentType "application/json" -Body '{"email":"sokha@example.com","password":"password123"}'
$auth = @{ Authorization = "Bearer $($login.accessToken)" }
Invoke-RestMethod "http://localhost:3001/menu-items?q=fish&pageSize=5"
Invoke-RestMethod http://localhost:3001/orders -Headers $auth
Invoke-RestMethod -Method Post -Uri http://localhost:3001/orders -Headers $auth -ContentType "application/json" -Body '{"items":[{"menuItemId":5,"quantity":2}]}'
```

The last command places 2 x Beef lok lak, so the returned `total` is 16.

## Git steps for M4

```
git checkout main
git pull
git checkout -b tests-and-pages
# commit in small steps: stack upgrade, then pagination and search, then env check and docs,
# then unit tests, then e2e tests, then the Vue pages and tests
git push -u origin tests-and-pages
```

Open a pull request, merge it, then tag the merged result:

```
git checkout main
git pull
git tag -a m4 -m "M4"
git push --follow-tags
```

Before every commit run `git status` and check that `.env` and `node_modules` are not listed, and that `api/prisma/migrations/` is.
