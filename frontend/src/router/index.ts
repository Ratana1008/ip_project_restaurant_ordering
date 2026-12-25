import { createRouter, createWebHistory, type RouterHistory } from 'vue-router'
import type { Role } from '@/types'
import { useAuthStore } from '@/stores/auth'
import MenuView from '@/views/MenuView.vue'
import MenuItemDetailView from '@/views/MenuItemDetailView.vue'
import MyOrdersView from '@/views/MyOrdersView.vue'
import ChefQueueView from '@/views/ChefQueueView.vue'
import LoginView from '@/views/LoginView.vue'
import AdminMenuView from '@/views/AdminMenuView.vue'
import RegisterView from '@/views/RegisterView.vue'
import NotFoundView from '@/views/NotFoundView.vue'

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    guestOnly?: boolean
    roles?: Role[]
  }
}

// A function, so a test can build a fresh router with an in-memory history
export function makeRouter(history: RouterHistory) {
  const router = createRouter({
    history,
    routes: [
      { path: '/', redirect: '/menu' },
      { path: '/menu', name: 'menu', component: MenuView },
      { path: '/menu/:id', name: 'menu-item', component: MenuItemDetailView, props: true },
      { path: '/login', name: 'login', component: LoginView, meta: { guestOnly: true } },
      { path: '/register', name: 'register', component: RegisterView, meta: { guestOnly: true } },
      {
        path: '/my-orders',
        name: 'my-orders',
        component: MyOrdersView,
        meta: { requiresAuth: true, roles: ['customer'] },
      },
      {
        path: '/chef',
        name: 'chef',
        component: ChefQueueView,
        meta: { requiresAuth: true, roles: ['chef', 'admin'] },
      },
      {
        path: '/admin/menu',
        name: 'admin-menu',
        component: AdminMenuView,
        meta: { requiresAuth: true, roles: ['admin'] },
      },
      { path: '/:pathMatch(.*)*', name: 'not-found', component: NotFoundView },
    ],
  })

  // Guard: logged-in users skip login and register; logged-out visitors go to the login page;
  // the wrong role goes back to the menu. This only hides pages. The API enforces the same rules (401, 403).
  router.beforeEach((to) => {
    const auth = useAuthStore()
    if (to.meta.guestOnly && auth.isLoggedIn) return { name: 'menu' }
    if (to.meta.requiresAuth && !auth.isLoggedIn) {
      return { name: 'login', query: { redirect: to.fullPath } }
    }
    if (to.meta.roles && (!auth.role || !to.meta.roles.includes(auth.role))) {
      return { name: 'menu' }
    }
  })

  return router
}

export default makeRouter(createWebHistory(import.meta.env.BASE_URL))
