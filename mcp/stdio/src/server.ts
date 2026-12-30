import { readFileSync } from "node:fs";
import path from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { ApiError, CrynuxClient } from "./client.js";
import type { Config } from "./config.js";
import {
  guideResources,
  readGuideByUri,
  renderPromptTemplate,
} from "./guides.js";
import { saveTasks, type SaveKind } from "./save.js";

const MAX_BATCH_SIZE = 100;
const createTaskGuideHint =
  "Before calling, read resource crynux://guides/raw-task for usage (model selection, model_not_ready, results, Cost Level, and what vram-models vs task-args guides contain). For which model/quant to run on a GPU class read crynux://guides/vram-models. For TaskArgs fields and full example JSON read crynux://guides/task-args/llm, crynux://guides/task-args/image, or crynux://guides/task-args/video. For Cost Level changes read crynux://guides/cost-level and use get_cost_level / set_cost_level / get_cost_level_hints. ";

const costLevelGuideHint = "Before calling, read resource crynux://guides/cost-level. ";

const idSchema = z.number().int().positive();

function packageVersion(): string {
  const file = new URL("../package.json", import.meta.url);
  return JSON.parse(readFileSync(file, "utf8")).version as string;
}

function textResult(text: string): CallToolResult {
  return { content: [{ type: "text", text }] };
}

function jsonResult(value: unknown): CallToolResult {
  return textResult(JSON.stringify(value, null, 2));
}

function errorResult(message: string): CallToolResult {
  return { content: [{ type: "text", text: message }], isError: true };
}

async function run(fn: () => Promise<CallToolResult>): Promise<CallToolResult> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof ApiError && error.body && typeof error.body === "object") {
      const failure = (error.body as { error?: { code?: string } }).error;
      if (failure?.code) return { ...jsonResult(error.body), isError: true };
    }
    return errorResult(error instanceof Error ? error.message : String(error));
  }
}

function parseJsonArray(raw: string, field: string): unknown[] {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error(`${field} must be valid JSON`);
  }
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_BATCH_SIZE) {
    throw new Error(`${field} must be a JSON array with 1 to ${MAX_BATCH_SIZE} items`);
  }
  return value;
}

function parseIdList(raw: string, field: string): number[] {
  const items = parseJsonArray(raw, field);
  if (!items.every((item) => idSchema.safeParse(item).success)) {
    throw new Error(`${field} must be a JSON array of positive integers`);
  }
  return items as number[];
}

function collectIds(single: number | undefined, many: number[] | undefined): number[] {
  const ids = [...new Set([...(single === undefined ? [] : [single]), ...(many ?? [])])];
  if (ids.length === 0) {
    throw new Error("Provide client_task_id or client_task_ids");
  }
  return ids;
}

const taskTypeSchema = z
  .number()
  .int()
  .refine((value) => [0, 1, 3].includes(value), "task_type must be 0, 1, or 3");

const createTaskShape = {
  task_args: z.string().describe("TaskArgs JSON string for the selected task_type."),
  task_type: taskTypeSchema.describe("0 Image, 1 LLM, or 3 Video."),
  min_vram: z.number().positive().optional().describe("Optional minimum VRAM in GB."),
  queue_timeout: z.number().int().positive().optional().describe("Optional positive integer seconds to wait for a node. Pair with project Cost Level based on budget and urgency. Omit for the Relay default."),
};

const idListJsonDescription = `JSON array of 1 to ${MAX_BATCH_SIZE} client_task_id numbers.`;

const saveShape = {
  client_task_id: idSchema.optional().describe("One task to save."),
  client_task_ids: z
    .array(idSchema)
    .max(MAX_BATCH_SIZE)
    .optional()
    .describe(`Several tasks to save, up to ${MAX_BATCH_SIZE}.`),
  output_dir: z
    .string()
    .min(1)
    .describe("Absolute or relative local directory where result files MUST be written."),
};

