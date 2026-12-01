<script setup>
import { computed, ref } from 'vue'
import hljs from 'highlight.js/lib/core'
import json from 'highlight.js/lib/languages/json'
import { Check, Copy } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  MCP_PANEL_INTRO,
  MCP_PANEL_TITLE,
  MCP_PANEL_TITLE_QUICK_OPTION,
} from '@/content/mcp-copy'
import { projectLlmBaseUrl, projectMcpUrl } from '@/lib/project-url'
import { copyText } from '@/lib/project-ui'
import 'highlight.js/styles/atom-one-dark.css'

hljs.registerLanguage('json', json)

const props = defineProps({
  endpointToken: { type: String, default: '' },
  apiKey: { type: String, default: '' },
  /** When true, show the plaintext API key inside local config snippets. */
  includeApiKeyInSnippets: { type: Boolean, default: false },
  /**
   * When true, title frames MCP as one quick option among other project APIs.
   * Use only in the API key reveal dialog.
   */
  asQuickOption: { type: Boolean, default: false },
  /** When false, the parent renders the title and intro outside this panel. */
  showHeading: { type: Boolean, default: true },
})

const installTab = ref('general')
const copiedField = ref('')
let copiedTimer = null

const panelTitle = computed(() =>
  props.asQuickOption ? MCP_PANEL_TITLE_QUICK_OPTION : MCP_PANEL_TITLE,
)

const mcpUrl = computed(() =>
  props.endpointToken ? projectMcpUrl(props.endpointToken) : '',
)

const projectBaseUrl = computed(() =>
  props.endpointToken ? projectLlmBaseUrl(props.endpointToken) : '',
)

const bearerToken = computed(() =>
  props.includeApiKeyInSnippets && props.apiKey
    ? props.apiKey
    : '<project-api-key>',
)

const authorizationHeaderValue = computed(
  () => `Bearer ${bearerToken.value}`,
)

const generalConfig = computed(() =>
  JSON.stringify(
    {
      mcpServers: {
        'crynux-as': {
          command: 'npx',
          args: ['-y', '@crynux/crynux-as-mcp'],
          env: {
            CRYNUX_AS_BASE_URL:
              projectBaseUrl.value ||
              'https://api.crynux-as.xyz/api/<endpoint_token>/v1',
            CRYNUX_AS_API_KEY: bearerToken.value,
          },
        },
      },
    },
    null,
    2,
  ),
)

const generalConfigHtml = computed(() =>
  hljs.highlight(generalConfig.value, { language: 'json' }).value,
)

async function onCopy(field, text) {
  if (!text) return
  try {
    await copyText(text)
    copiedField.value = field
    if (copiedTimer) clearTimeout(copiedTimer)
    copiedTimer = setTimeout(() => {
      copiedField.value = ''
      copiedTimer = null
    }, 2000)
  } catch (e) {
    console.error('Failed to copy MCP install text', e)
  }
}
</script>

