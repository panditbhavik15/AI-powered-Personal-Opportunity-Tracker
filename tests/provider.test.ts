import { describe, expect, it, vi } from "vitest";

import {
  callProvider,
  isJsonSchemaOutputEnabled,
  ProviderError,
  readProviderConfig,
  type ProviderRequest,
  type ProviderResponseFormat,
} from "@/lib/ai/provider";

const ENV = {
  AI_PROVIDER_API_KEY: "test-key",
  AI_MODEL: "test-model",
  AI_PROVIDER_BASE_URL: "https://llm.example/v1/",
} as unknown as NodeJS.ProcessEnv;

const REQUEST: ProviderRequest = {
  messages: [
    { role: "system", content: "sys" },
    { role: "user", content: "hello" },
  ],
  temperature: 0,
};

function completionResponse(content: string, extra: Record<string, unknown> = {}) {
  return new Response(
    JSON.stringify({
      model: "test-model",
      choices: [{ message: { content } }],
      usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 },
      ...extra,
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
}

describe("readProviderConfig", () => {
  it("reads the key, model, and base URL", () => {
    expect(readProviderConfig(ENV)).toEqual({
      apiKey: "test-key",
      model: "test-model",
      baseUrl: "https://llm.example/v1",
    });
  });

  it("uses the default base URL when none is set", () => {
    const config = readProviderConfig({
      AI_PROVIDER_API_KEY: "k",
      AI_MODEL: "m",
    } as unknown as NodeJS.ProcessEnv);
    expect(config.baseUrl).toBe("https://api.openai.com/v1");
  });

  it("uses GEMINI_API_KEY and the Gemini compatible endpoint when only that key is set", () => {
    const config = readProviderConfig({
      GEMINI_API_KEY: "gem-key",
      AI_MODEL: "gemini-2.0-flash",
    } as unknown as NodeJS.ProcessEnv);
    expect(config.apiKey).toBe("gem-key");
    expect(config.baseUrl).toBe("https://generativelanguage.googleapis.com/v1beta/openai");
  });

  it("throws a config error when the key is missing", () => {
    try {
      readProviderConfig({ AI_MODEL: "m" } as unknown as NodeJS.ProcessEnv);
      expect.fail("expected a config error");
    } catch (error) {
      expect(error).toBeInstanceOf(ProviderError);
      expect((error as ProviderError).reason).toBe("config-error");
    }
  });

  it("throws a config error when the model is missing", () => {
    try {
      readProviderConfig({ AI_PROVIDER_API_KEY: "k" } as unknown as NodeJS.ProcessEnv);
      expect.fail("expected a config error");
    } catch (error) {
      expect(error).toBeInstanceOf(ProviderError);
      expect((error as ProviderError).reason).toBe("config-error");
    }
  });
});

describe("isJsonSchemaOutputEnabled", () => {
  it("is opt-in and accepts true or json_schema", () => {
    expect(isJsonSchemaOutputEnabled({} as unknown as NodeJS.ProcessEnv)).toBe(false);
    expect(
      isJsonSchemaOutputEnabled({ AI_STRUCTURED_OUTPUT: "false" } as unknown as NodeJS.ProcessEnv),
    ).toBe(false);
    expect(
      isJsonSchemaOutputEnabled({ AI_STRUCTURED_OUTPUT: "true" } as unknown as NodeJS.ProcessEnv),
    ).toBe(true);
    expect(
      isJsonSchemaOutputEnabled({ AI_STRUCTURED_OUTPUT: " JSON_SCHEMA " } as unknown as NodeJS.ProcessEnv),
    ).toBe(true);
  });
});

describe("callProvider", () => {
  it("sends a chat completion request with temperature 0 and JSON mode", async () => {
    const fetchImpl = vi.fn(async () => completionResponse('{"ok":true}'));
    const result = await callProvider(REQUEST, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      env: ENV,
    });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://llm.example/v1/chat/completions");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer test-key");
    const body = JSON.parse(String(init.body));
    expect(body.model).toBe("test-model");
    expect(body.temperature).toBe(0);
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body.messages).toEqual(REQUEST.messages);

    expect(result).toEqual({
      content: '{"ok":true}',
      model: "test-model",
      usage: { promptTokens: 10, completionTokens: 20, totalTokens: 30 },
    });
  });

  it("sends provider-native JSON Schema output when requested", async () => {
    const fetchImpl = vi.fn(async () => completionResponse('{"summary":"ok"}'));
    const responseFormat: ProviderResponseFormat = {
      type: "json_schema",
      json_schema: {
        name: "test_answer",
        strict: true,
        schema: {
          type: "object",
          properties: { summary: { type: "string" } },
          required: ["summary"],
          additionalProperties: false,
        },
      },
    };
    await callProvider(
      { ...REQUEST, responseFormat },
      { fetchImpl: fetchImpl as unknown as typeof fetch, env: ENV },
    );
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    expect(body.response_format).toEqual(responseFormat);
  });

  it("returns body with no usage when the provider omits it", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: "{}" } }] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    const result = await callProvider(REQUEST, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      env: ENV,
    });
    expect(result.content).toBe("{}");
    expect(result.model).toBe("test-model");
    expect(result.usage).toBeUndefined();
  });

  it("maps HTTP 429 to a rate-limit error", async () => {
    const fetchImpl = vi.fn(async () => new Response("slow down", { status: 429 }));
    await expect(
      callProvider(REQUEST, { fetchImpl: fetchImpl as unknown as typeof fetch, env: ENV }),
    ).rejects.toMatchObject({ reason: "rate-limit", status: 429 });
  });

  it("maps other failed statuses to an http-error", async () => {
    const fetchImpl = vi.fn(async () => new Response("boom", { status: 503 }));
    await expect(
      callProvider(REQUEST, { fetchImpl: fetchImpl as unknown as typeof fetch, env: ENV }),
    ).rejects.toMatchObject({ reason: "http-error", status: 503 });
  });

  it("maps a non-JSON response to an invalid-response error", async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response("<html>bad gateway</html>", {
          status: 200,
          headers: { "content-type": "text/html" },
        }),
    );
    await expect(
      callProvider(REQUEST, { fetchImpl: fetchImpl as unknown as typeof fetch, env: ENV }),
    ).rejects.toMatchObject({ reason: "invalid-response" });
  });

  it("maps a missing message content to an invalid-response error", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ choices: [] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    await expect(
      callProvider(REQUEST, { fetchImpl: fetchImpl as unknown as typeof fetch, env: ENV }),
    ).rejects.toMatchObject({ reason: "invalid-response" });
  });

  it("maps a network failure to a network-error", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(
      callProvider(REQUEST, { fetchImpl: fetchImpl as unknown as typeof fetch, env: ENV }),
    ).rejects.toMatchObject({ reason: "network-error" });
  });

  it("maps an aborted request to a timeout", async () => {
    const fetchImpl = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const error = new Error("aborted");
            error.name = "AbortError";
            reject(error);
          });
        }),
    );
    await expect(
      callProvider(REQUEST, {
        fetchImpl: fetchImpl as unknown as typeof fetch,
        env: ENV,
        timeoutMs: 10,
      }),
    ).rejects.toMatchObject({ reason: "timeout" });
  });

  it("fails with a config error before calling fetch when the key is missing", async () => {
    const fetchImpl = vi.fn();
    await expect(
      callProvider(REQUEST, {
        fetchImpl: fetchImpl as unknown as typeof fetch,
        env: { AI_MODEL: "m" } as unknown as NodeJS.ProcessEnv,
      }),
    ).rejects.toMatchObject({ reason: "config-error" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
