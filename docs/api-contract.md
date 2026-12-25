# API contract: Restaurant Ordering System

Base URL: `http://localhost:3001`. All bodies are JSON. Every error has the shape `{ "statusCode": 400, "message": "...", "error": "Bad Request" }` (for 400 from validation, `message` is a list of strings, one per broken rule).

Unknown fields in a body are rejected with 400. Ids in the path must be whole numbers, otherwise 400.

## Login, token and roles

| Role | Can do |
|---|---|
| Public (no login) | register, log in, browse categories, browse available menu items |
| customer | place orders, see own orders, cancel own pending order |
| chef | see the active queue (pending, preparing, ready), move order status forward |
| admin | manage categories and menu items, see all orders, move order status forward |

How login works:
1. `POST /auth/register` or `POST /auth/login` returns `{ "accessToken": "<JWT>", "user": { id, name, email, role } }`.
2. The client sends `Authorization: Bearer <accessToken>` on every protected request. The frontend does this in one place, `src/api/http.ts`.
3. The token is a JWT signed by the server. It holds the user id (`sub`) and `role` and expires after 1 hour by default. It never holds the password.
4. Passwords are hashed with **argon2id** and are never returned by any endpoint.
5. Two guards run on every request, in this order: the **JWT guard** (who are you?) and then the **roles guard** (are you allowed?).

What the two error statuses mean:
- **401 Unauthorized**: no token, a bad or expired token, an unknown user, or wrong login details. The client should log out and show the login page.
- **403 Forbidden**: the token is fine, but this user may not do this. Either the role is wrong, or the user does not own the thing (see the ownership rules below).

## Lists: pages, search and filters

Every list that can grow answers one page at a time, in the same shape:

```json
{ "items": [ ... ], "total": 12, "page": 1, "pageSize": 10 }
```

`total` counts every matching row, not only this page, so a client can draw a pager.

| Query parameter | Meaning | Rules |
|---|---|---|
| `page` | which page, starting at 1 | whole number, 1 or more, default 1 |
| `pageSize` | rows per page | whole number, 1 to 50, default 10 |
| `q` | search text (menu items only): matches the name or the description, ignoring upper and lower case | at most 100 characters |
| `categoryId` | only items of this category (menu items only) | whole number, 1 or more |
| `sort` | sort field (menu items only) | `id` (default), `name` or `price` |
| `order` | sort direction (menu items only) | `asc` (default) or `desc` |
| `available` | only available or only unavailable items (`GET /menu-items/manage` only) | `true` or `false` |
| `status` | only orders with this status (orders only) | one of the 5 statuses |

Search, filters and sorting all work together with paging, and `total` follows the filter. A page past the end is an empty list, not an error. A wrong value (`page=0`, `pageSize=500`, `sort=secret`, `status=bogus`) is a **400**.

## Errors: one shape

Every error from the API, whatever its status, is JSON with the same three fields:

```json
{ "statusCode": 409, "message": "A category with this name already exists.", "error": "Conflict" }
```

`statusCode` equals the HTTP status. `message` is a string, except for a **400** from validation, where it is a list of strings, one per broken rule. Database errors are mapped to the same shape: a unique value that already exists is 409, a row that does not exist is 404, a row that is still in use is 409.

| Status | Meaning |
|---|---|
| 400 | the request is not valid (body, query or id) |
| 401 | no token, a bad or expired token, or wrong login details |
| 403 | logged in, but the role or the ownership rule says no |
| 404 | the thing does not exist (or the route does not) |
| 409 | the request is valid but clashes with the current state (a taken name or email, a status step that is not allowed, a category that still has items) |

## Interactive documentation

Run the API and open **http://localhost:3001/docs** (Swagger UI). Every route is listed with its parameters. Log in with `POST /auth/login`, press **Authorize**, paste the `accessToken`, and the protected routes can be tried from the page. The raw description is at `/docs-json`.

## Resources

### User
| Field | Type | Rules |
|---|---|---|
| id | number | generated |
| name | string | required, 2 to 80 characters, trimmed |
| email | string | required, valid email, max 120, unique, stored lowercase |
| password | string | only in requests: required, 8 to 72 characters. Stored as `passwordHash`, never returned |
| role | `customer` \| `chef` \| `admin` | set by the server. Registration always creates a `customer` |
| createdAt | ISO date | generated and stored, not returned by the API |

### Category
| Field | Type | Rules |
|---|---|---|
| id | number | generated |
| name | string | required, 2 to 40 characters, unique |

### MenuItem
| Field | Type | Rules |
|---|---|---|
| id | number | generated |
| name | string | required, 2 to 100 characters |
| description | string | optional, max 500 characters, default empty |
| price | number | required, 0.01 to 1000, at most 2 decimals |
| categoryId | number | required, must be an existing category |
| isAvailable | boolean | optional, default `true`. **Owned by the admin only** |

### Order
| Field | Type | Rules |
|---|---|---|
| id | number | generated |
| userId | number | set by the server from the caller |
| status | `pending` \| `preparing` \| `ready` \| `completed` \| `cancelled` | starts as `pending`. Moves only in this order: pending, preparing, ready, completed. `cancelled` only from `pending` |
| total | number | calculated by the server from current prices. Never sent by the client |
| createdAt | ISO date | generated |
| orderItems | OrderItem[] | at least 1 |

