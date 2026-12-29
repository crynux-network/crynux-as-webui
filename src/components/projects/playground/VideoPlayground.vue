<script setup>
import taskVersions from '../../../../mcp/stdio/task-versions.json'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { toast } from 'vue-sonner'
import { X } from 'lucide-vue-next'
import ApiError from '@/api/api-error'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { projectPrivateAPI } from '@/api/project-private'
import {
  blobToDataUrl,
  loadPlaygroundState,
  savePlaygroundState,
} from '@/lib/playground-storage'
import { appendStatusLogEntry } from '@/lib/playground-status-log'
import {
  catalogToModelSelection,
  modelComponents,
  modelLoras,
  modelQuantizationConfig,
  modelSelectionKey,
} from '@/lib/model-tags'
import ModelPicker from '@/components/projects/playground/ModelPicker.vue'
import PlaygroundStatusLog from '@/components/projects/playground/PlaygroundStatusLog.vue'

const POLL_INTERVAL_MS = 2500
const MAX_POLL_MS = 45 * 60 * 1000
const FALLBACK_ERROR = 'Video generation failed'
const STEPS_MIN = 1
const STEPS_MAX = 50
const STEPS_DEFAULT = 20
const NUM_FRAMES = 81
const LANDSCAPE_SIZE = { width: 832, height: 480 }
const PORTRAIT_SIZE = { width: 480, height: 832 }
const START_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const FIRST_DOWNLOAD_HINT =
  'This model is not yet available on network nodes. The first request may take much longer while nodes download it.'

const props = defineProps({
  projectId: {
    type: [Number, String],
    required: true,
  },
  endpointToken: {
    type: String,
    required: true,
  },
})

const models = ref([])
const selectedModel = ref(null)
const prompt = ref('')
const negativePrompt = ref('')
const steps = ref([STEPS_DEFAULT])
const startImageDataUrl = ref('')
const startImageSize = ref(LANDSCAPE_SIZE)
const startImageError = ref('')
const loadingModels = ref(false)
const generating = ref(false)
const loadingVideo = ref(false)
const videoUrl = ref('')
const completedTaskId = ref(null)
const errorMessage = ref('')
const elapsedSeconds = ref(0)
const showElapsed = ref(false)
const statusLog = ref([])
const inFlightTaskId = ref(null)
const inFlightStartedAt = ref(null)
const hydrated = ref(false)
const startImageInput = ref(null)

let elapsedTimerId = null
let requestStartedAt = 0
let activeRunId = 0

function toSelection(model) {
  return catalogToModelSelection(model)
}

function beginRun() {
  activeRunId += 1
  return activeRunId
}

function isRunActive(runId) {
  return runId === activeRunId
}

function clearInFlight() {
  inFlightTaskId.value = null
  inFlightStartedAt.value = null
}

function setInFlight(taskId, startedAt) {
  inFlightTaskId.value = taskId
  inFlightStartedAt.value =
    typeof startedAt === 'number' && startedAt > 0 ? startedAt : Date.now()
}

const showFirstDownloadHint = computed(
  () =>
    Boolean(selectedModel.value) &&
    (selectedModel.value.isCustom ||
      Number(selectedModel.value.on_disk_node_count) === 0),
)

const canGenerate = computed(
  () =>
    !generating.value &&
    !loadingModels.value &&
    Boolean(selectedModel.value?.id) &&
    Boolean(prompt.value.trim()),
)

const outputSize = computed(() =>
  startImageDataUrl.value ? startImageSize.value : LANDSCAPE_SIZE,
)

function formatDurationSeconds(seconds) {
  return `${seconds}s`
}

function stopElapsedTimer() {
  if (elapsedTimerId != null) {
    clearInterval(elapsedTimerId)
    elapsedTimerId = null
  }
}

