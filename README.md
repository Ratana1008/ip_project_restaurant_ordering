# Restaurant Ordering System

Customers browse the menu and order, chefs work through the queue, admins manage the menu.
Frontend: Vue 3, TypeScript, Vue Router, Pinia, Vitest. Backend: NestJS, Prisma, PostgreSQL, JWT login with argon2.

## Repository layout

```
docs/proposal.md        proposal (M0 feedback applied)
docs/wireframes/        5 wireframes (SVG)
docs/components.md      component trees: props, events, state owners
docs/api-contract.md    API contract: resources, endpoints, roles, 401 and 403 rules
docs/erd.svg, erd.md    entity relationship diagram
api/                    NestJS + Prisma backend
  prisma/               schema.prisma, migrations/, seed.ts
  src/common/           JWT guard, roles guard, decorators
frontend/               Vue app
  src/api/              http.ts (adds the token), token.ts, one file per resource
  src/stores/           auth, menu, orders (Pinia)
  src/views/            pages
```

## How to run it

You need Node, npm and Docker Desktop (start Docker Desktop first and wait for "Engine running").

**1. Database and API** (terminal 1, in `api/`):

```
docker compose up -d                      # start PostgreSQL on port 5432
copy .env.example .env                    # macOS/Linux: cp .env.example .env
npm install
npx prisma migrate dev --name init        # creates the tables (or applies the committed migration)
npx prisma db seed                        # demo data. Run it again any time to reset the data
npm run start:dev                         # API on http://localhost:3001
```

Open `.env` and set `JWT_SECRET` to a long random string of your own. Never commit `.env`.

**2. Frontend** (terminal 2, in `frontend/`):

```
npm install
npm run dev                               # app on http://localhost:5173
```

The frontend calls `http://localhost:3001`. To use another address, copy `frontend/.env.example` to `frontend/.env` and change `VITE_API_URL`.

Other commands: in `frontend/`, `npm run test:unit`, `npm run lint`, `npm run type-check`. In `api/`, `npm run build`.

To start over with an empty database: `docker compose down -v`, then repeat step 1.

## Demo accounts

All use the password `password123`.

| Email                                                                      | Role     |
| -------------------------------------------------------------------------- | -------- |
| sokha@example.com, dara@example.com, bopha@example.com, sophea@example.com | customer |
| vanna@example.com                                                          | chef     |
| ratana@example.com                                                         | admin    |

If you set up the database before M3, run `npx prisma db seed` again. The old seed used a different password hash, so old accounts cannot log in until you do.

## Authentication (M3)

- Passwords are hashed with argon2id. Login returns a signed JWT that expires after 1 hour.
- The API runs two guards on every request: the JWT guard (401 if the token is missing, bad or expired) and then the roles guard (403 if the role is wrong). `@Public()` marks the routes that need no login.
- Services check ownership where a user changes or reads their own data (an order can only be read or cancelled by its owner).
- The Vue app keeps the token in one place (`src/api/token.ts`), adds it in one place (`src/api/http.ts`), and logs out when the API answers 401.
- Full rules per route: `docs/api-contract.md`.

## Trying the API in PowerShell

```
$login = Invoke-RestMethod -Method Post -Uri http://localhost:3001/auth/login -ContentType "application/json" -Body '{"email":"sokha@example.com","password":"password123"}'
$auth = @{ Authorization = "Bearer $($login.accessToken)" }
Invoke-RestMethod http://localhost:3001/orders -Headers $auth
Invoke-RestMethod -Method Post -Uri http://localhost:3001/orders -Headers $auth -ContentType "application/json" -Body '{"items":[{"menuItemId":5,"quantity":2}]}'
```

The last command places 2 x Beef lok lak, so the returned `total` is 16.

Error cases (use `curl.exe -i` to see the status line). `$login` is Sokha's login from above:

```
curl.exe -i http://localhost:3001/orders                                                   # 401 no token
curl.exe -i -H "Authorization: Bearer abc" http://localhost:3001/orders                    # 401 bad token
curl.exe -i -X POST -H "Authorization: Bearer $($login.accessToken)" http://localhost:3001/orders/2/cancel   # 403 order 2 is Dara's
curl.exe -i -X POST -H "Authorization: Bearer $($login.accessToken)" http://localhost:3001/orders/3/cancel   # 409 order 3 is already ready
curl.exe -i http://localhost:3001/menu-items/999                                           # 404
```

Log in as the chef (`vanna@example.com`) and use that token to try `POST /orders/1/cancel` (403, a chef cannot cancel) or `PATCH /orders/1/status` with `{"status":"preparing"}` (200).

## Git steps for M3

```
git checkout main
git pull
git checkout -b auth-end-to-end
# commit in small steps: API auth, then ownership, then frontend api and stores, then pages, then docs
git push -u origin auth-end-to-end
```

Open a pull request, merge it, then tag the merged result:

```
git checkout main
git pull
git tag -a m3 -m "M3"
git push --follow-tags
```

Before every commit run `git status` and check that `.env` and `node_modules` are not listed.
