import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { BinaryResponse, CrynuxClient } from "./client.js";
import { TASK_TYPE_IMAGE, TASK_TYPE_LLM, TASK_TYPE_VIDEO, type TaskView } from "./task-view.js";

const MAX_IMAGES_PER_TASK = 100;

const TASK_TYPE_NAMES: Record<number, string> = {
  [TASK_TYPE_IMAGE]: "Image",
  [TASK_TYPE_LLM]: "LLM",
  [TASK_TYPE_VIDEO]: "Video",
};

export interface SaveItemResult {
  client_task_id: number;
  files: string[];
  error?: string;
}

async function loadSuccessfulTask(
  client: CrynuxClient,
  id: number,
  taskType: number,
): Promise<TaskView> {
  const { body } = await client.json("GET", `/inference_tasks/${id}`);
  const view = body?.data as TaskView | undefined;
  if (!view) {
    throw new Error(`task ${id} returned an unexpected response`);
  }
  if (view.task_type !== taskType) {
    throw new Error(
      `task ${id} is a ${TASK_TYPE_NAMES[view.task_type] ?? `type ${view.task_type}`} task, expected ${TASK_TYPE_NAMES[taskType]}`,
    );
  }
  if (view.status !== "success") {
    throw new Error(`task ${id} is not successful (status: ${view.status})`);
  }
  return view;
}

/** Tries the authenticated Raw Task route first, then an absolute public URL when provided. */
async function downloadWithFallback(
  client: CrynuxClient,
  authenticatedRoute: string,
  publicUrl: string | undefined,
): Promise<BinaryResponse> {
  const authenticated = await client.authenticatedBytes(authenticatedRoute);
  if (authenticated.ok || publicUrl === undefined) {
    return authenticated;
  }
  const publicResponse = await client.publicBytes(publicUrl);
  return publicResponse.ok ? publicResponse : authenticated;
}

async function writeResultFile(dir: string, fileName: string, content: Buffer | string): Promise<string> {
  const filePath = path.join(dir, fileName);
  await writeFile(filePath, content);
  return filePath;
}

async function saveLlm(client: CrynuxClient, id: number, dir: string): Promise<string[]> {
  await loadSuccessfulTask(client, id, TASK_TYPE_LLM);
  const text = await client.text(`/inference_tasks/${id}/llm`);
  return [await writeResultFile(dir, `crynux-task-${id}.json`, text)];
}

async function saveImage(client: CrynuxClient, id: number, dir: string): Promise<string[]> {
  const view = await loadSuccessfulTask(client, id, TASK_TYPE_IMAGE);
  const publicUrls = Array.isArray(view.result_download_urls) ? view.result_download_urls : [];
  const files: string[] = [];
  const limit = publicUrls.length > 0 ? publicUrls.length : MAX_IMAGES_PER_TASK;
  for (let index = 0; index < limit; index++) {
    const response = await downloadWithFallback(
      client,
      `/inference_tasks/${id}/images/${index}`,
      publicUrls[index],
    );
    if (!response.ok) {
      if (index === 0) {
        throw new Error(`image download failed: ${response.message}`);
      }
      break;
    }
    files.push(await writeResultFile(dir, `crynux-task-${id}-image-${index}.png`, response.bytes));
  }
  return files;
}

async function saveVideo(client: CrynuxClient, id: number, dir: string): Promise<string[]> {
  const view = await loadSuccessfulTask(client, id, TASK_TYPE_VIDEO);
  const response = await downloadWithFallback(
    client,
    `/inference_tasks/${id}/video`,
    typeof view.result_download_url === "string" ? view.result_download_url : undefined,
  );
  if (!response.ok) {
    throw new Error(`video download failed: ${response.message}`);
  }
  return [await writeResultFile(dir, `crynux-task-${id}.mp4`, response.bytes)];
}

const SAVERS = {
  llm: saveLlm,
  image: saveImage,
  video: saveVideo,
};

export type SaveKind = keyof typeof SAVERS;

/** Saves results of one or more tasks into `dir`. One task failure does not stop the others. */
export async function saveTasks(
  client: CrynuxClient,
  kind: SaveKind,
  ids: number[],
  dir: string,
): Promise<SaveItemResult[]> {
  await mkdir(dir, { recursive: true });
  const results: SaveItemResult[] = [];
  for (const id of ids) {
    try {
      results.push({ client_task_id: id, files: await SAVERS[kind](client, id, dir) });
    } catch (error) {
      results.push({
        client_task_id: id,
        files: [],
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return results;
}