function startElapsedTimerFrom(startedAt) {
  stopElapsedTimer()
  requestStartedAt =
    typeof startedAt === 'number' && startedAt > 0 ? startedAt : Date.now()
  elapsedSeconds.value = Math.max(
    0,
    Math.floor((Date.now() - requestStartedAt) / 1000),
  )
  showElapsed.value = true
  elapsedTimerId = setInterval(() => {
    elapsedSeconds.value = Math.max(
      0,
      Math.floor((Date.now() - requestStartedAt) / 1000),
    )
  }, 250)
}

function startElapsedTimer() {
  startElapsedTimerFrom(Date.now())
}

function finalizeElapsedSeconds() {
  stopElapsedTimer()
  elapsedSeconds.value = Math.max(
    0,
    Math.floor((Date.now() - requestStartedAt) / 1000),
  )
}

function clearVideoUrl() {
  if (videoUrl.value) {
    URL.revokeObjectURL(videoUrl.value)
  }
  videoUrl.value = ''
}

function setVideoBlob(blob) {
  clearVideoUrl()
  videoUrl.value = URL.createObjectURL(blob)
}

function clearStartImage() {
  startImageDataUrl.value = ''
  startImageSize.value = LANDSCAPE_SIZE
  startImageError.value = ''
  if (startImageInput.value) {
    startImageInput.value.value = ''
  }
}

function loadImageNaturalSize(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () =>
      resolve({ width: img.naturalWidth, height: img.naturalHeight })
    img.onerror = () => reject(new Error('Failed to decode start image'))
    img.src = dataUrl
  })
}

async function onStartImageChange(event) {
  const file = event.target?.files?.[0]
  if (!file) return
  if (!START_IMAGE_TYPES.includes(file.type)) {
    clearStartImage()
    startImageError.value = 'Start image must be a PNG, JPEG, or WebP file.'
    return
  }
  try {
    const dataUrl = await blobToDataUrl(file)
    const natural = await loadImageNaturalSize(dataUrl)
    startImageDataUrl.value = dataUrl
    startImageSize.value =
      natural.height > natural.width ? PORTRAIT_SIZE : LANDSCAPE_SIZE
    startImageError.value = ''
  } catch (error) {
    console.error('Failed to read playground start image', error)
    clearStartImage()
    startImageError.value = 'The selected file could not be read as an image.'
  }
}

function hydrateFromStorage() {
  const state = loadPlaygroundState(props.projectId)
  selectedModel.value = state.video.selectedModel
  prompt.value = state.video.prompt
  negativePrompt.value = state.video.negativePrompt
  steps.value = [state.video.steps]
  completedTaskId.value = state.video.completedTaskId
  elapsedSeconds.value = state.video.elapsedSeconds
  showElapsed.value = state.video.showElapsed
  statusLog.value = state.video.statusLog
  inFlightTaskId.value = state.video.inFlightTaskId
  inFlightStartedAt.value = state.video.inFlightStartedAt
  hydrated.value = true
}

function persistVideoState() {
  if (!hydrated.value) return
  savePlaygroundState(props.projectId, {
    video: {
      selectedModel: selectedModel.value,
      prompt: prompt.value,
      negativePrompt: negativePrompt.value,
      steps: steps.value?.[0] ?? STEPS_DEFAULT,
      completedTaskId: completedTaskId.value,
      elapsedSeconds: elapsedSeconds.value,
      showElapsed: showElapsed.value,
      statusLog: statusLog.value,
      inFlightTaskId: inFlightTaskId.value,
      inFlightStartedAt: inFlightStartedAt.value,
    },
  })
}

function resolveErrorMessage(error) {
  if (error instanceof ApiError && error.detail) {
    return String(error.detail)
  }
  if (error?.message && error.message !== FALLBACK_ERROR) {
    return String(error.message)
  }
  return FALLBACK_ERROR
}

