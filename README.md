# Restaurant Ordering System

Vue 3 + TypeScript + Vue Router + Pinia + Vitest + ESLint + Prettier.

## Repository layout
```
docs/proposal.md        revised proposal (M0 feedback applied)
docs/wireframes/        5 wireframes (SVG)
docs/components.md      component trees: props, events, state owners
docs/api-contract.md    API contract (resources, endpoints, roles)
docs/erd.svg, erd.md    entity relationship diagram
api/                    NestJS + Prisma backend (M2)
frontend/               the Vue app
  db.json               legacy demo fixture (not used by the app)
  src/types.ts          entities
  src/api/              http.ts + one file per resource
  src/stores/           auth, menu, orders (Pinia)
  src/views/            MenuView, MyOrdersView, ChefQueueView
  src/components/       CategoryFilter, MenuItemCard, CartSummary, OrderCard, StatusBadge
```

## How to run it
Start the PostgreSQL database and NestJS API first (see the backend steps below). Then run the Vue app in a second terminal:
```
cd frontend
npm install
npm run dev
```
The app runs at `http://localhost:5173` and calls the NestJS API at `http://localhost:3001` by default. Set `VITE_API_URL` in `frontend/.env` to change the API URL.
Other commands: `npm run test:unit`, `npm run lint`, `npm run type-check`.

The API URL can be changed with `VITE_API_URL` (see `frontend/.env.example`).

Demo accounts use `password123`: `sokha@example.com` (customer), `vanna@example.com` (chef), `ratana@example.com` (admin).

To reset the data, restore it with `git checkout frontend/db.json`.

## Frontend data flow
The Vue app uses the NestJS REST API. `src/api/http.ts` owns the base URL and access-token attachment; `src/stores/auth.ts` owns login state; resource API modules call `/categories`, `/menu-items`, and `/orders`. The legacy `db.json` fixture is retained for reference only.

## Git steps for M1
```
git checkout main
git pull
git checkout -b api-routing-stores
# commit in small steps, then:
git push -u origin api-routing-stores
```
Open a pull request on GitHub and merge it. Then tag the merged result:
```
git checkout main
git pull
git tag -a m1 -m "M1"
git push --follow-tags
```
Use `-a` (an annotated tag): `--follow-tags` only pushes annotated tags. If you already made a plain `git tag m1`, run `git push origin m1` instead.

## Backend API (M2): NestJS + Prisma + PostgreSQL
Code is in `api/`. The specification is `docs/api-contract.md`, the database design is `docs/erd.md` and `api/prisma/schema.prisma`.

You need Node, npm and Docker Desktop.

```
cd api
docker compose up -d                      # 1. start PostgreSQL (port 5432)
copy .env.example .env                    # 2. create your .env (macOS/Linux: cp .env.example .env)
npm install                               # 3. install packages (also generates the Prisma client)
npx prisma migrate dev --name init        # 4. create the tables (first time creates prisma/migrations)
npx prisma db seed                        # 5. fill with demo data (safe to run again, it resets the data)
npm run start:dev                         # 6. run the API on http://localhost:3001
```

Demo accounts, all with the password `password123`: `sokha@example.com`, `dara@example.com`, `bopha@example.com`, `sophea@example.com` (customers), `vanna@example.com` (chef), `ratana@example.com` (admin).

The API uses Argon2id password hashes and JWT Bearer authentication. Register/login at `/auth/register` and `/auth/login`; the returned `accessToken` is attached by the Vue HTTP client. The seed creates users in this order: 1 Sokha, 2 Dara (customers), 3 Chef Vanna, 4 Ratana (admin), 5 Bopha, 6 Sophea (customers). The seed orders have ids 1 to 8: order 1 is Sokha's and pending, order 2 is Dara's and preparing, order 3 is Sokha's and ready.

