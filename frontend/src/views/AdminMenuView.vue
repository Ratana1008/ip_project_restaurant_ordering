<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { LoadStatus, MenuItem, MenuItemInput } from '@/types'
import { createMenuItem, deleteMenuItem, manageMenuItems, updateMenuItem } from '@/api/menuItems'
import { useMenuStore } from '@/stores/menu'
import { errorMessage } from '@/utils/errorMessage'
import { formatPrice } from '@/utils/orderStatus'
import AppPager from '@/components/AppPager.vue'
import MenuItemForm from '@/components/MenuItemForm.vue'
import StatePanel from '@/components/StatePanel.vue'

const PAGE_SIZE = 8
const menu = useMenuStore()

// State owned here: the admin's list and the add/edit form.
const items = ref<MenuItem[]>([])
const total = ref(0)
const page = ref(1)
const status = ref<LoadStatus>('idle')
const error = ref('')
const showForm = ref(false)
const editing = ref<MenuItem | null>(null)
const formError = ref('')
const saving = ref(false)
const message = ref('')
const actionError = ref('')

async function load(nextPage = page.value) {
  page.value = nextPage
  status.value = 'loading'
  error.value = ''
  try {
    const result = await manageMenuItems({ page: nextPage, pageSize: PAGE_SIZE })
    items.value = result.items
    total.value = result.total
    status.value = 'success'
  } catch (e) {
    error.value = errorMessage(e)
    status.value = 'error'
  }
}

onMounted(() => {
  load(1)
  menu.loadCategories()
})

const categoryName = (id: number) => menu.categories.find((c) => c.id === id)?.name ?? ''

function openForm(item: MenuItem | null) {
  editing.value = item
  formError.value = ''
  message.value = ''
  showForm.value = true
}

function closeForm() {
  showForm.value = false
  editing.value = null
}

async function save(input: MenuItemInput) {
  saving.value = true
  formError.value = ''
  try {
    if (editing.value) await updateMenuItem(editing.value.id, input)
    else await createMenuItem(input)
    message.value = editing.value ? 'Menu item saved.' : 'Menu item added.'
    closeForm()
    await load()
  } catch (e) {
    formError.value = errorMessage(e)
  } finally {
    saving.value = false
  }
}

async function remove(item: MenuItem) {
  if (!window.confirm(`Delete "${item.name}"?`)) return
  actionError.value = ''
  message.value = ''
  try {
    const hidden = await deleteMenuItem(item.id)
    message.value = hidden
      ? `"${item.name}" is used in past orders, so it was hidden instead of deleted.`
      : `"${item.name}" was deleted.`
    await load()
  } catch (e) {
    actionError.value = errorMessage(e)
  }
}
</script>

<template>
  <div class="page-head">
    <h1>Manage menu</h1>
    <button v-if="!showForm" type="button" @click="openForm(null)">Add item</button>
  </div>
  <p v-if="message" class="notice" role="status">{{ message }}</p>
  <p v-if="actionError" class="notice error" role="alert">{{ actionError }}</p>

  <MenuItemForm
    v-if="showForm"
    :key="editing?.id ?? 'new'"
    :categories="menu.categories"
    :item="editing"
    :error="formError"
    :busy="saving"
    @save="save"
    @cancel="closeForm"
  />

  <StatePanel
    :status="status"
    :error="error"
    :is-empty="items.length === 0"
    empty-text="The menu is empty. Add the first item."
    @retry="load()"
  >
    <div class="table-wrap">
      <table class="admin-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Category</th>
            <th>Price</th>
            <th>Available</th>
            <th><span class="visually-hidden">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in items" :key="item.id">
            <td>{{ item.name }}</td>
            <td>{{ categoryName(item.categoryId) }}</td>
            <td>{{ formatPrice(item.price) }}</td>
            <td>{{ item.isAvailable ? 'Yes' : 'No' }}</td>
            <td class="row-actions">
              <button type="button" class="secondary" @click="openForm(item)">Edit</button>
              <button type="button" class="danger" @click="remove(item)">Delete</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <AppPager :page="page" :page-size="PAGE_SIZE" :total="total" @go="load" />
  </StatePanel>
</template>
