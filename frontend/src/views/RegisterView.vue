<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { validateRegister } from '@/utils/validation'
import { errorMessage } from '@/utils/errorMessage'
import { landingPath } from '@/utils/redirect'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

// State owned here: the form fields, which fields were touched, and the form-level error.
const name = ref('')
const email = ref('')
const password = ref('')
const touched = reactive({ name: false, email: false, password: false })
const submitted = ref(false)
const formError = ref('')
const busy = ref(false)

const errors = computed(() => validateRegister(name.value, email.value, password.value))
const nameError = computed(() => (touched.name || submitted.value ? errors.value.name : ''))
const emailError = computed(() => (touched.email || submitted.value ? errors.value.email : ''))
const passwordError = computed(() =>
  touched.password || submitted.value ? errors.value.password : '',
)

async function onSubmit() {
  submitted.value = true
  formError.value = ''
  if (errors.value.name || errors.value.email || errors.value.password) return
  busy.value = true
  try {
    await auth.register(name.value, email.value, password.value)
    router.push(landingPath(auth.role ?? 'customer', route.query.redirect))
  } catch (e) {
    formError.value = errorMessage(e) // for example 409: this email is already registered
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <h1>Create an account</h1>
  <form class="form" novalidate @submit.prevent="onSubmit">
    <p v-if="formError" class="field-error" role="alert">{{ formError }}</p>

    <div class="field">
      <label for="name">Name</label>
      <input
        id="name"
        v-model="name"
        type="text"
        autocomplete="name"
        :aria-invalid="!!nameError"
        aria-describedby="name-error"
        @blur="touched.name = true"
      />
      <p v-if="nameError" id="name-error" class="field-error">{{ nameError }}</p>
    </div>

    <div class="field">
      <label for="email">Email</label>
      <input
        id="email"
        v-model="email"
        type="email"
        autocomplete="email"
        :aria-invalid="!!emailError"
        aria-describedby="email-error"
        @blur="touched.email = true"
      />
      <p v-if="emailError" id="email-error" class="field-error">{{ emailError }}</p>
    </div>

    <div class="field">
      <label for="password">Password</label>
      <input
        id="password"
        v-model="password"
        type="password"
        autocomplete="new-password"
        :aria-invalid="!!passwordError"
        aria-describedby="password-error"
        @blur="touched.password = true"
      />
      <p v-if="passwordError" id="password-error" class="field-error">{{ passwordError }}</p>
    </div>

    <button type="submit" :disabled="busy">{{ busy ? 'Creating account…' : 'Register' }}</button>
  </form>
  <p class="muted">Already have an account? <RouterLink to="/login">Log in</RouterLink></p>
</template>