async function loadModels() {
  loadingModels.value = true
  try {
    const list = await projectPrivateAPI.listVideoModels(props.endpointToken)
    models.value = list
    const current = selectedModel.value
    if (current?.isCustom) {
      return
    }
    if (!current && list.length > 0) {
      selectedModel.value = toSelection(list[0])
      return
    }
    if (current) {
      const matched = list.find(
        (m) => modelSelectionKey(toSelection(m)) === modelSelectionKey(current),
      )
      if (matched) {
        selectedModel.value = toSelection(matched)
        return
      }
      selectedModel.value = list[0] ? toSelection(list[0]) : null
    }
  } catch (error) {
    console.error('Failed to load video models for playground', error)
    toast.error('Failed to load models. Please try again later.')
    models.value = []
    if (!selectedModel.value?.isCustom) {
      selectedModel.value = null
    }
  } finally {
    loadingModels.value = false
  }
}

function buildTaskArgs() {
  const selected = selectedModel.value
  const size = outputSize.value
  const args = {
    version: taskVersions.video,
    base_model: {
      name: selected.id,
    },
    prompt: prompt.value.trim(),
    task_config: {
      width: size.width,
      height: size.height,
      num_frames: NUM_FRAMES,
      steps: steps.value?.[0] ?? STEPS_DEFAULT,
      seed: Date.now() % 0x7fffffff,
    },
  }
  const negative = negativePrompt.value.trim()
  if (negative) {
    args.negative_prompt = negative
  }
  if (startImageDataUrl.value) {
    args.image = startImageDataUrl.value
  }
  if (!selected.isCustom && selected.dtype) {
    args.dtype = selected.dtype
  }
  const quantizationConfig = modelQuantizationConfig(selected)
  if (quantizationConfig) {
    args.quantization_config = quantizationConfig
  }
  const components = modelComponents(selected)
  if (components && Object.keys(components).length > 0) {
    args.components = components
  }
  const loras = modelLoras(selected)
  if (loras) {
    args.loras = loras
  }
  return args
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function recordTaskStatus(task) {
  statusLog.value = appendStatusLogEntry(statusLog.value, task)
}

async function waitForTask(taskId, runId) {
  const started = Date.now()
  while (Date.now() - started < MAX_POLL_MS) {
    if (!isRunActive(runId)) return null
    const task = await projectPrivateAPI.getInferenceTask(
      props.endpointToken,
      taskId,
    )
    if (!isRunActive(runId)) return null
    recordTaskStatus(task)
    if (task?.status === 'success') {
      return task
    }
    if (task?.status === 'failed') {
      const detail =
        typeof task.error_message === 'string' && task.error_message.trim()
          ? task.error_message.trim()
          : FALLBACK_ERROR
      throw new Error(detail)
    }
    await sleep(POLL_INTERVAL_MS)
  }
  throw new Error('Video generation timed out')
}

async function finishSuccessfulTask(taskId, runId) {
  const blob = await projectPrivateAPI.getVideoBlob(props.endpointToken, taskId)
  if (!isRunActive(runId)) return
  setVideoBlob(blob)
  completedTaskId.value = Number(taskId) || taskId
  clearInFlight()
}

async function runTaskLifecycle(taskId, runId) {
  const task = await waitForTask(taskId, runId)
  if (!isRunActive(runId) || !task) return
  await finishSuccessfulTask(taskId, runId)
}

async function restoreCompletedVideo() {
  const taskId = completedTaskId.value
  if (!taskId || inFlightTaskId.value) return

  const runId = activeRunId
  loadingVideo.value = true
  try {
    const blob = await projectPrivateAPI.getVideoBlob(
      props.endpointToken,
      taskId,
    )
    if (!isRunActive(runId)) return
    setVideoBlob(blob)
  } catch (error) {
    if (!isRunActive(runId)) return
    if (error instanceof ApiError && error.type === ApiError.Type.NotFound) {
      completedTaskId.value = null
      return
    }
    console.error('Failed to restore playground video', { taskId, error })
    toast.error('Failed to load the generated video. Please try again later.')
  } finally {
    if (isRunActive(runId)) {
      loadingVideo.value = false
    }
  }
}

async function resumeInFlight() {
  const taskId = inFlightTaskId.value
  if (!taskId || generating.value) return

  const runId = beginRun()
  generating.value = true
  errorMessage.value = ''
  startElapsedTimerFrom(inFlightStartedAt.value || Date.now())

  try {
    await runTaskLifecycle(taskId, runId)
  } catch (error) {
    if (!isRunActive(runId)) return
    console.error('Playground video resume failed', error)
    const message = resolveErrorMessage(error)
    errorMessage.value = message
    toast.error(
      message === FALLBACK_ERROR
        ? 'Video generation failed. Please try again later.'
        : message,
    )
    clearInFlight()
  } finally {
    if (isRunActive(runId)) {
      finalizeElapsedSeconds()
      generating.value = false
    }
  }
}

async function generateVideo() {
  if (!canGenerate.value) return

  const runId = beginRun()
  generating.value = true
  loadingVideo.value = false
  errorMessage.value = ''
  statusLog.value = []
  clearInFlight()
  completedTaskId.value = null
  clearVideoUrl()
  startElapsedTimer()
  recordTaskStatus({ phase: 'sending' })

  try {
    const payload = {
      task_type: 3,
      task_args: JSON.stringify(buildTaskArgs()),
    }
    if (selectedModel.value.isCustom) {
      payload.min_vram = selectedModel.value.min_vram
    }
    const created = await projectPrivateAPI.createInferenceTask(
      props.endpointToken,
      payload,
    )
    if (!isRunActive(runId)) return
    recordTaskStatus(created)
    const taskId = created?.id
    if (!taskId) {
      throw new Error('Missing task id')
    }
    setInFlight(Number(taskId) || taskId, requestStartedAt)
    await runTaskLifecycle(taskId, runId)
  } catch (error) {
    if (!isRunActive(runId)) return
    console.error('Playground video generation failed', error)
    const message = resolveErrorMessage(error)
    errorMessage.value = message
    toast.error(
      message === FALLBACK_ERROR
        ? 'Video generation failed. Please try again later.'
        : message,
    )
    recordTaskStatus({
      phase: 'failed',
      error_message: message,
    })
    clearInFlight()
  } finally {
    if (isRunActive(runId)) {
      finalizeElapsedSeconds()
      generating.value = false
    }
  }
}

function initialize() {
  hydrateFromStorage()
  loadModels()
  restoreCompletedVideo()
  resumeInFlight()
}

watch(
  [
    selectedModel,
    prompt,
    negativePrompt,
    steps,
    completedTaskId,
    elapsedSeconds,
    showElapsed,
    statusLog,
    inFlightTaskId,
    inFlightStartedAt,
  ],
  () => {
    persistVideoState()
  },
  { deep: true },
)

watch(
  () => [props.projectId, props.endpointToken],
  () => {
    beginRun()
    stopElapsedTimer()
    generating.value = false
    loadingVideo.value = false
    errorMessage.value = ''
    clearVideoUrl()
    clearStartImage()
    hydrated.value = false
    initialize()
  },
)

onMounted(() => {
  initialize()
})

onUnmounted(() => {
  beginRun()
  stopElapsedTimer()
  clearVideoUrl()
})
</script>

<template>
  <div class="space-y-4">
    <ModelPicker
      v-model="selectedModel"
      mode="video"
      :models="models"
      :loading="loadingModels"
      :disabled="generating"
    />

    <p
      v-if="showFirstDownloadHint"
      class="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300"
    >
      {{ FIRST_DOWNLOAD_HINT }}
    </p>

    <div class="space-y-2">
      <Label for="playground-video-prompt">Prompt</Label>
      <textarea
        id="playground-video-prompt"
        v-model="prompt"
        rows="3"
        class="dark:bg-input/30 border-input focus-visible:border-ring focus-visible:ring-ring/50 min-h-[4.5rem] w-full resize-y rounded-lg border bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:ring-3 disabled:cursor-not-allowed disabled:opacity-50"
        placeholder="Describe the video"
        :disabled="generating"
      />
    </div>

    <div class="space-y-2">
      <Label for="playground-video-start-image">Start image</Label>
      <div
        v-if="startImageDataUrl"
        class="flex items-center gap-3"
      >
        <img
          :src="startImageDataUrl"
          alt="Start image"
          class="h-20 w-auto max-w-[10rem] rounded-md border border-border object-contain"
        >
        <div class="min-w-0 space-y-1">
          <p class="text-sm text-muted-foreground">
            Output {{ outputSize.width }}x{{ outputSize.height }}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            :disabled="generating"
            @click="clearStartImage"
          >
            <X class="size-4" />
            Clear
          </Button>
        </div>
      </div>
      <input
        v-show="!startImageDataUrl"
        id="playground-video-start-image"
        ref="startImageInput"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        class="block w-full max-w-xl text-sm text-muted-foreground file:mr-3 file:rounded-md file:border file:border-input file:bg-transparent file:px-3 file:py-1.5 file:text-sm file:text-foreground hover:file:bg-muted/50 disabled:cursor-not-allowed disabled:opacity-50"
        :disabled="generating"
        @change="onStartImageChange"
      >
      <p
        v-if="!startImageDataUrl"
        class="text-xs text-muted-foreground"
      >
        Optional. PNG, JPEG, or WebP. Output is {{ LANDSCAPE_SIZE.width }}x{{ LANDSCAPE_SIZE.height }}, or {{ PORTRAIT_SIZE.width }}x{{ PORTRAIT_SIZE.height }} for a portrait start image.
      </p>
      <p
        v-if="startImageError"
        class="text-sm text-destructive"
      >
        {{ startImageError }}
      </p>
    </div>

    <div class="space-y-2">
      <Label for="playground-video-negative-prompt">Negative prompt</Label>
      <textarea
        id="playground-video-negative-prompt"
        v-model="negativePrompt"
        rows="2"
        class="dark:bg-input/30 border-input focus-visible:border-ring focus-visible:ring-ring/50 min-h-[3.5rem] w-full resize-y rounded-lg border bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:ring-3 disabled:cursor-not-allowed disabled:opacity-50"
        placeholder="Optional"
        :disabled="generating"
      />
    </div>

    <div class="space-y-2">
      <Label for="playground-video-steps">Steps</Label>
      <div class="flex w-full items-center gap-3">
        <span class="w-8 shrink-0 text-right text-base font-semibold tabular-nums text-primary">
          {{ steps?.[0] ?? STEPS_DEFAULT }}
        </span>
        <Slider
          id="playground-video-steps"
          v-model="steps"
          :min="STEPS_MIN"
          :max="STEPS_MAX"
          :step="1"
          :disabled="generating"
          class="min-w-0 flex-1"
        />
      </div>
    </div>

    <div class="space-y-2">
      <div class="flex items-center gap-2">
        <Button
          type="button"
          :disabled="!canGenerate"
          @click="generateVideo"
        >
          {{ generating ? 'Generating…' : 'Generate' }}
        </Button>
        <span
          v-if="showElapsed"
          class="text-xs text-muted-foreground"
        >
          {{ formatDurationSeconds(elapsedSeconds) }}
        </span>
      </div>
      <p
        v-if="errorMessage"
        class="text-sm text-destructive"
      >
        {{ errorMessage }}
      </p>
      <PlaygroundStatusLog :entries="statusLog" />
    </div>

    <div class="overflow-hidden rounded-lg border border-border bg-muted/20">
      <video
        v-if="videoUrl"
        :src="videoUrl"
        controls
        playsinline
        preload="metadata"
        class="mx-auto max-h-[32rem] w-auto max-w-full"
      />
      <div
        v-else
        class="flex h-64 items-center justify-center text-sm text-muted-foreground"
      >
        {{
          generating
            ? 'Generating video…'
            : loadingVideo
              ? 'Loading video…'
              : 'Generated video will appear here.'
        }}
      </div>
    </div>
  </div>
</template>
