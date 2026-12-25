export type Role = 'customer' | 'chef' | 'admin'

export type OrderStatus = 'pending' | 'preparing' | 'ready' | 'completed' | 'cancelled'

// Used by every page that loads data: idle -> loading -> success or error.
export type LoadStatus = 'idle' | 'loading' | 'error' | 'success'

export interface User {
  id: number
  name: string
  email: string
  role: Role
}

export interface Category {
  id: number
  name: string
}

export interface MenuItem {
  id: number
  name: string
  description: string
  price: number
  categoryId: number
  // Owned by the admin (see docs/proposal.md). Customers only get available items.
  isAvailable: boolean
}

// What the admin form sends to create or change a menu item.
export interface MenuItemInput {
  name: string
  description: string
  price: number
  categoryId: number
  isAvailable: boolean
}

export interface OrderItem {
  id: number
  orderId: number
  menuItemId: number
  quantity: number
  // Price at the time of ordering, so old orders keep their original total.
  unitPrice: number
  // Sent by the API so the page can show the name without another request.
  menuItem: { id: number; name: string }
}

export interface Order {
  id: number
  userId: number
  status: OrderStatus
  total: number
  createdAt: string
  // Returned by the API inside every order.
  orderItems: OrderItem[]
}

// Front-end only: a line in the cart before the order is placed.
export interface CartLine {
  menuItem: MenuItem
  quantity: number
}

// What POST /auth/register and POST /auth/login return.
export interface AuthResponse {
  accessToken: string
  user: User
}

// The shape of every list from the API: one page of items and enough to draw the pager.
export interface Page<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}
