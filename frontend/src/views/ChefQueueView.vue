<script setup lang="ts">
import { onMounted } from 'vue'
import { ORDERS_PAGE_SIZE, useOrdersStore } from '@/stores/orders'
import AppPager from '@/components/AppPager.vue'
import OrderCard from '@/components/OrderCard.vue'
import StatePanel from '@/components/StatePanel.vue'

const orders = useOrdersStore()

// The server gives a chef the active queue (pending, preparing, ready), and an admin every order.
onMounted(() => {
  orders.actionError = ''
  orders.load(1)
})
</script>

<template>
  <h1>Chef queue</h1>
  <p v-if="orders.actionError" class="notice error" role="alert">{{ orders.actionError }}</p>
  <StatePanel
    :status="orders.status"
    :error="orders.error"
    :is-empty="orders.orders.length === 0"
    empty-text="No orders to cook right now."
    @retry="orders.load()"
  >
    <div class="order-list">
      <OrderCard
        v-for="order in orders.orders"
        :key="order.id"
        :order="order"
        mode="chef"
        @advance="orders.advance"
      />
    </div>
    <AppPager :page="orders.page" :page-size="ORDERS_PAGE_SIZE" :total="orders.total" @go="orders.load" />
  </StatePanel>
</template>
