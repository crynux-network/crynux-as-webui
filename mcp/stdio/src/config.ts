export interface Config {
  /** Project Raw/OpenAI API base, e.g. https://api.example.com/api/<endpoint_token>/v1 */
  apiBaseUrl: string;
  apiKey: string;
}

function readEnv(env: NodeJS.ProcessEnv, name: string): string {
  return (env[name] ?? "").trim();
}

/**
 * Accepts the project Base URL shown in Crynux AS WebUI:
 * `{origin}/api/{endpoint_token}/v1` with an optional trailing slash.
 */
export function parseProjectBaseUrl(input: string): string {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new Error(
      "CRYNUX_AS_BASE_URL must be the project Base URL such as https://api.crynux-as.xyz/api/<endpoint_token>/v1",
    );
  }
  const pathname = url.pathname.replace(/\/+$/, "");
  if (!pathname.endsWith("/v1")) {
    throw new Error(
      "CRYNUX_AS_BASE_URL must be the project Base URL ending with /api/<endpoint_token>/v1",
    );
  }
  return `${url.origin}${pathname}`;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const rawBaseUrl = readEnv(env, "CRYNUX_AS_BASE_URL");
  const apiKey = readEnv(env, "CRYNUX_AS_API_KEY");
  const missing = [
    ["CRYNUX_AS_BASE_URL", rawBaseUrl],
    ["CRYNUX_AS_API_KEY", apiKey],
  ]
    .filter(([, value]) => value === "")
    .map(([name]) => name);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }
  return { apiBaseUrl: parseProjectBaseUrl(rawBaseUrl), apiKey };
}
