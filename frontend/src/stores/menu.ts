import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { Category, LoadStatus, MenuItem } from '@/types'
import { listMenuItems } from '@/api/menuItems'
import { listCategories } from '@/api/categories'
import { errorMessage } from '@/utils/errorMessage'

export const PAGE_SIZE = 6

export const useMenuStore = defineStore('menu', () => {
  const items = ref<MenuItem[]>([])
  const categories = ref<Category[]>([])
  const total = ref(0)
  // What the customer asked for. Any change goes back to page 1 and asks the server again.
  const q = ref('')
  const categoryId = ref<number | null>(null)
  const page = ref(1)
  const status = ref<LoadStatus>('idle')
  const error = ref('')

  const pageCount = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))

  // Only the newest request may write the result: a slow old answer must not overwrite a newer one.
  let latest = 0

  async function loadCategories() {
    if (categories.value.length > 0) return
    try {
      categories.value = await listCategories()
    } catch {
      // the item list shows its own error
    }
  }

  async function load() {
    const mine = ++latest
    status.value = 'loading'
    error.value = ''
    try {
      const [result] = await Promise.all([
        listMenuItems({ q: q.value, categoryId: categoryId.value, page: page.value, pageSize: PAGE_SIZE }),
        loadCategories(),
      ])
      if (mine !== latest) return
      items.value = result.items
      total.value = result.total
      status.value = 'success'
    } catch (e) {
      if (mine !== latest) return
      error.value = errorMessage(e)
      status.value = 'error'
    }
  }

  function search(text: string) {
    q.value = text.trim()
    page.value = 1
    return load()
  }

  function selectCategory(id: number | null) {
    categoryId.value = id
    page.value = 1
    return load()
  }

  function goTo(next: number) {
    page.value = next
    return load()
  }

  return {
    items, categories, total, q, categoryId, page, pageCount, status, error,
    load, loadCategories, search, selectCategory, goTo,
  }
})
