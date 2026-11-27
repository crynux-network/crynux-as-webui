import type { Config } from "./config.js";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly body: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface BinaryResponse {
  ok: boolean;
  status: number;
  message: string;
  bytes: Buffer;
}

function parseJson(text: string): unknown {
  if (text === "") {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function errorMessage(status: number, body: unknown, text: string): string {
  const error = (body as { error?: { message?: unknown } } | undefined)?.error;
  if (typeof error?.message === "string" && error.message !== "") {
    return error.message;
  }
  const payload = body as { message?: unknown; data?: Record<string, unknown> } | undefined;
  if (payload?.data && typeof payload.data === "object") {
    const fields = Object.entries(payload.data)
      .filter(([, value]) => typeof value === "string" && value !== "")
      .map(([field, value]) => `${field}: ${value as string}`);
    if (fields.length > 0) {
      return fields.join("; ");
    }
  }
  if (typeof payload?.message === "string" && payload.message !== "" && payload.message !== "success") {
    return payload.message;
  }
  const snippet = text.trim().slice(0, 200);
  return snippet === "" ? `HTTP ${status}` : `HTTP ${status}: ${snippet}`;
}

export class CrynuxClient {
  constructor(private readonly config: Config) {}

  private rawUrl(route: string): string {
    return `${this.config.apiBaseUrl}${route}`;
  }

  private authHeaders(): Record<string, string> {
    return { Authorization: `Bearer ${this.config.apiKey}` };
  }

  /**
   * Sends a JSON request and returns the parsed body. Non-2xx statuses throw ApiError,
   * except a status listed in `partialStatus` whose body carries a `data` payload
   * (batch operations report per-item errors with HTTP 400).
   */
  async json(
    method: "GET" | "POST" | "PUT",
    route: string,
    options: { body?: unknown; partialStatus?: number } = {},
  ): Promise<{ status: number; body: any }> {
    const headers: Record<string, string> = { ...this.authHeaders(), Accept: "application/json" };
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    const response = await fetch(this.rawUrl(route), {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const text = await response.text();
    const body = parseJson(text);
    const partial =
      response.status === options.partialStatus &&
      (body as { data?: unknown } | undefined)?.data !== undefined;
    if (!response.ok && !partial) {
      throw new ApiError(response.status, errorMessage(response.status, body, text), body);
    }
    return { status: response.status, body };
  }

  /** Returns the raw response text of a successful request. */
  async text(route: string): Promise<string> {
    const response = await fetch(this.rawUrl(route), {
      headers: this.authHeaders(),
    });
    const text = await response.text();
    if (!response.ok) {
      throw new ApiError(response.status, errorMessage(response.status, parseJson(text), text), parseJson(text));
    }
    return text;
  }

  /** Downloads bytes from an authenticated Raw Task route. */
  authenticatedBytes(route: string): Promise<BinaryResponse> {
    return this.bytes(this.rawUrl(route), this.authHeaders());
  }

  /** Downloads bytes from an absolute public result URL. */
  publicBytes(absoluteUrl: string): Promise<BinaryResponse> {
    return this.bytes(absoluteUrl, {});
  }

  private async bytes(url: string, headers: Record<string, string>): Promise<BinaryResponse> {
    const response = await fetch(url, { headers });
    const buffer = Buffer.from(await response.arrayBuffer());
    if (response.ok) {
      return { ok: true, status: response.status, message: "", bytes: buffer };
    }
    const text = buffer.toString("utf8");
    return {
      ok: false,
      status: response.status,
      message: errorMessage(response.status, parseJson(text), text),
      bytes: buffer,
    };
  }
}
