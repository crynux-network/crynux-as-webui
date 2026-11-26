<script setup>
import { computed } from 'vue'
import { formatCredits, formatTokenCount } from '@/lib/llm-billing'

const props = defineProps({
  taskType: {
    type: String,
    default: 'llm',
  },
  promptTokens: {
    type: [Number, null],
    default: null,
  },
  completionTokens: {
    type: [Number, null],
    default: null,
  },
  imageWidth: {
    type: [Number, null],
    default: null,
  },
  imageHeight: {
    type: [Number, null],
    default: null,
  },
  imageSteps: {
    type: [Number, null],
    default: null,
  },
  imageCount: {
    type: [Number, null],
    default: null,
  },
  videoWidth: {
    type: [Number, null],
    default: null,
  },
  videoHeight: {
    type: [Number, null],
    default: null,
  },
  videoNumFrames: {
    type: [Number, null],
    default: null,
  },
  videoSteps: {
    type: [Number, null],
    default: null,
  },
  videoCount: {
    type: [Number, null],
    default: null,
  },
  /** request: Size/Steps; top-models: image or video count only */
  variant: {
    type: String,
    default: 'request',
  },
})

const isImage = computed(() => props.taskType === 'image')
const isVideo = computed(() => props.taskType === 'video')

function formatSizeLabel(width, height) {
  const w = Number(width)
  const h = Number(height)
  if (!(w > 0) || !(h > 0)) return ''
  return `${Math.trunc(w)}×${Math.trunc(h)}`
}

function formatCountLabel(count) {
  const n = Number(count)
  if (!(n > 0)) return ''
  return formatCredits(n)
}

const sizeLabel = computed(() =>
  isVideo.value
    ? formatSizeLabel(props.videoWidth, props.videoHeight)
    : formatSizeLabel(props.imageWidth, props.imageHeight),
)

const stepsLabel = computed(() => {
  const steps = Number(props.imageSteps)
  if (!(steps > 0)) return ''
  const count = Number(props.imageCount)
  if (count > 1) return `${formatTokenCount(steps)} steps ×${formatTokenCount(count)}`
  return `${formatTokenCount(steps)} steps`
})

const videoWorkloadLabel = computed(() => {
  const parts = []
  const frames = Number(props.videoNumFrames)
  if (frames > 0) parts.push(`${formatTokenCount(frames)} frames`)
  const steps = Number(props.videoSteps)
  if (steps > 0) parts.push(`${formatTokenCount(steps)} steps`)
  if (parts.length === 0) return ''
  const label = parts.join(' · ')
  const count = Number(props.videoCount)
  if (count > 1) return `${label} ×${formatTokenCount(count)}`
  return label
})

const detailLabel = computed(() =>
  isVideo.value ? videoWorkloadLabel.value : stepsLabel.value,
)

const countLabel = computed(() =>
  isVideo.value
    ? formatCountLabel(props.videoCount)
    : formatCountLabel(props.imageCount),
)

const countUnit = computed(() => (isVideo.value ? 'videos' : 'images'))
</script>

<template>
  <div class="min-w-0 leading-tight">
    <template v-if="(isImage || isVideo) && variant === 'top-models'">
      <template v-if="countLabel">
        <div class="tabular-nums text-foreground">{{ countLabel }}</div>
        <div class="text-[11px] text-muted-foreground">{{ countUnit }}</div>
      </template>
      <span v-else class="text-muted-foreground">—</span>
    </template>
    <template v-else-if="isImage || isVideo">
      <template v-if="sizeLabel || detailLabel">
        <div
          v-if="sizeLabel"
          class="tabular-nums text-foreground"
        >
          {{ sizeLabel }}
        </div>
        <div
          v-if="detailLabel"
          class="text-[11px] text-muted-foreground"
        >
          {{ detailLabel }}
        </div>
      </template>
      <span v-else class="text-muted-foreground">—</span>
    </template>
    <template v-else>
      <template v-if="promptTokens != null || completionTokens != null">
        <div class="flex items-baseline gap-1.5 tabular-nums">
          <span class="text-foreground">{{ formatCredits(promptTokens || 0) }}</span>
          <span class="text-[11px] text-muted-foreground">tokens in</span>
        </div>
        <div class="flex items-baseline gap-1.5 tabular-nums">
          <span class="text-foreground">{{ formatCredits(completionTokens || 0) }}</span>
          <span class="text-[11px] text-muted-foreground">tokens out</span>
        </div>
      </template>
      <span v-else class="text-muted-foreground">—</span>
    </template>
  </div>
</template>
