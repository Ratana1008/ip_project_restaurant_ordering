<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Category, MenuItem, MenuItemInput } from '@/types'
import { validateMenuItem } from '@/utils/validation'

// The parent gives the form a :key, so it starts fresh every time it is opened.
const props = defineProps<{
  categories: Category[]
  item: MenuItem | null // null = adding a new item
  error?: string
  busy?: boolean
}>()

const emit = defineEmits<{
  save: [input: MenuItemInput]
  cancel: []
}>()

// State owned here: the form fields and whether a submit was tried.
const name = ref(props.item?.name ?? '')
const description = ref(props.item?.description ?? '')
const price = ref(props.item ? String(props.item.price) : '')
const categoryId = ref<number | null>(props.item?.categoryId ?? null)
const isAvailable = ref(props.item?.isAvailable ?? true)
const submitted = ref(false)

const errors = computed(() =>
  validateMenuItem({
    name: name.value,
    description: description.value,
    price: price.value,
    categoryId: categoryId.value,
  }),
)
const show = (message?: string) => (submitted.value ? message : undefined)

function onSubmit() {
  submitted.value = true
  if (Object.keys(errors.value).length > 0) return
  emit('save', {
    name: name.value.trim(),
    description: description.value.trim(),
    price: Number(price.value),
    categoryId: categoryId.value as number,
    isAvailable: isAvailable.value,
  })
}
</script>

<template>
  <form class="form wide" novalidate @submit.prevent="onSubmit">
    <h2>{{ item ? 'Edit menu item' : 'Add a menu item' }}</h2>
    <p v-if="error" class="field-error" role="alert">{{ error }}</p>

    <div class="field">
      <label for="item-name">Name</label>
      <input id="item-name" v-model="name" type="text" :aria-invalid="!!show(errors.name)" />
      <p v-if="show(errors.name)" class="field-error">{{ errors.name }}</p>
    </div>

    <div class="field">
      <label for="item-description">Description (optional)</label>
      <input id="item-description" v-model="description" type="text" :aria-invalid="!!show(errors.description)" />
      <p v-if="show(errors.description)" class="field-error">{{ errors.description }}</p>
    </div>

    <div class="field">
      <label for="item-price">Price</label>
      <input id="item-price" v-model="price" type="text" inputmode="decimal" :aria-invalid="!!show(errors.price)" />
      <p v-if="show(errors.price)" class="field-error">{{ errors.price }}</p>
    </div>

    <div class="field">
      <label for="item-category">Category</label>
      <select id="item-category" v-model="categoryId" :aria-invalid="!!show(errors.categoryId)">
        <option :value="null">Choose a category</option>
        <option v-for="category in categories" :key="category.id" :value="category.id">
          {{ category.name }}
        </option>
      </select>
      <p v-if="show(errors.categoryId)" class="field-error">{{ errors.categoryId }}</p>
    </div>

    <label class="check">
      <input v-model="isAvailable" type="checkbox" /> Available to customers
    </label>

    <div class="form-actions">
      <button type="submit" :disabled="busy">{{ busy ? 'Saving…' : 'Save' }}</button>
      <button type="button" class="secondary" @click="emit('cancel')">Cancel</button>
    </div>
  </form>
</template>
