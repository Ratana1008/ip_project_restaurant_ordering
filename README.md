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
  db.json               fake API data (json-server)
  src/types.ts          entities
  src/api/              http.ts + one file per resource
  src/stores/           auth, menu, orders (Pinia)
  src/views/            MenuView, MyOrdersView, ChefQueueView
  src/components/       CategoryFilter, MenuItemCard, CartSummary, OrderCard, StatusBadge
```

## How to run it
You need two terminals, both inside `frontend/`.
```
npm install
npm run api      # terminal 1: json-server on http://localhost:3000 (reads db.json)
npm run dev      # terminal 2: the Vue app on http://localhost:5173
```
Other commands: `npm run test:unit`, `npm run lint`, `npm run type-check`.

The API URL can be changed with `VITE_API_URL` (see `frontend/.env.example`).

Demo accounts (any password of 8+ characters): `sokha@example.com` (customer), `vanna@example.com` (chef), `ratana@example.com` (admin).

To reset the data, restore it with `git checkout frontend/db.json`.

## API (json-server)
`db.json` has one array per entity: `users`, `categories`, `menuItems`, `orders`, `orderItems`. They link by ids (`menuItems.categoryId`, `orders.userId`, `orderItems.orderId`, `orderItems.menuItemId`). Orders are read with `?_embed=orderItems`. One file per resource is in `src/api/`, all built on `src/api/http.ts`.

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

Until week 8 the API identifies the caller with the header `X-User-Id`. The seed creates users in this order: 1 Sokha, 2 Dara (customers), 3 Chef Vanna, 4 Ratana (admin), 5 Bopha, 6 Sophea (customers). The seed orders have ids 1 to 8: order 1 is Sokha's and pending, order 2 is Dara's and preparing, order 3 is Sokha's and ready.

Try it in PowerShell. Success cases use `Invoke-RestMethod` (it handles the JSON quotes correctly):
```
Invoke-RestMethod http://localhost:3001/menu-items
Invoke-RestMethod http://localhost:3001/orders -Headers @{"X-User-Id"="3"}
Invoke-RestMethod -Method Post -Uri http://localhost:3001/orders -Headers @{"X-User-Id"="1"} -ContentType "application/json" -Body '{"items":[{"menuItemId":5,"quantity":2}]}'
Invoke-RestMethod -Method Patch -Uri http://localhost:3001/orders/1/status -Headers @{"X-User-Id"="3"} -ContentType "application/json" -Body '{"status":"preparing"}'
```
The third command places 2 × Beef lok lak, so the returned `total` is 16. The fourth moves order 1 to `preparing`.

Error cases use `curl.exe -i` so you can see the status code (these need no body):
```
curl.exe -i http://localhost:3001/orders                                      # 401 no login
curl.exe -i -X POST -H "X-User-Id: 1" http://localhost:3001/orders/2/cancel   # 403 not your order
curl.exe -i -X POST -H "X-User-Id: 3" http://localhost:3001/orders/1/cancel   # 403 a chef cannot cancel
curl.exe -i -X POST -H "X-User-Id: 1" http://localhost:3001/orders/3/cancel   # 409 order 3 is already ready
curl.exe -i http://localhost:3001/menu-items/999                              # 404
```
After a successful cancel of order 1 (`-X POST -H "X-User-Id: 1" .../orders/1/cancel`, 200), the same call again gives 409.

To look at the data: `npx prisma studio`. To start over: `docker compose down -v`, then repeat steps 1, 4 and 5.

Never commit `.env`. Commit `.env.example` and the whole `api/prisma/migrations/` folder.

The frontend still uses json-server (`npm run api` in `frontend/`, port 3000). The Nest API runs on port 3001, so both can run together. Connecting the frontend to the Nest API comes later.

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
