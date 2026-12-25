<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import type { CartLine, MenuItem } from '@/types'
import { useAuthStore } from '@/stores/auth'
import { PAGE_SIZE, useMenuStore } from '@/stores/menu'
import { useOrdersStore } from '@/stores/orders'
import AppPager from '@/components/AppPager.vue'
import CategoryFilter from '@/components/CategoryFilter.vue'
import MenuItemCard from '@/components/MenuItemCard.vue'
import CartSummary from '@/components/CartSummary.vue'
import StatePanel from '@/components/StatePanel.vue'

const auth = useAuthStore()
const menu = useMenuStore()
const orders = useOrdersStore()
const router = useRouter()

// State owned here: the text in the search box and the cart.
// The search, category and page the server was asked for live in the menu store.
const searchText = ref(menu.q)
const cart = ref<CartLine[]>([])
const confirmation = ref('')

const emptyText = computed(() =>
  menu.q ? `No items match "${menu.q}".` : 'No items in this category.',
)

// Wait until the customer stops typing, so one search is one request
let timer: ReturnType<typeof setTimeout> | undefined
function onSearchInput(event: Event) {
  searchText.value = (event.target as HTMLInputElement).value
  clearTimeout(timer)
  timer = setTimeout(() => menu.search(searchText.value), 300)
}
onBeforeUnmount(() => clearTimeout(timer))

onMounted(() => {
  orders.actionError = ''
  menu.load()
})

function addToCart(item: MenuItem) {
  confirmation.value = ''
  const line = cart.value.find((l) => l.menuItem.id === item.id)
  if (line) line.quantity += 1
  else cart.value.push({ menuItem: item, quantity: 1 })
}

function removeFromCart(menuItemId: number) {
  cart.value = cart.value.filter((l) => l.menuItem.id !== menuItemId)
}

async function placeOrder() {
  if (!auth.isLoggedIn) {
    router.push({ name: 'login', query: { redirect: '/menu' } })
    return
  }
  if (auth.role !== 'customer') {
    orders.actionError = 'Only customers can place orders.'
    return
  }
  const ok = await orders.place(cart.value)
  if (ok) {
    cart.value = []
    confirmation.value = 'Order placed. Follow it under My orders.'
  }
}
</script>

<template>
  <h1>Menu</h1>
  <p v-if="confirmation" class="notice" role="status">{{ confirmation }}</p>
  <p v-if="orders.actionError" class="notice error" role="alert">{{ orders.actionError }}</p>
  <div class="menu-layout">
    <section>
      <label class="visually-hidden" for="menu-search">Search the menu</label>
      <input
        id="menu-search"
        type="search"
        class="search"
        placeholder="Search the menu"
        :value="searchText"
        @input="onSearchInput"
      />
      <CategoryFilter
        :categories="menu.categories"
        :selected-id="menu.categoryId"
        @select="menu.selectCategory"
      />
      <StatePanel
        :status="menu.status"
        :error="menu.error"
        :is-empty="menu.items.length === 0"
        :empty-text="emptyText"
        @retry="menu.load()"
      >
        <div class="item-grid">
          <MenuItemCard v-for="item in menu.items" :key="item.id" :item="item" @add="addToCart" />
        </div>
        <AppPager :page="menu.page" :page-size="PAGE_SIZE" :total="menu.total" @go="menu.goTo" />
      </StatePanel>
    </section>
    <CartSummary :lines="cart" :busy="orders.busy" @remove="removeFromCart" @place="placeOrder" />
  </div>
</template>
