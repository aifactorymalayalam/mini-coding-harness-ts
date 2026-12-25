import type {
  FinishReason,
  HarnessConfig,
  LLMResponse,
  Message,
  TokenUsage,
  ToolCall,
  ToolDefinition,
} from "./types.ts";

export class LLMError extends Error {
  readonly status?: number;
  readonly retryable: boolean;

  constructor(message: string, status?: number, retryable = false) {
    super(message);
    this.name = "LLMError";
    this.status = status;
    this.retryable = retryable;
  }
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function formatConnectionError(err: unknown, config: HarnessConfig): LLMError {
  const msg = err instanceof Error ? err.message : String(err);
  const causeCode =
    err instanceof Error &&
    typeof (err as { cause?: { code?: string } }).cause?.code === "string"
      ? (err as { cause: { code: string } }).cause.code
      : "";

  if (causeCode === "ECONNREFUSED" || msg.includes("ECONNREFUSED")) {
    return new LLMError(
      `Could not connect to ${config.baseUrl}. If using LM Studio, open Developer tab -> Start Server.`,
      undefined,
      false
    );
  }

  return new LLMError(`Network error calling ${config.baseUrl}: ${msg}`, undefined, true);
}

// -----------------------------------------------------------------------------
// 1. OpenAI-Compatible Standard (/v1/chat/completions)
//    Works with LM Studio, Ollama, OpenRouter, OpenAI, Google Gemini, Groq, etc.
// -----------------------------------------------------------------------------

interface OpenAIChatResponse {
  choices?: Array<{
    finish_reason?: string | null;
    message?: {
      role?: string;
      content?: string | null;
      tool_calls?: Array<{
        id: string;
        type?: string;
        function: {
          name: string;
          arguments: string;
        };
      }>;
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
}

function toOpenAIMessages(messages: Message[]): unknown[] {
  return messages.map((msg) => {
    if (msg.role === "assistant" && msg.tool_calls && msg.tool_calls.length > 0) {
      return {
        role: "assistant",
        content: msg.content || null,
        tool_calls: msg.tool_calls.map((tc) => ({
          id: tc.id,
          type: "function",
          function: {
            name: tc.name,
            arguments: tc.arguments,
          },
        })),
      };
    }
    return msg;
  });
}

function normalizeOpenAIFinishReason(
  raw: string | null | undefined,
  hasToolCalls: boolean
): FinishReason {
  // Check "length" first: a tool call cut off at max_tokens must never be executed.
  if (raw === "length") return "length";
  // Some local servers (including certain LM Studio templates) return "stop"
  // even when tool_calls are present. Treat any other tool_calls as "tool_calls".
  if (hasToolCalls) return "tool_calls";
  if (raw === "stop") return "stop";
  if (raw === "tool_calls") return "tool_calls";
  return "other";
}

async function callOpenAICompatible(
  messages: Message[],
  tools: ToolDefinition[],
  config: HarnessConfig
): Promise<LLMResponse> {
  const url = `${config.baseUrl}/chat/completions`;

  const body: Record<string, unknown> = {
    model: config.model,
    messages: toOpenAIMessages(messages),
    temperature: config.temperature,
    max_tokens: config.maxTokens,
  };

  if (tools.length > 0) {
    body.tools = tools;
    body.tool_choice = "auto";
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (config.apiKey) {
    headers.Authorization = `Bearer ${config.apiKey}`;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw formatConnectionError(err, config);
  }

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    throw new LLMError(
      `API error ${response.status} from ${url}: ${errorText.slice(0, 300)}`,
      response.status,
      isRetryableStatus(response.status)
    );
  }

  const data = (await response.json()) as OpenAIChatResponse;
  const choice = data.choices?.[0];
  if (!choice?.message) {
    throw new LLMError("Invalid API response: missing choices[0].message");
  }

  const content = choice.message.content ?? "";
  const toolCalls: ToolCall[] = (choice.message.tool_calls ?? []).map((tc) => ({
    id: tc.id,
    name: tc.function.name,
    arguments: tc.function.arguments ?? "{}",
  }));

  const finishReason = normalizeOpenAIFinishReason(
    choice.finish_reason,
    toolCalls.length > 0
  );

  const usage: TokenUsage | undefined = data.usage
    ? {
        promptTokens: data.usage.prompt_tokens ?? 0,
        completionTokens: data.usage.completion_tokens ?? 0,
        totalTokens:
          data.usage.total_tokens ??
          (data.usage.prompt_tokens ?? 0) + (data.usage.completion_tokens ?? 0),
      }
    : undefined;

  const assistantMessage: Extract<Message, { role: "assistant" }> = {
    role: "assistant",
    content,
    ...(toolCalls.length > 0 ? { tool_calls: toolCalls } : {}),
  };

  return {
    content,
    toolCalls,
    finishReason,
    assistantMessage,
    usage,
  };
}

// -----------------------------------------------------------------------------
// 2. Direct Anthropic Messages API (/v1/messages)
//    Separate headers (x-api-key, anthropic-version), top-level `system`,
//    required `max_tokens`, and typed content blocks.
// -----------------------------------------------------------------------------

interface AnthropicContentBlock {
  type: "text" | "tool_use";
  text?: string;
  id?: string;
  name?: string;
  input?: Record<string, unknown>;
}

interface AnthropicResponse {
  content?: AnthropicContentBlock[];
  stop_reason?: string | null;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
  };
}

function toAnthropicPayload(
  messages: Message[],
  tools: ToolDefinition[],
  config: HarnessConfig
): Record<string, unknown> {
  const systemParts: string[] = [];
  const anthropicMessages: Array<{ role: "user" | "assistant"; content: unknown }> = [];

  for (const msg of messages) {
    if (msg.role === "system") {
      systemParts.push(msg.content);
      continue;
    }

    if (msg.role === "user") {
      anthropicMessages.push({ role: "user", content: msg.content });
      continue;
    }

    if (msg.role === "assistant") {
      if (msg.tool_calls && msg.tool_calls.length > 0) {
        const blocks: unknown[] = [];
        if (msg.content) {
          blocks.push({ type: "text", text: msg.content });
        }
        for (const tc of msg.tool_calls) {
          let parsedInput: Record<string, unknown> = {};
          try {
            parsedInput = JSON.parse(tc.arguments) as Record<string, unknown>;
          } catch {
            parsedInput = {};
          }
          blocks.push({
            type: "tool_use",
            id: tc.id,
            name: tc.name,
            input: parsedInput,
          });
        }
        anthropicMessages.push({ role: "assistant", content: blocks });
      } else {
        anthropicMessages.push({ role: "assistant", content: msg.content });
      }
      continue;
    }

    if (msg.role === "tool") {
      const toolResultBlock = {
        type: "tool_result",
        tool_use_id: msg.tool_call_id,
        content: msg.content,
      };
      const prev = anthropicMessages[anthropicMessages.length - 1];
      if (prev && prev.role === "user" && Array.isArray(prev.content)) {
        prev.content.push(toolResultBlock);
      } else {
        anthropicMessages.push({ role: "user", content: [toolResultBlock] });
      }
    }
  }

  const payload: Record<string, unknown> = {
    model: config.model,
    max_tokens: config.maxTokens, // Required by Anthropic
    // Omit `temperature`: newer Claude models reject non-default values with HTTP 400.
    messages: anthropicMessages,
  };

  if (systemParts.length > 0) {
    payload.system = systemParts.join("\n\n");
  }

  if (tools.length > 0) {
    payload.tools = tools.map((t) => ({
      name: t.function.name,
      description: t.function.description,
      input_schema: t.function.parameters,
    }));
  }

  return payload;
}

function normalizeAnthropicStopReason(
  raw: string | null | undefined,
  hasToolCalls: boolean
): FinishReason {
  if (raw === "max_tokens") return "length";
  if (hasToolCalls || raw === "tool_use") return "tool_calls";
  if (raw === "end_turn" || raw === "stop_sequence") return "stop";
  return "other";
}

async function callAnthropic(
  messages: Message[],
  tools: ToolDefinition[],
  config: HarnessConfig
): Promise<LLMResponse> {
  if (!config.apiKey) {
    throw new LLMError("Missing LLM_API_KEY in .env for Anthropic provider.");
  }

  const url = `${config.baseUrl}/messages`;
  const payload = toAnthropicPayload(messages, tools, config);

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": config.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    throw formatConnectionError(err, config);
  }

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    throw new LLMError(
      `Anthropic API error ${response.status}: ${errorText.slice(0, 300)}`,
      response.status,
      isRetryableStatus(response.status)
    );
  }

