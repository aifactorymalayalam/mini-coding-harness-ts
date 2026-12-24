export type Provider = "openai-compatible" | "anthropic";

export interface HarnessConfig {
  workspaceDir: string;
  provider: Provider;
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
  maxTokens: number;
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: string;
}

export type Message =
  | {
      role: "system";
      content: string;
    }
  | {
      role: "user";
      content: string;
    }
  | {
      role: "assistant";
      content: string;
      tool_calls?: ToolCall[];
    }
  | {
      role: "tool";
      tool_call_id: string;
      content: string;
    };

export interface ToolDefinition {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: {
      type: "object";
      properties: Record<string, { type: string; description: string }>;
      required?: string[];
    };
  };
}

export type ToolExecutor = (
  name: string,
  args: Record<string, unknown>
) => Promise<string>;

export type FinishReason = "stop" | "tool_calls" | "length" | "other";

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface LLMResponse {
  content: string;
  toolCalls: ToolCall[];
  finishReason: FinishReason;
  assistantMessage: Extract<Message, { role: "assistant" }>;
  usage?: TokenUsage;
}

export type LoopStatus = "completed" | "doom_loop" | "max_steps" | "stopped";

export interface LoopResult {
  status: LoopStatus;
  content: string;
  steps: number;
  totalTokens: number;
  lastFinishReason: FinishReason;
}

export interface LoopOptions {
  maxSteps?: number;
  onToolStep?: (event: {
    step: number;
    toolName: string;
    argumentsJson: string;
    result: string;
  }) => void;
}
