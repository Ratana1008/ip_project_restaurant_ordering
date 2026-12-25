import { request } from './http'
import type { MenuItem } from '@/types'

export function listMenuItems() {
  return request<MenuItem[]>('/menu-items')
}

export function getMenuItem(id: number) {
  return request<MenuItem>(`/menu-items/${id}`)
}