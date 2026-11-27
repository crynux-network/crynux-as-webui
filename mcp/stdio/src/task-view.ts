export const TASK_TYPE_IMAGE = 0;
export const TASK_TYPE_LLM = 1;
export const TASK_TYPE_VIDEO = 3;

export interface TaskView {
  id: number;
  task_type: number;
  status: string;
  phase: string;
  error_message?: string;
  result_download_hash?: string;
  result_download_urls?: string[];
  result_download_url?: string;
  [key: string]: unknown;
}
