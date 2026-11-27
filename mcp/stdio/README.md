# crynux-as-mcp

Local MCP stdio server for the Crynux AS Raw Task API. It creates and manages tasks for LLM, Image, and Video models and saves results to local files.

## Usage

```json
{
  "mcpServers": {
    "crynux-as": {
      "command": "npx",
      "args": ["-y", "crynux-as-mcp"],
      "env": {
        "CRYNUX_AS_BASE_URL": "https://api.crynux-as.xyz/api/<endpoint_token>/v1",
        "CRYNUX_AS_API_KEY": "<project-api-key>"
      }
    }
  }
}
```

| Variable | Required | Description |
|----------|----------|-------------|
| `CRYNUX_AS_BASE_URL` | yes | Project Base URL from Crynux AS WebUI. MUST end with `/api/<endpoint_token>/v1`. |
| `CRYNUX_AS_API_KEY` | yes | Project API key, sent as `Authorization: Bearer`. |

## Tools

| Tool | Description |
|------|-------------|
| `list_models` | List models. Optional `catalog`: `all`, `chat`, `image`, or `video`. |
| `create_task` | Create one task. `task_type` is `0` Image, `1` LLM, or `3` Video. |
| `batch_create_tasks` | Create 1 to 100 tasks from `tasks_json`. |
| `get_task` | Get one task status. |
| `batch_get_task_status` | Get status for 1 to 100 tasks from `client_task_ids_json`. |
| `abort_task` | Abort one task. |
| `batch_abort_tasks` | Abort 1 to 100 tasks from `client_task_ids_json`. |
| `get_task_llm` | Return the LLM result text of a successful task. |
| `save_task_llm` | Save LLM result JSON files and return the paths. |
| `save_task_image` | Save every PNG of Image tasks and return the paths. |
| `save_task_video` | Save the MP4 of Video tasks and return the paths. |

The save tools accept `client_task_id`, `client_task_ids`, or both, and require `output_dir`. They return file paths only. Image and Video downloads use the authenticated Raw Task result routes first and fall back to `result_download_urls` / `result_download_url` from the successful task status response.

Saved files are named `crynux-task-<id>.json`, `crynux-task-<id>-image-<index>.png`, and `crynux-task-<id>.mp4`. Existing files with the same name are overwritten.

## Build

```bash
npm install
npm run build
```
