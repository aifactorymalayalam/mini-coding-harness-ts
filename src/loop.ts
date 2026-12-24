import { callLLMWithRetry } from "./llm.ts";
import type {
  FinishReason,
  HarnessConfig,
  LoopOptions,
  LoopResult,
  Message,
  ToolCall,
  ToolDefinition,
  ToolExecutor,
} from "./types.ts";

/**
 * Safely parses tool arguments and executes the tool.
 * Tool/logic errors are returned as plain strings INSIDE `messages[]`
 * so the model can read the error and self-correct instead of crashing.
 */
async function executeToolSafely(
  executeTool: ToolExecutor,
  call: ToolCall
): Promise<string> {
  let parsedArgs: Record<string, unknown>;
  try {
    const raw = call.arguments.trim() || "{}";
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return `Error: Tool "${call.name}" arguments must be a JSON object.`;
    }
    parsedArgs = parsed as Record<string, unknown>;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return `Error: Invalid JSON arguments for "${call.name}": ${msg}. Please fix the JSON and try again.`;
  }

  try {
    return await executeTool(call.name, parsedArgs);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return `Error executing "${call.name}": ${msg}`;
  }
}

/**
 * Building Block #1 — The Agent Loop (ReAct + Native Tool Calling)
 *
 * Production safety guards built in from day one:
 * 1. Bounded `maxSteps` cap + cumulative token tracking (never `while (true)`).
 * 2. Doom-loop detection (first repeat -> steering hint; second repeat -> hard stop).
 * 3. Two error lanes: infra retries stay in `callLLMWithRetry` outside `messages[]`,
 *    while tool/JSON errors return as `{ role: "tool" }` results inside `messages[]`.
 */
export async function runAgentLoop(
  messages: Message[],
  tools: ToolDefinition[],
  executeTool: ToolExecutor,
  config: HarnessConfig,
  options: LoopOptions = {}
): Promise<LoopResult> {
  const maxSteps = options.maxSteps ?? 10;
  const recentCalls: string[] = [];
  let totalTokens = 0;
  let lastFinishReason: FinishReason = "other";

  for (let step = 1; step <= maxSteps; step++) {
    const res = await callLLMWithRetry(messages, tools, config);
    lastFinishReason = res.finishReason;
    totalTokens += res.usage?.totalTokens ?? 0;

    messages.push(res.assistantMessage);

    // 1. Model finished cleanly with a final answer
    if (res.finishReason === "stop") {
      return {
        status: "completed",
        content: res.content,
        steps: step,
        totalTokens,
        lastFinishReason,
      };
    }

    // 2. Output was truncated at max_tokens — never crash JSON.parse() on half a tool call
    if (res.finishReason === "length") {
      messages.push({
        role: "user",
        content: "Your last response was cut off at the token limit. Please continue concisely.",
      });
      continue;
    }

    // 3. Any non-tool stop without tool calls
    if (res.finishReason !== "tool_calls" || res.toolCalls.length === 0) {
      return {
        status: "stopped",
        content: res.content,
        steps: step,
        totalTokens,
        lastFinishReason,
      };
    }

    // 4. Execute every requested tool call and return matching `tool_call_id` results
    let hitDoomLoop = false;

    for (const call of res.toolCalls) {
      const signature = `${call.name}:${call.arguments.trim()}`;
      const repeatCount = recentCalls.filter((s) => s === signature).length;
      recentCalls.push(signature);

      let result: string;
      if (repeatCount >= 2) {
        result = "Stopped: repeated the exact same tool call too many times.";
        hitDoomLoop = true;
      } else if (repeatCount === 1) {
        result =
          "Warning: You already ran this exact tool call. Do not repeat it — try a different approach or summarize what you found.";
      } else {
        result = await executeToolSafely(executeTool, call);
      }

      // Always push a matching `{ role: "tool", tool_call_id }` for every call
      // so `messages[]` stays API-valid even if we abort on doom_loop.
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: result,
      });

      options.onToolStep?.({
        step,
        toolName: call.name,
        argumentsJson: call.arguments,
        result,
      });
    }

    if (hitDoomLoop) {
      return {
        status: "doom_loop",
        content: "Stopped: detected repeated identical tool calls (doom-loop protection).",
        steps: step,
        totalTokens,
        lastFinishReason,
      };
    }
  }

  return {
    status: "max_steps",
    content: `Stopped: reached the maximum limit of ${maxSteps} steps.`,
    steps: maxSteps,
    totalTokens,
    lastFinishReason,
  };
}
