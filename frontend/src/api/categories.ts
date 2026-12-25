import { request } from './http'
import type { Category, Page } from '@/types'

// The menu has a handful of categories, so one big page is enough for the filter chips.
export async function listCategories(): Promise<Category[]> {
  const page = await request<Page<Category>>('/categories?pageSize=50')
  return page.items
}