  const data = (await response.json()) as AnthropicResponse;
  const blocks = data.content ?? [];

  const textParts: string[] = [];
  const toolCalls: ToolCall[] = [];

  for (const block of blocks) {
    if (block.type === "text" && block.text) {
      textParts.push(block.text);
    } else if (block.type === "tool_use" && block.id && block.name) {
      toolCalls.push({
        id: block.id,
        name: block.name,
        arguments: JSON.stringify(block.input ?? {}),
      });
    }
  }

  const content = textParts.join("\n");
  const finishReason = normalizeAnthropicStopReason(
    data.stop_reason,
    toolCalls.length > 0
  );

  const usage: TokenUsage | undefined = data.usage
    ? {
        promptTokens: data.usage.input_tokens ?? 0,
        completionTokens: data.usage.output_tokens ?? 0,
        totalTokens:
          (data.usage.input_tokens ?? 0) + (data.usage.output_tokens ?? 0),
      }
    : undefined;

  const assistantMessage: Extract<Message, { role: "assistant" }> = {
    role: "assistant",
    content,
    ...(toolCalls.length > 0 ? { tool_calls: toolCalls } : {}),
  };

  return {
    content,
    toolCalls,
    finishReason,
    assistantMessage,
    usage,
  };
}

// -----------------------------------------------------------------------------
// 3. Public Entry Points (Single Call + Infra-Error Retry Wrapper)
// -----------------------------------------------------------------------------

export async function callLLM(
  messages: Message[],
  config: HarnessConfig,
  tools: ToolDefinition[] = []
): Promise<LLMResponse> {
  if (config.provider === "anthropic") {
    return callAnthropic(messages, tools, config);
  }
  return callOpenAICompatible(messages, tools, config);
}

/**
 * Retries ONLY infrastructure errors (429 rate limits, 5xx, transient network drops)
 * OUTSIDE `messages[]` so temporary infra failures never pollute LLM context.
 */
export async function callLLMWithRetry(
  messages: Message[],
  config: HarnessConfig,
  tools: ToolDefinition[] = [],
  maxRetries = 3
): Promise<LLMResponse> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await callLLM(messages, config, tools);
    } catch (err) {
      lastError = err;
      const isRetryable = err instanceof LLMError && err.retryable;
      if (!isRetryable || attempt === maxRetries) {
        throw err;
      }

      const delayMs = 1000 * 2 ** attempt; // 1s, 2s, 4s
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  throw lastError;
}
