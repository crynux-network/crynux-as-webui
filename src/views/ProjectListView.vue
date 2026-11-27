<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Plus } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button'
import CreateProjectDialog from '@/components/projects/CreateProjectDialog.vue'
import ApiKeyRevealDialog from '@/components/projects/ApiKeyRevealDialog.vue'
import ProjectListItem from '@/components/projects/ProjectListItem.vue'
import AccountUsageStats from '@/components/stats/AccountUsageStats.vue'
import { projectsAPI } from '@/api/v1/projects'
import { llmAPI } from '@/api/v1/llm'
import { projectErrorMessage } from '@/lib/project-ui'

const router = useRouter()

const projects = ref([])
const loading = ref(false)
const projectsReady = ref(false)
const createOpen = ref(false)
const revealOpen = ref(false)
const revealedApiKey = ref('')
const revealedEndpointToken = ref('')
const createdProjectId = ref(null)
const queueConfig = ref(null)

async function loadProjects() {
  loading.value = true
  try {
    const data = await projectsAPI.list()
    projects.value = data?.projects ?? []
    projectsReady.value = true
    if (projects.value.length === 0) {
      createOpen.value = true
    }
  } catch (e) {
    console.error('Failed to list projects', e)
    toast.error(
      projectErrorMessage(e, 'Could not load projects. Please try again later.'),
    )
  } finally {
    loading.value = false
  }
}

async function loadQueueConfig() {
  try {
    const data = await llmAPI.getBillingConfig()
    queueConfig.value = {
      minPriorityGwei: data?.min_priority_gwei,
      maxPriorityGwei: data?.max_priority_gwei,
      medianPriorityGwei: data?.median_priority_gwei,
      highestPriorityGwei: data?.highest_priority_gwei ?? null,
      lowestPriorityGwei: data?.lowest_priority_gwei ?? null,
      providerMinPriorityGwei: data?.provider_min_priority_gwei ?? null,
      providerMinCreditsCheapest: data?.provider_min_credits_cheapest ?? null,
      providerMinCreditsExpensive: data?.provider_min_credits_expensive ?? null,
      providerHighestPriorityGwei: data?.provider_highest_priority_gwei ?? null,
      providerLowestPriorityGwei: data?.provider_lowest_priority_gwei ?? null,
      providerQueueHasJobs: Boolean(data?.provider_queue_has_jobs),
    }
  } catch (e) {
    console.error('Failed to load billing config for project list', e)
    toast.error('Could not load queue cost level info. Please try again later.')
  }
}

function openProject(project) {
  router.push({ name: 'project-detail', params: { id: String(project.id) } })
}

function onCreated(project) {
  createdProjectId.value = project.id
  revealedApiKey.value = project.api_key
  revealedEndpointToken.value = project.endpoint_token || ''
  revealOpen.value = true
  loadProjects()
}

function onRevealDone() {
  revealedApiKey.value = ''
  revealedEndpointToken.value = ''
  if (createdProjectId.value != null) {
    const id = createdProjectId.value
    createdProjectId.value = null
    openProject({ id })
  }
}

onMounted(() => {
  loadProjects()
  loadQueueConfig()
})
</script>

<template>
  <div class="w-full">
    <div class="mb-6 flex items-center justify-between gap-4">
      <h1 class="text-2xl font-semibold tracking-tight">Projects</h1>
      <Button size="sm" class="gap-1.5" @click="createOpen = true">
        <Plus class="size-4" />
        Create project
      </Button>
    </div>

    <AccountUsageStats />

    <div
      v-if="loading && projects.length === 0"
      class="rounded-lg border border-border px-4 py-10 text-center text-sm text-muted-foreground"
    >
      Loading projects…
    </div>

    <div
      v-else-if="projectsReady && projects.length === 0"
      class="rounded-lg border border-dashed border-border px-4 py-10 text-center"
    >
      <p class="text-sm text-muted-foreground">No projects yet.</p>
      <Button class="mt-4" size="sm" @click="createOpen = true">
        Create your first project
      </Button>
    </div>

    <div v-else-if="projects.length > 0" class="flex flex-col gap-3">
      <ProjectListItem
        v-for="project in projects"
        :key="project.id"
        :project="project"
        :queue-config="queueConfig"
        @open="openProject"
      />
    </div>

    <CreateProjectDialog v-model:open="createOpen" @created="onCreated" />
    <ApiKeyRevealDialog
      v-model:open="revealOpen"
      :api-key="revealedApiKey"
      :endpoint-token="revealedEndpointToken"
      @done="onRevealDone"
    />
  </div>
</template>
