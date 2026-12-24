import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { loadConfig } from "./config.ts";
import { callLLMWithRetry } from "./llm.ts";
import type { Message } from "./types.ts";
import {
  getPromptPrefix,
  printBanner,
  printError,
  printHelp,
  printHistory,
  printInfo,
  printOutput,
  printTurnMeta,
  startSpinner,
} from "./ui.ts";

const SYSTEM_PROMPT = "You are a concise, helpful coding assistant.";

function createInitialMessages(): Message[] {
  return [{ role: "system", content: SYSTEM_PROMPT }];
}

async function main(): Promise<void> {
  const config = loadConfig();
  let messages = createInitialMessages();

  printBanner(config);

  const rl = createInterface({ input, output });
  rl.setPrompt(getPromptPrefix());

  // Clean Ctrl+C handling
  rl.on("SIGINT", () => {
    console.log("\n");
    printInfo("Goodbye!");
    rl.close();
    process.exit(0);
  });

  rl.prompt();

  try {
    for await (const rawLine of rl) {
      const userInput = rawLine.trim();

      if (!userInput) {
        rl.prompt();
        continue;
      }

      // Built-in slash commands
      if (userInput === "/exit" || userInput === "/quit") {
        printInfo("Goodbye!");
        break;
      }

      if (userInput === "/help") {
        printHelp();
        rl.prompt();
        continue;
      }

      if (userInput === "/history") {
        printHistory(messages);
        rl.prompt();
        continue;
      }

      if (userInput === "/clear") {
        messages = createInitialMessages();
        console.clear();
        printBanner(config);
        printInfo("Conversation history cleared.");
        rl.prompt();
        continue;
      }

      // Starter baseline: ONE single LLM call (no Agent Loop, no Tools yet!)
      // Next step (Building Block #1): replace this with `runAgentLoop()` in `src/loop.ts`.
      messages.push({ role: "user", content: userInput });

      const stopSpinner = startSpinner("Thinking");
      try {
        const res = await callLLMWithRetry(messages, config);
        stopSpinner();

        messages.push(res.assistantMessage);
        printOutput(res.content || "(empty response)");
        printTurnMeta(res.usage, res.finishReason);
      } catch (err) {
        stopSpinner();
        // Roll back the failed user message so the user can retry cleanly
        if (messages[messages.length - 1]?.role === "user") {
          messages.pop();
        }
        printError(err instanceof Error ? err.message : String(err));
      }

      rl.prompt();
    }
  } finally {
    rl.close();
  }
}

main().catch((err) => {
  printError(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
