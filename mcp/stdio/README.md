# @crynux/crynux-as-mcp

Create videos, images, and text directly in your desktop AI app.

Connect Claude Desktop, ChatGPT, and other MCP-capable clients to Crynux AS with a short config, then start creating right away—without writing code or managing generation settings.

Built-in MCP guides teach your AI how to pick models and control parameters.

This local package also saves LLM, Image, and Video results to files on your machine when you need them offline.

## Usage

```json
{
  "mcpServers": {
    "crynux-as": {
      "command": "npx",
      "args": ["-y", "@crynux/crynux-as-mcp"],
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

## Resources and guides

Guides ship inside this package as MCP resources (`text/markdown`). Clients can read them before calling tools. Create/estimate and Cost Level tool descriptions also point at the matching guide URIs.

| URI | Description |
|-----|-------------|
| `crynux://guides/raw-task` | MCP overview: workflow, model selection, what `vram-models` vs `task-args/*` contain, Cost Level pointer, and errors such as `model_not_ready`. |
| `crynux://guides/cost-level` | Cost Level modes, fields, hints, create-time Credits estimate, and get/set tools. |
| `crynux://guides/vram-models` | Which Chat, Image, and Video model and quant to use on 24/32/80/96 GB GPUs. |
| `crynux://guides/task-args/llm` | LLM TaskArgs field reference and complete example JSON per VRAM-tier model. |
| `crynux://guides/task-args/image` | Image TaskArgs field reference and complete example JSON per VRAM-tier model. |
| `crynux://guides/task-args/video` | Video TaskArgs field reference and complete example JSON for T2V/I2V/FLF2V per VRAM tier. |

Source markdown lives under `guides/` in this package (including `guides/prompts/` for prompt templates).

## Prompts

Each prompt takes a required `user_request` string and returns instructions for an end-to-end run.

| Prompt | Description |
|--------|-------------|
| `run_llm_task` | Run one LLM task and return text via `get_task_llm`. |
| `run_image_task` | Run one Image task and present `result_download_urls` (or save locally). |
| `run_video_task` | Run one Video task and present `result_download_url` (or save locally). |

## Tools

| Tool | Description |
|------|-------------|
| `list_models` | List models. Optional `catalog`: `all`, `chat`, `image`, or `video`. |
| `create_task` | Create one task. `task_type` is `0` Image, `1` LLM, or `3` Video. |
| `batch_create_tasks` | Create 1 to 100 tasks from `tasks_json`. |
| `estimate_task_credits` | Dry-run create-time Credits and fee under the current Cost Level. |
| `get_task` | Get one task status. |
| `batch_get_task_status` | Get status for 1 to 100 tasks from `client_task_ids_json`. |
| `abort_task` | Abort one task. |
| `batch_abort_tasks` | Abort 1 to 100 tasks from `client_task_ids_json`. |
| `get_task_llm` | Return the LLM result text of a successful task. |
| `get_cost_level` | Return the project's Cost Level settings. |
| `set_cost_level` | Partially update Cost Level. Requires explicit user authorization. |
| `get_cost_level_hints` | Network bounds and hints for Cost Level reasonableness checks. |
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
