import { request } from './http'
import { toQueryString } from './query'
import type { MenuItem, MenuItemInput, Page } from '@/types'

export interface MenuQuery {
  q?: string
  categoryId?: number | null
  page?: number
  pageSize?: number
}

// Customers: only available items, with search, category filter and paging.
export function listMenuItems(query: MenuQuery = {}) {
  return request<Page<MenuItem>>(`/menu-items${toQueryString({ ...query })}`)
}

// Admin: every item, including the unavailable ones.
export function manageMenuItems(query: MenuQuery = {}) {
  return request<Page<MenuItem>>(`/menu-items/manage${toQueryString({ ...query })}`)
}

export function getMenuItem(id: number) {
  return request<MenuItem>(`/menu-items/${id}`)
}

export function createMenuItem(input: MenuItemInput) {
  return request<MenuItem>('/menu-items', { method: 'POST', body: JSON.stringify(input) })
}

export function updateMenuItem(id: number, input: MenuItemInput) {
  return request<MenuItem>(`/menu-items/${id}`, { method: 'PATCH', body: JSON.stringify(input) })
}

// 204 (nothing back) when deleted. 200 with the item when it was only hidden,
// because past orders use it.
export function deleteMenuItem(id: number) {
  return request<MenuItem | undefined>(`/menu-items/${id}`, { method: 'DELETE' })
}