Try it in PowerShell. First log in to get a token (use the chef account separately for `$chefToken`):
```
$login = Invoke-RestMethod -Method Post -Uri http://localhost:3001/auth/login -ContentType "application/json" -Body '{"email":"sokha@example.com","password":"password123"}'
$token = $login.accessToken
$customerToken = $token
$chefLogin = Invoke-RestMethod -Method Post -Uri http://localhost:3001/auth/login -ContentType "application/json" -Body '{"email":"vanna@example.com","password":"password123"}'
$chefToken = $chefLogin.accessToken
```

Success cases use `Invoke-RestMethod` (it handles the JSON quotes correctly):
```
Invoke-RestMethod http://localhost:3001/menu-items
Invoke-RestMethod http://localhost:3001/orders -Headers @{Authorization="Bearer $token"}
Invoke-RestMethod -Method Post -Uri http://localhost:3001/orders -Headers @{Authorization="Bearer $token"} -ContentType "application/json" -Body '{"items":[{"menuItemId":5,"quantity":2}]}'
Invoke-RestMethod -Method Patch -Uri http://localhost:3001/orders/1/status -Headers @{Authorization="Bearer $chefToken"} -ContentType "application/json" -Body '{"status":"preparing"}'
```
The third command places 2 × Beef lok lak, so the returned `total` is 16. The fourth moves order 1 to `preparing`.

Error cases use `curl.exe -i` so you can see the status code (these need no body):
```
curl.exe -i http://localhost:3001/orders                                      # 401 no login
curl.exe -i -X POST -H "Authorization: Bearer $customerToken" http://localhost:3001/orders/2/cancel   # 403 not your order
curl.exe -i -X POST -H "Authorization: Bearer $chefToken" http://localhost:3001/orders/1/cancel   # 403 a chef cannot cancel
curl.exe -i -X POST -H "Authorization: Bearer $customerToken" http://localhost:3001/orders/3/cancel   # 409 order 3 is already ready
curl.exe -i http://localhost:3001/menu-items/999                              # 404
```
After a successful cancel of order 1 (`POST /orders/1/cancel` with Sokha’s Bearer token, 200), the same call again gives 409.

To look at the data: `npx prisma studio`. To start over: `docker compose down -v`, then repeat steps 1, 4 and 5.

Never commit `.env`. Commit `.env.example` and the whole `api/prisma/migrations/` folder.

The Vue frontend now calls the NestJS API at `http://localhost:3001` by default. Start PostgreSQL and the API as described above, then in a second terminal run `cd frontend`, `npm install`, and `npm run dev`. Set `VITE_API_URL` in `frontend/.env` if your API URL differs. The old json-server data file is retained for reference but is no longer used by the app.

## Git steps for M2
```
git checkout main
git pull
git checkout -b backend-prisma
# commit in small steps: docs, then schema + migration + seed, then each module, then README
git push -u origin backend-prisma
```
Open a pull request, merge it, then:
```
git checkout main
git pull
git tag -a m2 -m "M2"
git push --follow-tags
```
Before you commit, run `git status` and check that `api/.env` and `node_modules` are not listed. If you ever run `npx @nestjs/cli new api` yourself, delete the hidden `api/.git` folder it creates, or GitHub will show `api` as an empty pointer (the same problem we fixed for `frontend`).


## Auth end-to-end (Week 8)

1. Copy `api/.env.example` to `api/.env` and set a private `JWT_SECRET` (at least 32 random characters).
2. Install backend dependencies with `npm install`; run `npx prisma generate`, `npx prisma migrate dev`, and `npx prisma db seed`.
3. Start the API with `npm run start:dev` (port 3001).
4. Start the frontend with `npm run dev` (port 5173). The frontend uses the real API and stores the access token centrally in `frontend/src/api/http.ts`.
5. Demo accounts use `password123`: `sokha@example.com` (customer), `vanna@example.com` (chef), `ratana@example.com` (admin).

Protected API calls must include `Authorization: Bearer <accessToken>`. Missing/invalid/expired tokens return 401; valid tokens with insufficient roles or ownership return 403.
