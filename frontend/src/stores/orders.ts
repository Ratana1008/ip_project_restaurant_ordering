import { ref } from 'vue'
import { defineStore } from 'pinia'
import type { CartLine, LoadStatus, Order } from '@/types'
import { cancelOrder, createOrder, listOrders, updateOrderStatus } from '@/api/orders'
import { nextStatus } from '@/utils/orderStatus'
import { errorMessage } from '@/utils/errorMessage'

export const useOrdersStore = defineStore('orders', () => {
  const orders = ref<Order[]>([])
  const status = ref<LoadStatus>('idle')
  const error = ref('')
  // Errors from actions (place, cancel, advance), shown as a notice above the list.
  const actionError = ref('')
  const busy = ref(false)

  async function load() {
    status.value = 'loading'
    error.value = ''
    try {
      orders.value = await listOrders()
      status.value = 'success'
    } catch (e) {
      error.value = errorMessage(e)
      status.value = 'error'
    }
  }

  async function place(lines: CartLine[]): Promise<boolean> {
    actionError.value = ''
    busy.value = true
    try {
      orders.value.unshift(await createOrder(lines))
      return true
    } catch (e) {
      actionError.value = errorMessage(e)
      return false
    } finally {
      busy.value = false
    }
  }

  function replace(updated: Order) {
    const i = orders.value.findIndex((o) => o.id === updated.id)
    if (i !== -1) orders.value[i] = updated
  }

  async function cancel(orderId: number) {
    actionError.value = ''
    try {
      replace(await cancelOrder(orderId))
    } catch (e) {
      actionError.value = errorMessage(e) // for example 409: the order is already preparing
    }
  }

  async function advance(orderId: number) {
    actionError.value = ''
    const order = orders.value.find((o) => o.id === orderId)
    const next = order ? nextStatus(order.status) : null
    if (!next) return
    try {
      replace(await updateOrderStatus(orderId, next))
    } catch (e) {
      actionError.value = errorMessage(e)
    }
  }

  return { orders, status, error, actionError, busy, load, place, cancel, advance }
})
