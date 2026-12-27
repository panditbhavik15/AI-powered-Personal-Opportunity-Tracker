// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Server-only adapter for an OpenAI-compatible chat completions endpoint.
// The API key is read from the environment and never sent to the browser.

export type ProviderFailureReason =
  | "config-error"
  | "timeout"
  | "rate-limit"
  | "http-error"
  | "network-error"
  | "invalid-response";

export class ProviderError extends Error {
  readonly reason: ProviderFailureReason;
  readonly status?: number;

  constructor(reason: ProviderFailureReason, message: string, status?: number) {
    super(message);
    this.name = "ProviderError";
    this.reason = reason;
    this.status = status;
  }
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export type ProviderResponseFormat =
  | { type: "json_object" }
  | {
      type: "json_schema";
      json_schema: {
        name: string;
        strict?: boolean;
        schema: Record<string, unknown>;
      };
    };

export interface ProviderRequest {
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  /** Defaults to { type: "json_object" } when omitted. */
  responseFormat?: ProviderResponseFormat;
}

export interface ProviderUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface ProviderResponse {
  content: string;
  model: string;
  usage?: ProviderUsage;
}

export interface ProviderConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

export interface CallProviderOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  env?: NodeJS.ProcessEnv;
}

export const PROVIDER_TIMEOUT_MS = 20000;
export const DEFAULT_PROVIDER_BASE_URL = "https://api.openai.com/v1";
/** Gemini endpoint that speaks the OpenAI chat completions format. */
export const GEMINI_COMPATIBLE_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";

/**
 * Opt-in provider-native JSON Schema output. Providers that only support JSON
 * mode keep working with the default when this is not enabled.
 */
export function isJsonSchemaOutputEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const value = (env.AI_STRUCTURED_OUTPUT ?? "").trim().toLowerCase();
  return value === "true" || value === "json_schema";
}

export function readProviderConfig(env: NodeJS.ProcessEnv = process.env): ProviderConfig {
  const genericKey = env.AI_PROVIDER_API_KEY?.trim();
  const geminiKey = env.GEMINI_API_KEY?.trim();
  const apiKey = genericKey || geminiKey;
  const model = env.AI_MODEL?.trim();
  const defaultBaseUrl = geminiKey && !genericKey ? GEMINI_COMPATIBLE_BASE_URL : DEFAULT_PROVIDER_BASE_URL;
  const baseUrl = (env.AI_PROVIDER_BASE_URL?.trim() || defaultBaseUrl).replace(/\/+$/, "");

  if (!apiKey) {
    throw new ProviderError("config-error", "AI_PROVIDER_API_KEY or GEMINI_API_KEY is not set.");
  }
  if (!model) {
    throw new ProviderError("config-error", "AI_MODEL is not set.");
  }
  return { apiKey, baseUrl, model };
}

interface ChatCompletionPayload {
  choices?: Array<{ message?: { content?: unknown } }>;
  model?: unknown;
  usage?: {
    prompt_tokens?: unknown;
    completion_tokens?: unknown;
    total_tokens?: unknown;
  };
}

function toNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

export async function callProvider(
  request: ProviderRequest,
  options: CallProviderOptions = {},
): Promise<ProviderResponse> {
  const config = readProviderConfig(options.env);
  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? PROVIDER_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetchImpl(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        authorization: `Bearer ${config.apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: config.model,
        messages: request.messages,
        temperature: request.temperature ?? 0,
        ...(request.maxTokens ? { max_tokens: request.maxTokens } : {}),
        response_format: request.responseFormat ?? { type: "json_object" },
      }),
    });
  } catch (error) {
    const name = (error as { name?: string } | null)?.name;
    if (name === "AbortError" || name === "TimeoutError") {
      throw new ProviderError("timeout", "The model took too long to answer.");
    }
    throw new ProviderError("network-error", "Could not reach the model provider.");
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 429) {
    await response.body?.cancel().catch(() => undefined);
    throw new ProviderError("rate-limit", "The model provider rate limit was reached.", 429);
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw new ProviderError("http-error", `The model provider returned HTTP ${response.status}.`, response.status);
  }

  let payload: ChatCompletionPayload;
  try {
    payload = (await response.json()) as ChatCompletionPayload;
  } catch {
    throw new ProviderError("invalid-response", "The model provider returned a non-JSON response.");
  }

  const content = payload.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    throw new ProviderError("invalid-response", "The model provider returned no message content.");
  }

  const usage = payload.usage
    ? {
        promptTokens: toNumber(payload.usage.prompt_tokens),
        completionTokens: toNumber(payload.usage.completion_tokens),
        totalTokens: toNumber(payload.usage.total_tokens),
      }
    : undefined;

  return {
    content,
    model: typeof payload.model === "string" && payload.model ? payload.model : config.model,
    usage,
  };
}