export function createServer(config: Config): McpServer {
  const client = new CrynuxClient(config);
  const server = new McpServer({ name: "crynux-as", version: packageVersion() });

  server.registerTool(
    "list_models",
    {
      description:
        "List Crynux AS models. catalog may be all, chat, image, or video. Prefer rows with on_disk_node_count >= 1 and copy one entire row's dtype/quantization_config/components/lora into TaskArgs.",
      inputSchema: {
        catalog: z
          .enum(["all", "chat", "image", "video"])
          .optional()
          .describe("Optional catalog filter. Default all."),
      },
    },
    ({ catalog }) =>
      run(async () => {
        const route = !catalog || catalog === "all" ? "/models" : `/models/${catalog}`;
        const { body } = await client.json("GET", route);
        return jsonResult(body);
      }),
  );

  server.registerTool(
    "create_task",
    {
      description:
        createTaskGuideHint +
        "Create one Raw Task. task_type is 0 Image, 1 LLM, or 3 Video. model_not_ready responses still include client_task_id and the task keeps running—continue with get_task. On success, Image tasks include result_download_urls and Video tasks include result_download_url. Use save_task_image or save_task_video for local files.",
      inputSchema: createTaskShape,
    },
    (args) =>
      run(async () => {
        try {
          const { body } = await client.json("POST", "/inference_tasks", { body: args });
          return jsonResult({ client_task: body.data });
        } catch (error) {
          if (error instanceof ApiError && error.body && typeof error.body === "object") {
            const body = error.body as { error?: { code?: string }; client_task_id?: number };
            if (body.error?.code === "model_not_ready") {
              return jsonResult({ error: body.error, client_task_id: body.client_task_id });
            }
          }
          throw error;
        }
      }),
  );

  server.registerTool(
    "batch_create_tasks",
    {
      description:
        createTaskGuideHint +
        `Create 1 to ${MAX_BATCH_SIZE} Raw Tasks in one call. Same task fields as create_task per item. Items may return model_not_ready with client_task_id while the task keeps running.`,
      inputSchema: {
        tasks_json: z
          .string()
          .describe("JSON array of create task objects with task_args, task_type, and optional min_vram and queue_timeout. Pair each queue_timeout (positive integer seconds) with the project Cost Level based on budget and urgency."),
      },
    },
    ({ tasks_json }) =>
      run(async () => {
        const tasks = parseJsonArray(tasks_json, "tasks_json");
        const { status, body } = await client.json("POST", "/inference_tasks/batch", {
          body: { tasks },
          partialStatus: 400,
        });
        return jsonResult({ has_error: status !== 200, data: body.data });
      }),
  );

  server.registerTool(
    "estimate_task_credits",
    {
      description:
        costLevelGuideHint +
        "Dry-run create-time Credits and fee for one Raw Task under the current Cost Level. Same task_args, task_type, and optional min_vram as create_task. Does not create a job or lock Credits. This is a create-time estimate; LLM settlement MAY differ when actual token usage differs from precheck estimates. Image and Video settlement matches the create-time Credits.",
      inputSchema: {
        task_args: createTaskShape.task_args,
        task_type: createTaskShape.task_type,
        min_vram: createTaskShape.min_vram,
      },
    },
    (args) =>
      run(async () => {
        const { body } = await client.json("POST", "/inference_tasks/estimate", { body: args });
        return jsonResult(body.data);
      }),
  );

  server.registerTool(
    "get_task",
    {
      description:
        "Get one Raw Task status view by client_task_id. Use after create, including after model_not_ready. On Image/Video success the view includes result_download_urls or result_download_url.",
      inputSchema: { client_task_id: idSchema.describe("Task id returned by create_task.") },
    },
    ({ client_task_id }) =>
      run(async () => {
        const { body } = await client.json("GET", `/inference_tasks/${client_task_id}`);
        return jsonResult(body.data);
      }),
  );

  server.registerTool(
    "batch_get_task_status",
    {
      description: `Get status for 1 to ${MAX_BATCH_SIZE} Raw Tasks.`,
      inputSchema: { client_task_ids_json: z.string().describe(idListJsonDescription) },
    },
    ({ client_task_ids_json }) =>
      run(async () => {
        const ids = parseIdList(client_task_ids_json, "client_task_ids_json");
        const { body } = await client.json("POST", "/inference_tasks/batch/status", {
          body: { client_task_ids: ids },
        });
        return jsonResult({ data: body.data });
      }),
  );

  server.registerTool(
    "abort_task",
    {
      description: "Abort one Raw Task by client_task_id.",
      inputSchema: { client_task_id: idSchema.describe("Task id returned by create_task.") },
    },
    ({ client_task_id }) =>
      run(async () => {
        const { body } = await client.json("POST", `/inference_tasks/${client_task_id}/abort`);
        return jsonResult(body.data);
      }),
  );

  server.registerTool(
    "batch_abort_tasks",
    {
      description: `Abort 1 to ${MAX_BATCH_SIZE} Raw Tasks.`,
      inputSchema: { client_task_ids_json: z.string().describe(idListJsonDescription) },
    },
    ({ client_task_ids_json }) =>
      run(async () => {
        const ids = parseIdList(client_task_ids_json, "client_task_ids_json");
        const { body } = await client.json("POST", "/inference_tasks/batch/abort", {
          body: { client_task_ids: ids },
        });
        return jsonResult({ data: body.data });
      }),
  );

  server.registerTool(
    "get_task_llm",
    {
      description:
        "Fetch the LLM result JSON text for a successful LLM Raw Task and return it in the tool result. Prefer this for short chat outputs; use save_task_llm for large dumps.",
      inputSchema: { client_task_id: idSchema.describe("Task id of an LLM task.") },
    },
    ({ client_task_id }) =>
      run(async () => textResult(await client.text(`/inference_tasks/${client_task_id}/llm`))),
  );

  server.registerTool(
    "get_cost_level",
    {
      description:
        costLevelGuideHint +
        "Return the project's Cost Level settings: cost_level_mode, priority_gwei, auto_queue_position, auto_max_credits_per_task.",
      inputSchema: {},
    },
    () =>
      run(async () => {
        const { body } = await client.json("GET", "/cost_level");
        return jsonResult(body.data);
      }),
  );

  server.registerTool(
    "set_cost_level",
    {
      description:
        costLevelGuideHint +
        "Partially update project Cost Level. Provide at least one of cost_level_mode, priority_gwei, auto_queue_position, auto_max_credits_per_task. priority_gwei is Gwei and must be a positive multiple of 1000. Do not call this tool unless the user explicitly authorizes changing Cost Level; without that authorization, only propose suggested settings.",
      inputSchema: {
        cost_level_mode: z.enum(["static", "auto"]).optional().describe("static or auto."),
        priority_gwei: z
          .string()
          .optional()
          .describe("Static Cost Level as decimal integer Gwei string (multiple of 1000)."),
        auto_queue_position: z
          .number()
          .int()
          .min(0)
          .max(100)
          .optional()
          .describe("Auto queue position from 0 to 100."),
        auto_max_credits_per_task: z
          .string()
          .optional()
          .describe("Max Credits per task as a positive decimal integer string."),
      },
    },
    (args) =>
      run(async () => {
        const body: Record<string, unknown> = {};
        if (args.cost_level_mode !== undefined) {
          body.cost_level_mode = args.cost_level_mode;
        }
        if (args.priority_gwei !== undefined) {
          body.priority_gwei = args.priority_gwei;
        }
        if (args.auto_queue_position !== undefined) {
          body.auto_queue_position = args.auto_queue_position;
        }
        if (args.auto_max_credits_per_task !== undefined) {
          body.auto_max_credits_per_task = args.auto_max_credits_per_task;
        }
        const { body: responseBody } = await client.json("PUT", "/cost_level", { body });
        return jsonResult(responseBody.data);
      }),
  );

  server.registerTool(
    "get_cost_level_hints",
    {
      description:
        costLevelGuideHint +
        "Return Crynux Network Static min/max priority, median, live queue high/low, default Max Credits, credits_per_gwei, and base_vram for judging Cost Level settings.",
      inputSchema: {},
    },
    () =>
      run(async () => {
        const { body } = await client.json("GET", "/cost_level/hints");
        return jsonResult(body.data);
      }),
  );

  for (const guide of guideResources) {
    server.registerResource(
      guide.name,
      guide.uri,
      {
        description: guide.description,
        mimeType: "text/markdown",
      },
      async (uri) => ({
        contents: [
          {
            uri: uri.href,
            mimeType: "text/markdown",
            text: readGuideByUri(guide.uri),
          },
        ],
      }),
    );
  }

  const promptArgSchema = {
    user_request: z.string().describe("Natural-language request for this task."),
  };

  server.registerPrompt(
    "run_llm_task",
    {
      description: "Run one LLM Raw Task end-to-end and return the text result.",
      argsSchema: promptArgSchema,
    },
    ({ user_request }) => ({
      description: "Run one LLM Raw Task",
      messages: [
        {
          role: "user",
          content: { type: "text", text: renderPromptTemplate("run_llm_task", user_request) },
        },
      ],
    }),
  );

  server.registerPrompt(
    "run_image_task",
    {
      description: "Run one Image Raw Task end-to-end and present public download URLs.",
      argsSchema: promptArgSchema,
    },
    ({ user_request }) => ({
      description: "Run one Image Raw Task",
      messages: [
        {
          role: "user",
          content: { type: "text", text: renderPromptTemplate("run_image_task", user_request) },
        },
      ],
    }),
  );

  server.registerPrompt(
    "run_video_task",
    {
      description: "Run one Video Raw Task end-to-end and present the public download URL.",
      argsSchema: promptArgSchema,
    },
    ({ user_request }) => ({
      description: "Run one Video Raw Task",
      messages: [
        {
          role: "user",
          content: { type: "text", text: renderPromptTemplate("run_video_task", user_request) },
        },
      ],
    }),
  );

  const registerSaveTool = (kind: SaveKind, name: string, description: string) =>
    server.registerTool(
      name,
      { description, inputSchema: saveShape },
      ({ client_task_id, client_task_ids, output_dir }) =>
        run(async () => {
          const ids = collectIds(client_task_id, client_task_ids);
          const dir = path.resolve(output_dir);
          const results = await saveTasks(client, kind, ids, dir);
          const payload = { output_dir: dir, results };
          return results.every((item) => item.error !== undefined)
            ? { ...jsonResult(payload), isError: true }
            : jsonResult(payload);
        }),
    );

  registerSaveTool(
    "llm",
    "save_task_llm",
    "Download the LLM result JSON of one or more successful LLM tasks to local files and return the file paths. The result body is not returned.",
  );
  registerSaveTool(
    "image",
    "save_task_image",
    "Download every PNG of one or more successful Image tasks to local files and return the file paths. File contents are not returned.",
  );
  registerSaveTool(
    "video",
    "save_task_video",
    "Download the MP4 of one or more successful Video tasks to local files and return the file paths. File contents are not returned.",
  );

  return server;
}