### OrderItem
| Field | Type | Rules |
|---|---|---|
| id | number | generated |
| orderId | number | set by the server |
| menuItemId | number | required, must exist and be available |
| quantity | number | whole number, 1 to 20 |
| unitPrice | number | copied from the menu item when the order is placed |
| menuItem | `{ id, name }` | returned inside each order line, so a client can show the name without another request |

When placing an order the client sends only `{ "items": [{ "menuItemId": 3, "quantity": 2 }] }`, 1 to 50 lines. If the same item appears twice, the quantities are added.

## Endpoints

| Method | Path | Body | Success | Error statuses | Who |
|---|---|---|---|---|---|
| POST | /auth/register | `{ name, email, password }` | 201 `{ accessToken, user }` | 400 invalid, 409 email already used | public |
| POST | /auth/login | `{ email, password }` | 200 `{ accessToken, user }` | 400 invalid, 401 wrong email or password | public |
| GET | /categories | none. Query: `page`, `pageSize` | 200 `{ items: Category[], total, page, pageSize }` | 400 bad page values | public |
| POST | /categories | `{ name }` | 201 Category | 400, 401, 403, 409 name taken | admin |
| PATCH | /categories/:id | `{ name? }` | 200 Category | 400, 401, 403, 404, 409 name taken | admin |
| DELETE | /categories/:id | none | 204 | 401, 403, 404, 409 still has menu items | admin |
| GET | /menu-items | none. Query: `q`, `categoryId`, `sort`, `order`, `page`, `pageSize` | 200 `{ items: MenuItem[], total, page, pageSize }` (available items only) | 400 bad query values | public |
| GET | /menu-items/manage | none. Query: the same as above, plus `available` | 200 `{ items: MenuItem[], total, page, pageSize }` (including unavailable items) | 400, 401, 403 | admin |
| GET | /menu-items/:id | none | 200 MenuItem | 400, 404 | public |
| POST | /menu-items | `{ name, description?, price, categoryId, isAvailable? }` | 201 MenuItem | 400 (invalid data or unknown category), 401, 403 | admin |
| PATCH | /menu-items/:id | any of the create fields | 200 MenuItem | 400, 401, 403, 404 | admin |
| DELETE | /menu-items/:id | none | 204 if deleted. **200 with the MenuItem if it was only hidden** (it is used in past orders, so `isAvailable` becomes `false`) | 401, 403, 404 | admin |
| POST | /orders | `{ items: [{ menuItemId, quantity }] }` | 201 Order (with `orderItems`, status `pending`) | 400 (no items, quantity below 1, unknown or unavailable item), 401, 403 | customer |
| GET | /orders | none. Query: `status`, `page`, `pageSize` | 200 `{ items: Order[], total, page, pageSize }`, newest first. Customer: own orders. Chef: pending, preparing and ready. Admin: all | 400 bad query values, 401 | any logged-in user |
| GET | /orders/:id | none | 200 Order | 400, 401, 403 (customer, not the owner), 404 | any logged-in user |
| PATCH | /orders/:id/status | `{ status }` | 200 Order | 400 (not a valid status), 401, 403, 404, 409 (not the next status) | chef, admin |
| POST | /orders/:id/cancel | none | 200 Order (status `cancelled`) | 401, 403 (not the owner), 404, 409 (not pending) | customer |

## Which routes return 403

Role rules (the roles guard):

| Route | Allowed roles | Everyone else |
|---|---|---|
| POST, PATCH, DELETE /categories | admin | 403 |
| GET /menu-items/manage, POST, PATCH, DELETE /menu-items | admin | 403 |
| POST /orders | customer | 403 (a chef or admin cannot place orders) |
| PATCH /orders/:id/status | chef, admin | 403 (a customer cannot change status) |
| POST /orders/:id/cancel | customer | 403 |

Ownership rules (checked in the orders service, because they depend on the data):

| Action | Rule | If broken |
|---|---|---|
| POST /orders | the order belongs to the caller. The user id comes from the token, never from the body | not applicable |
| GET /orders | a customer only gets their own orders. A chef gets the active queue. An admin gets all | not applicable |
| GET /orders/:id | a customer may only read their own order. Chef and admin may read any | 403 |
| POST /orders/:id/cancel | only the owner, and only while the order is `pending` | 403 not the owner, 409 not pending |

A request with no token or a bad token always gets 401 before any of these rules run.

## Transactions

- `POST /orders`: reading prices, creating the order and creating all order items happen in one database transaction.
- `DELETE /menu-items/:id`: checking past orders and then deleting or hiding happens in one transaction.
- `PATCH /orders/:id/status` and `POST /orders/:id/cancel` write with a condition on the current status (`WHERE id = ? AND status = ?`), so two requests at the same time cannot both succeed. The loser gets 409.

## Not in this contract yet

- Daily sales summary for the admin (story 8, nice to have).
- Real-time updates (the optional M4 extra). Until then a page shows the orders as of the last time it loaded, and reloads when the user opens it again.
