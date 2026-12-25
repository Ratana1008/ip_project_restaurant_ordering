# Component trees

Rule used everywhere: props go down, events go up. The view owns the state; child components only display it and emit events.

Shared helpers: `src/utils/orderStatus.ts` (`nextStatus`, `canCancel`, `formatPrice`). Types are in `src/types.ts`, sample data in `src/data/`.

## Screen 1: Menu (`/menu`, wireframe 01)

```
MenuView
├── CategoryFilter
├── MenuItemCard (one per visible item)
└── CartSummary
```

| Component | Props | Events | State it owns |
|---|---|---|---|
| MenuView | none | none | `selectedCategoryId` (number or null), `cart` (CartLine[]), `confirmation` (string). Computed: `visibleItems` (available + matching category) |
| CategoryFilter | `categories: Category[]`, `selectedId: number \| null` | `select(categoryId: number \| null)` | none |
| MenuItemCard | `item: MenuItem` | `add(item: MenuItem)` | none |
| CartSummary | `lines: CartLine[]` | `remove(menuItemId: number)`, `place()` | none. Computed `total` is display only; the server calculates the real total |

## Screen 2: My orders (`/my-orders`, wireframe 02)

```
MyOrdersView
└── OrderCard (one per order)
    └── StatusBadge
```

| Component | Props | Events | State it owns |
|---|---|---|---|
| MyOrdersView | none | none | `orders` (Order[]). Computed `myOrders` (only the signed-in customer's orders) |
| OrderCard | `order: Order`, `menuItems: MenuItem[]`, `mode: 'customer' \| 'chef'` | `cancel(orderId)`, `advance(orderId)` | none |
| StatusBadge | `status: OrderStatus` | none | none |

In customer mode the Cancel button only shows while the status is `pending` (story 7).

## Screen 3: Chef queue (`/chef`, wireframe 03)

```
ChefQueueView
└── OrderCard (mode = "chef")
    └── StatusBadge
```

| Component | Props | Events | State it owns |
|---|---|---|---|
| ChefQueueView | none | none | `orders` (Order[]). Computed `activeOrders` (pending, preparing, ready) |
| OrderCard | same as above | `advance(orderId)` | none |

`advance` moves the status one step: pending, preparing, ready, completed (story 5). Ready orders stay in the queue so the chef can mark them completed.

## Screens 4 and 5: Login and Register (`/login`, `/register`, wireframe 04)

```
LoginView      (form: email, password)
RegisterView   (form: name, email, password)
```

| Component | Props | Events | State it owns |
|---|---|---|---|
| LoginView | none | none | `email`, `password`, `touched`, `submitted`, `formError`, `busy`. Computed field errors from `validateLogin` |
| RegisterView | none | none | `name`, `email`, `password`, `touched`, `submitted`, `formError`, `busy`. Computed field errors from `validateRegister` |

A field error shows after the field is left once, or after a submit attempt. Server errors (wrong password, email already used) show above the form. After success the user goes back to the page the guard interrupted, or to `/menu` (customer) or `/chef` (chef, admin).

## Screen 6: Admin menu (wireframe 05, not built yet)

Planned: `AdminMenuView` owns the item list and the edit form, with `MenuItemRow` (props: `item`, `category`; events: `edit`, `delete`). The API for it already exists (`/menu-items/manage` and the admin routes).

## Data, stores and auth (M1 to M3)

Data comes from the Nest API through `src/api/` and lives in Pinia stores. The views own only UI state (selected category, cart, form fields). Every page that loads data uses `StatePanel` for the loading, error, empty and success states.

| Piece | Props | Events | State it owns |
|---|---|---|---|
| StatePanel | `status: LoadStatus`, `error: string`, `isEmpty: boolean`, `emptyText: string` | `retry()` | none |
| CartSummary | `lines: CartLine[]`, `busy?: boolean` | `remove(menuItemId)`, `place()` | none |
| MenuItemCard | `item: MenuItem` | `add(item)` | none. Has a Details link to `/menu/:id` |
| MenuItemDetailView (`/menu/:id`) | `id: string` (route param) | none | `item`, `status`, `error` |
| NotFoundView (catch-all) | none | none | none |

Stores:
- `auth`: `user`, `isLoggedIn`, `role`, `login`, `register`, `logout`. The token itself is read and written only in `src/api/token.ts`, and added to every request only in `src/api/http.ts`.
- `menu`: `items`, `categories`, `status`, `error`, `load`.
- `orders`: `orders`, `status`, `error`, `actionError`, `busy`, `load`, `place`, `cancel`, `advance`.

Route guard (`src/router/index.ts`):
- `/login` and `/register`: only for logged-out visitors (`guestOnly`).
- `/my-orders`: logged in and role `customer`.
- `/chef`: logged in and role `chef` or `admin`.
- Logged out on a protected page goes to `/login?redirect=...`. The wrong role goes to `/menu`.
- If the API answers 401 while a token is stored (expired), the app logs out and goes to the login page.

The guard only hides pages. The API enforces the same rules with 401 and 403.

## M4 changes: pages, search and the admin menu

Lists now come from the API one page at a time (`{ items, total, page, pageSize }`). The stores keep the current page and what was asked for (search text, category), and ask the server again when it changes. An order line now carries its menu item name, so `OrderCard` no longer needs the menu list.

| Piece | Props | Events | State it owns |
|---|---|---|---|
| AppPager | `page: number`, `pageSize: number`, `total: number` | `go(page)` | none. Draws nothing when everything fits on one page |
| OrderCard | `order: Order`, `mode: 'customer' \| 'chef'` | `cancel(orderId)`, `advance(orderId)` | none |
| MenuItemForm | `categories: Category[]`, `item: MenuItem \| null`, `error?: string`, `busy?: boolean` | `save(input: MenuItemInput)`, `cancel()` | the form fields, `submitted`. Computed field errors from `validateMenuItem` |
| MenuView (`/menu`) | none | none | `searchText` (the box), `cart`, `confirmation`. The search, category and page sent to the server are in the `menu` store |
| MyOrdersView, ChefQueueView | none | none | none. The page and the orders are in the `orders` store |
| AdminMenuView (`/admin/menu`) | none | none | `items`, `total`, `page`, `status`, `error`, `showForm`, `editing`, `formError`, `saving`, `message`, `actionError` |

Screen 6 (Admin menu, wireframe 05) is built. Admin can add, edit and delete menu items. Deleting an item that past orders use hides it instead, and the page says so.

Route guard: `/admin/menu` needs the role `admin`. Search typing waits 300 ms after the last key, so one search is one request, and only the newest answer is shown.

Tests: `MenuView.spec.ts` mounts the whole app on a fake `fetch` and checks the Menu page like a user would (first page, category, debounced search, next page, empty list, error and retry, ordering logged out and logged in).
