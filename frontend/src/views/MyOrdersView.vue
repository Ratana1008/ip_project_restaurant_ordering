<script setup lang="ts">
import { onMounted } from 'vue'
import { ORDERS_PAGE_SIZE, useOrdersStore } from '@/stores/orders'
import AppPager from '@/components/AppPager.vue'
import OrderCard from '@/components/OrderCard.vue'
import StatePanel from '@/components/StatePanel.vue'

const orders = useOrdersStore()

// Story 4: a customer sees only their own orders. The server filters them by the token.
onMounted(() => {
  orders.actionError = ''
  orders.load(1)
})
</script>

<template>
  <h1>My orders</h1>
  <p v-if="orders.actionError" class="notice error" role="alert">{{ orders.actionError }}</p>
  <StatePanel
    :status="orders.status"
    :error="orders.error"
    :is-empty="orders.orders.length === 0"
    empty-text="You have not placed an order yet."
    @retry="orders.load()"
  >
    <div class="order-list">
      <OrderCard
        v-for="order in orders.orders"
        :key="order.id"
        :order="order"
        mode="customer"
        @cancel="orders.cancel"
      />
    </div>
    <AppPager :page="orders.page" :page-size="ORDERS_PAGE_SIZE" :total="orders.total" @go="orders.load" />
  </StatePanel>
</template>
