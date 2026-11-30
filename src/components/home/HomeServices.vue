<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import ProviderIcon from '@/components/earn/ProviderIcon.vue'
import HomeCodeBlock from '@/components/home/HomeCodeBlock.vue'
import HomeReveal from '@/components/home/HomeReveal.vue'
import HomeServiceDeveloperPanel from '@/components/home/HomeServiceDeveloperPanel.vue'
import { spareQuotaSharing, usageScenes } from '@/content/home'

const SCENE_MS = 9000
const sceneIndex = ref(0)
const progress = ref(0)
const hoverPaused = ref(false)
const developerPillTouched = ref(false)
const reduceMotion = ref(false)

let rafId = 0
let lastTs = 0

const activeScene = computed(() => usageScenes[sceneIndex.value] || usageScenes[0])

function segmentFill(index) {
  if (index < sceneIndex.value) return '100%'
  if (index > sceneIndex.value) return '0%'
  return `${Math.min(100, Math.max(0, progress.value * 100))}%`
}

function autoplayActive() {
  if (reduceMotion.value) return false
  if (hoverPaused.value) return false
  if (activeScene.value.id === 'developer' && developerPillTouched.value) return false
  return true
}

function selectScene(index) {
  if (index === sceneIndex.value) {
    progress.value = 0
    lastTs = performance.now()
    return
  }
  sceneIndex.value = index
  progress.value = 0
  lastTs = performance.now()
  if (usageScenes[index]?.id !== 'developer') {
    developerPillTouched.value = false
  }
}

function onDeveloperPillChange() {
  developerPillTouched.value = true
}

function onPanelEnter() {
  hoverPaused.value = true
}

function onPanelLeave() {
  hoverPaused.value = false
  lastTs = performance.now()
}

function tick(ts) {
  rafId = requestAnimationFrame(tick)
  if (!autoplayActive()) {
    lastTs = ts
    return
  }
  if (!lastTs) lastTs = ts
  const dt = ts - lastTs
  lastTs = ts
  progress.value += dt / SCENE_MS
  if (progress.value >= 1) {
    progress.value = 0
    const next = (sceneIndex.value + 1) % usageScenes.length
    sceneIndex.value = next
    if (usageScenes[next]?.id !== 'developer') {
      developerPillTouched.value = false
    }
  }
}

onMounted(() => {
  reduceMotion.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  lastTs = performance.now()
  rafId = requestAnimationFrame(tick)
})

onUnmounted(() => {
  if (rafId) cancelAnimationFrame(rafId)
})
</script>

<template>
  <section class="overflow-x-hidden bg-[var(--home-background)] text-foreground">
    <div class="mx-auto max-w-7xl px-6 py-24 lg:py-32">
      <HomeReveal>
        <div
          class="mx-auto flex w-full max-w-4xl gap-6"
          role="tablist"
          aria-label="Usage scenes"
        >
          <button
            v-for="(scene, index) in usageScenes"
            :id="`usage-scene-tab-${scene.id}`"
            :key="scene.id"
            type="button"
            role="tab"
            class="group min-w-0 flex-1 py-2 text-center"
            :aria-selected="sceneIndex === index"
            :aria-controls="`usage-scene-panel-${scene.id}`"
            @click="selectScene(index)"
          >
            <span
              class="whitespace-nowrap text-sm font-semibold transition-colors"
              :class="
                sceneIndex === index
                  ? 'text-foreground'
                  : 'text-muted-foreground group-hover:text-foreground'
              "
            >
              {{ scene.label }}
            </span>
            <span
              class="mt-2 block h-1 overflow-hidden rounded-full bg-foreground/10"
              aria-hidden="true"
            >
              <span
                class="block h-full rounded-full bg-primary"
                :class="sceneIndex === index && !reduceMotion ? '' : 'transition-[width] duration-200'"
                :style="{ width: segmentFill(index) }"
              />
            </span>
          </button>
        </div>
      </HomeReveal>

      <div
        :id="`usage-scene-panel-${activeScene.id}`"
        class="mt-20 min-w-0"
        role="tabpanel"
        :aria-label="activeScene.label"
        @mouseenter="onPanelEnter"
        @mouseleave="onPanelLeave"
      >
        <template v-if="activeScene.id === 'developer'">
          <HomeReveal>
            <HomeServiceDeveloperPanel
              :tabs="activeScene.visual.tabs"
              @pill-change="onDeveloperPillChange"
            />
          </HomeReveal>
        </template>

        <div
          v-else
          class="grid min-w-0 items-start lg:grid-cols-[5fr_7fr]"
          :class="activeScene.id === 'ai_native' ? 'gap-10 lg:gap-14' : 'gap-10'"
        >
          <HomeReveal class="min-w-0">
            <h2 class="max-w-xl text-3xl font-extrabold tracking-tight md:text-4xl">
              {{ activeScene.title }}
            </h2>
            <div class="mt-8 space-y-6">
              <div
                v-for="(point, index) in activeScene.points"
                :key="`${activeScene.id}-${index}`"
              >
                <h3 class="text-xl font-bold tracking-tight">
                  {{ point.title }}
                </h3>
                <p
                  class="mt-2 leading-relaxed text-muted-foreground"
                  :class="point.nowrap ? 'whitespace-nowrap' : 'max-w-lg'"
                >
                  {{ point.body }}
                </p>
              </div>
            </div>
          </HomeReveal>

          <HomeReveal class="min-w-0" :delay="0.08">
            <div
              v-if="activeScene.visual.type === 'image'"
              class="min-w-0"
              :class="activeScene.id === 'ai_native'
                ? 'mx-auto w-full lg:ml-auto lg:mr-0 lg:w-[80%]'
                : 'w-full'"
            >
              <img
                :src="activeScene.visual.src"
                :alt="activeScene.visual.alt"
                class="w-full shadow-sm"
                :class="activeScene.visual.windowChrome
                  ? 'rounded-2xl border border-foreground/10 object-contain'
                  : 'rounded-[1.5rem] border border-foreground/10 object-contain'"
                loading="lazy"
                decoding="async"
              />
            </div>

            <div v-else-if="activeScene.visual.type === 'code'" class="min-w-0">
              <HomeCodeBlock
                :code="activeScene.visual.code"
                :language="activeScene.visual.language"
              />
            </div>

            <div
              v-if="activeScene.visual.showProviders"
              class="mt-5 grid gap-px overflow-hidden rounded-[1.25rem] border border-foreground/10 bg-foreground/10 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div
                v-for="provider in spareQuotaSharing.providers"
                :key="provider.id"
                class="flex items-center gap-3 bg-[var(--home-surface)] px-4 py-4"
              >
                <div class="text-foreground">
                  <ProviderIcon :provider-id="provider.id" size="lg" />
                </div>
                <div class="min-w-0">
                  <p class="truncate text-sm font-semibold tracking-tight">
                    {{ provider.name }}
                  </p>
                  <p class="truncate text-xs text-muted-foreground">
                    {{ provider.note }}
                  </p>
                </div>
              </div>
            </div>
          </HomeReveal>
        </div>
      </div>
    </div>
  </section>
</template>