<template>
  <div
    class="grid gap-3"
    :class="
      showHeading
        ? 'rounded-xl border border-border bg-muted/30 p-4 sm:p-5'
        : undefined
    "
  >
    <template v-if="showHeading">
      <h3 class="text-base font-semibold text-foreground">
        {{ panelTitle }}
      </h3>
      <p class="text-sm leading-relaxed text-muted-foreground">
        {{ MCP_PANEL_INTRO }}
      </p>
    </template>

    <Tabs
      v-model="installTab"
      class="flex w-full flex-col gap-4"
      :class="showHeading ? 'mt-1' : undefined"
    >
        <TabsList variant="line" class="h-auto flex-wrap justify-start">
          <TabsTrigger value="general" class="flex-none px-3">
            General
          </TabsTrigger>
          <TabsTrigger value="claude_connectors" class="flex-none px-3">
            Claude Connectors
          </TabsTrigger>
          <TabsTrigger value="remote_mcp" class="flex-none px-3">
            Remote MCP
          </TabsTrigger>
        </TabsList>

        <TabsContent value="general" class="mt-0">
          <div
            class="grid gap-3 rounded-lg border border-border bg-background p-4"
          >
            <p class="text-sm text-muted-foreground">
              Add this block to your desktop AI app MCP config.
            </p>
            <div class="flex min-w-0 items-start gap-2">
              <pre
                class="mcp-config-code min-w-0 flex-1 overflow-x-auto rounded-md border border-black/20 px-3 py-2 text-xs leading-relaxed"
              ><code
                  class="hljs block whitespace-pre-wrap break-all bg-transparent p-0"
                  v-html="generalConfigHtml"
                /></pre>
              <Button
                variant="outline"
                size="icon"
                class="shrink-0"
                :aria-label="
                  copiedField === 'general'
                    ? 'Copied'
                    : 'Copy General MCP config'
                "
                @click="onCopy('general', generalConfig)"
              >
                <Check v-if="copiedField === 'general'" class="size-4" />
                <Copy v-else class="size-4" />
              </Button>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="claude_connectors" class="mt-0">
          <div
            class="grid gap-4 rounded-lg border border-border bg-background p-4"
          >
            <p class="text-sm text-muted-foreground">
              Add a custom connector with the MCP URL below. Under Request
              headers, choose
              <code class="text-xs">authorization</code>
              and paste the value below.
            </p>
            <p class="text-sm text-muted-foreground">
              This connector returns Image and Video results as download links
              and cannot save them to your local disk. For bulk local save or
              other full local tools, use the General tab.
            </p>
            <div class="grid gap-2">
              <p class="text-xs font-medium text-foreground">MCP URL</p>
              <div class="flex min-w-0 items-start gap-2">
                <code
                  class="min-w-0 flex-1 break-all rounded bg-muted/50 px-3 py-2 text-xs"
                >
                  {{ mcpUrl || 'Save the project first to get the MCP URL.' }}
                </code>
                <Button
                  variant="outline"
                  size="icon"
                  class="shrink-0"
                  :disabled="!mcpUrl"
                  :aria-label="
                    copiedField === 'claude_mcp_url'
                      ? 'Copied'
                      : 'Copy MCP URL'
                  "
                  @click="onCopy('claude_mcp_url', mcpUrl)"
                >
                  <Check
                    v-if="copiedField === 'claude_mcp_url'"
                    class="size-4"
                  />
                  <Copy v-else class="size-4" />
                </Button>
              </div>
            </div>
            <div class="grid gap-2">
              <p class="text-xs font-medium text-foreground">
                Authorization header
              </p>
              <div class="flex min-w-0 items-start gap-2">
                <code
                  class="min-w-0 flex-1 break-all rounded bg-muted/50 px-3 py-2 text-xs"
                >
                  {{ authorizationHeaderValue }}
                </code>
                <Button
                  variant="outline"
                  size="icon"
                  class="shrink-0"
                  :aria-label="
                    copiedField === 'claude_auth_header'
                      ? 'Copied'
                      : 'Copy Authorization header'
                  "
                  @click="onCopy('claude_auth_header', authorizationHeaderValue)"
                >
                  <Check
                    v-if="copiedField === 'claude_auth_header'"
                    class="size-4"
                  />
                  <Copy v-else class="size-4" />
                </Button>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="remote_mcp" class="mt-0">
          <div
            class="grid gap-4 rounded-lg border border-border bg-background p-4"
          >
            <p class="text-sm text-muted-foreground">
              No local package. Connect with only the MCP URL and an
              Authorization header.
            </p>
            <p class="text-sm text-muted-foreground">
              Image and Video results are returned as download links and cannot
              be saved to your local disk. For bulk local save or other full
              local tools, use the General tab.
            </p>
            <div class="grid gap-2">
              <p class="text-xs font-medium text-foreground">MCP URL</p>
              <div class="flex min-w-0 items-start gap-2">
                <code
                  class="min-w-0 flex-1 break-all rounded bg-muted/50 px-3 py-2 text-xs"
                >
                  {{ mcpUrl || 'Save the project first to get the MCP URL.' }}
                </code>
                <Button
                  variant="outline"
                  size="icon"
                  class="shrink-0"
                  :disabled="!mcpUrl"
                  :aria-label="
                    copiedField === 'remote_mcp_url'
                      ? 'Copied'
                      : 'Copy MCP URL'
                  "
                  @click="onCopy('remote_mcp_url', mcpUrl)"
                >
                  <Check
                    v-if="copiedField === 'remote_mcp_url'"
                    class="size-4"
                  />
                  <Copy v-else class="size-4" />
                </Button>
              </div>
            </div>
            <div class="grid gap-2">
              <p class="text-xs font-medium text-foreground">
                Authorization header
              </p>
              <div class="flex min-w-0 items-start gap-2">
                <code
                  class="min-w-0 flex-1 break-all rounded bg-muted/50 px-3 py-2 text-xs"
                >
                  {{ authorizationHeaderValue }}
                </code>
                <Button
                  variant="outline"
                  size="icon"
                  class="shrink-0"
                  :aria-label="
                    copiedField === 'remote_auth_header'
                      ? 'Copied'
                      : 'Copy Authorization header'
                  "
                  @click="onCopy('remote_auth_header', authorizationHeaderValue)"
                >
                  <Check
                    v-if="copiedField === 'remote_auth_header'"
                    class="size-4"
                  />
                  <Copy v-else class="size-4" />
                </Button>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>
  </div>
</template>

<style scoped>
.mcp-config-code {
  background: #282c34;
  color: #abb2bf;
}

.mcp-config-code :deep(.hljs) {
  background: transparent;
}
</style>
