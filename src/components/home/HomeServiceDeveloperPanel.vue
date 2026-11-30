<script setup>
import { computed, ref, watch } from 'vue'
import HomeCodeBlock from '@/components/home/HomeCodeBlock.vue'

const props = defineProps({
  tabs: {
    type: Array,
    required: true,
  },
})

const emit = defineEmits(['pill-change'])

const activeId = ref(props.tabs[0]?.id || '')
const activeTab = computed(
  () => props.tabs.find((tab) => tab.id === activeId.value) || props.tabs[0],
)

watch(
  () => props.tabs,
  (tabs) => {
    if (!tabs.some((tab) => tab.id === activeId.value)) {
      activeId.value = tabs[0]?.id || ''
    }
  },
)

function selectPill(id) {
  if (activeId.value === id) return
  activeId.value = id
  emit('pill-change', id)
}
</script>

<template>
  <div class="min-w-0">
    <div class="flex flex-wrap gap-2">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        class="rounded-full px-5 py-2 text-sm font-semibold transition-colors"
        :class="
          activeId === tab.id
            ? 'bg-primary text-primary-foreground'
            : 'bg-foreground/5 text-muted-foreground hover:bg-foreground/10 hover:text-foreground'
        "
        @click="selectPill(tab.id)"
      >
        {{ tab.label }}
      </button>
    </div>

    <div
      :key="activeId"
      class="mt-8 grid min-w-0 items-start gap-10 lg:grid-cols-[5fr_7fr]"
    >
      <div class="min-w-0">
        <h3 class="text-2xl font-extrabold tracking-tight md:text-3xl">
          {{ activeTab.title }}
        </h3>
        <div class="mt-6 space-y-5">
          <div v-for="(point, index) in activeTab.points" :key="`${activeTab.id}-${index}`">
            <h4 v-if="point.title" class="text-lg font-bold tracking-tight">
              {{ point.title }}
            </h4>
            <p
              class="mt-2 leading-relaxed text-muted-foreground"
              :class="point.nowrap ? 'whitespace-nowrap' : 'max-w-lg'"
            >
              {{ point.body }}
            </p>
          </div>
        </div>
      </div>

      <div v-if="activeTab.code" class="min-w-0">
        <HomeCodeBlock :code="activeTab.code" :language="activeTab.language" />
      </div>
    </div>
  </div>
</template>
