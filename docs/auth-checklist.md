# End-to-end authentication test checklist

Use the seeded accounts (password `password123`) after running `npx prisma db seed`.

## 1. Public registration and login

- `POST /auth/register` with `{ "name": "Test User", "email": "test@example.com", "password": "password123" }` returns 201 with `accessToken`, `tokenType`, and a safe `user` object.
- The new user has role `customer`, even if a client tries to submit a `role` field (unknown fields are rejected by validation).
- Registering the same email again returns 409.
- `POST /auth/login` with a correct email/password returns 200 and a JWT.
- A wrong password returns 401.
- The database stores an Argon2id encoded password hash; API responses never include `passwordHash`.

## 2. JWT guard

- `GET /orders` without an Authorization header returns 401.
- `GET /orders` with an invalid or expired Bearer token returns 401.
- `GET /auth/me` with a valid token returns the matching user without password data.

## 3. Role guard and ownership

- A customer token can `POST /orders` and the API assigns `userId` from the token.
- A customer token cannot `PATCH /orders/1/status`; it returns 403.
- A chef token can `PATCH /orders/1/status` to the next valid status.
- A chef token cannot `POST /orders/1/cancel`; it returns 403.
- A customer can only read/cancel their own order. Accessing another customer's order returns 403.
- A non-admin token cannot create/update/delete categories or menu items; it returns 403.
- An admin token can manage categories/menu items and can view all orders.

## 4. Vue application

- Start the API on port 3001 and Vue on port 5173.
- Open `/my-orders` while logged out; the router redirects to `/login`.
- Log in as a customer; the app stores the access token in the shared HTTP module and sends `Authorization: Bearer ...` on protected requests.
- Refresh the browser; `/auth/me` restores the session.
- Log out; the token is cleared and protected pages redirect to login.
- Log in as chef; the Chef queue is visible. A customer is redirected away from `/chef`.
