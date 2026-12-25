<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ page: number; pageSize: number; total: number }>()
const emit = defineEmits<{ go: [page: number] }>()

const pageCount = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))
</script>

<template>
  <nav v-if="pageCount > 1" class="pager" aria-label="Pages">
    <button type="button" class="secondary" :disabled="page <= 1" @click="emit('go', page - 1)">
      Previous
    </button>
    <span>Page {{ page }} of {{ pageCount }}</span>
    <button type="button" class="secondary" :disabled="page >= pageCount" @click="emit('go', page + 1)">
      Next
    </button>
  </nav>
</template>
