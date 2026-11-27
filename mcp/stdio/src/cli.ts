#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadConfig } from "./config.js";
import { createServer } from "./server.js";

async function main(): Promise<void> {
  const server = createServer(loadConfig());
  await server.connect(new StdioServerTransport());
}

main().catch((error) => {
  console.error(`crynux-as-mcp failed to start: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
