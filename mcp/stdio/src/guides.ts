import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const taskVersions = JSON.parse(
  readFileSync(new URL("../task-versions.json", import.meta.url), "utf8"),
);

export const GUIDE_URI_RAW_TASK = "crynux://guides/raw-task";
export const GUIDE_URI_COST_LEVEL = "crynux://guides/cost-level";
export const GUIDE_URI_VRAM_MODELS = "crynux://guides/vram-models";
export const GUIDE_URI_TASK_ARGS_LLM = "crynux://guides/task-args/llm";
export const GUIDE_URI_TASK_ARGS_IMAGE = "crynux://guides/task-args/image";
export const GUIDE_URI_TASK_ARGS_VIDEO = "crynux://guides/task-args/video";

const guideFiles: Record<string, string> = {
  [GUIDE_URI_RAW_TASK]: "raw-task.md",
  [GUIDE_URI_COST_LEVEL]: "cost-level.md",
  [GUIDE_URI_VRAM_MODELS]: "vram-models.md",
  [GUIDE_URI_TASK_ARGS_LLM]: "task-args-llm.md",
  [GUIDE_URI_TASK_ARGS_IMAGE]: "task-args-image.md",
  [GUIDE_URI_TASK_ARGS_VIDEO]: "task-args-video.md",
};

const promptFiles: Record<string, string> = {
  run_llm_task: "prompts/run_llm_task.md",
  run_image_task: "prompts/run_image_task.md",
  run_video_task: "prompts/run_video_task.md",
};

function guidesRoot(): string {
  return path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "guides");
}

export function readGuideByUri(uri: string): string {
  const file = guideFiles[uri];
  if (!file) {
    throw new Error(`unknown resource ${uri}`);
  }
  return readFileSync(path.join(guidesRoot(), file), "utf8")
    .replaceAll("{{llm_version}}", taskVersions.llm)
    .replaceAll("{{image_version}}", taskVersions.image)
    .replaceAll("{{video_version}}", taskVersions.video);
}

export function renderPromptTemplate(name: string, userRequest: string): string {
  const file = promptFiles[name];
  if (!file) {
    throw new Error(`unknown prompt ${name}`);
  }
  const body = readFileSync(path.join(guidesRoot(), file), "utf8");
  const request = userRequest.trim() === "" ? "(no user_request provided)" : userRequest;
  return body.replaceAll("{{user_request}}", request);
}

export const guideResources = [
  {
    uri: GUIDE_URI_RAW_TASK,
    name: "Raw Task and MCP guide",
    description:
      "Crynux AS MCP overview: workflow, model selection, what vram-models vs task-args guides contain, Cost Level pointer, and errors including model_not_ready.",
  },
  {
    uri: GUIDE_URI_COST_LEVEL,
    name: "Cost Level guide",
    description:
      "Cost Level modes, field values, hints for reasonableness, create-time Credits estimate, and MCP get/set tools.",
  },
  {
    uri: GUIDE_URI_VRAM_MODELS,
    name: "VRAM and model guide",
    description:
      "Model/quant selection only: primary LLM/Image/Video picks and video T2V/I2V/FLF2V checkpoints by 24/32/80/96 GB. No TaskArgs JSON — use the task-args guides for fields and examples.",
  },
  {
    uri: GUIDE_URI_TASK_ARGS_LLM,
    name: "LLM TaskArgs guide",
    description:
      "LLM TaskArgs field reference and complete example JSON for each VRAM-tier LLM pick. Model/quant tables are in crynux://guides/vram-models.",
  },
  {
    uri: GUIDE_URI_TASK_ARGS_IMAGE,
    name: "Image TaskArgs guide",
    description:
      "Image TaskArgs field reference and complete example JSON for each VRAM-tier Image pick. Model/quant tables are in crynux://guides/vram-models.",
  },
  {
    uri: GUIDE_URI_TASK_ARGS_VIDEO,
    name: "Video TaskArgs guide",
    description:
      "Video TaskArgs field reference and complete example JSON for T2V/I2V/FLF2V per VRAM tier. Checkpoint pick tables are in crynux://guides/vram-models.",
  },
] as const;
