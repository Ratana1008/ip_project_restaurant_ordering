import { ref } from 'vue'
import { defineStore } from 'pinia'
import type { CartLine, LoadStatus, Order } from '@/types'
import { cancelOrder, createOrder, listOrders, updateOrderStatus } from '@/api/orders'
import { nextStatus } from '@/utils/orderStatus'
import { errorMessage } from '@/utils/errorMessage'

export const ORDERS_PAGE_SIZE = 6

export const useOrdersStore = defineStore('orders', () => {
  const orders = ref<Order[]>([])
  const total = ref(0)
  const page = ref(1)
  const status = ref<LoadStatus>('idle')
  const error = ref('')
  // Errors from actions (place, cancel, advance), shown as a notice above the list.
  const actionError = ref('')
  const busy = ref(false)

  // The server decides which orders you may see: a customer's own, the chef's queue, or all for an admin.
  async function load(nextPage = page.value) {
    page.value = nextPage
    status.value = 'loading'
    error.value = ''
    try {
      const result = await listOrders({ page: nextPage, pageSize: ORDERS_PAGE_SIZE })
      orders.value = result.items
      total.value = result.total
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
      total.value += 1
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

  return { orders, total, page, status, error, actionError, busy, load, place, cancel, advance }
})
