import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { loadConfig } from "./config.ts";
import { runAgentLoop } from "./loop.ts";
import type { Message, ToolDefinition, ToolExecutor } from "./types.ts";
import {
  getPromptPrefix,
  printBanner,
  printError,
  printHelp,
  printHistory,
  printInfo,
  printOutput,
  printToolStep,
  printTurnMeta,
  startSpinner,
} from "./ui.ts";

const SYSTEM_PROMPT = [
  "You are a concise, helpful coding assistant running inside a minimal TypeScript harness.",
  "When asked about files or folders in the project, use the `list_files` tool instead of guessing.",
].join(" ");

// Single read-only starter tool so we can test our Agent Loop end-to-end.
// (We will build the full `src/tools.ts` registry in Step 2 / Chapter 3.)
const STARTER_TOOLS: ToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "list_files",
      description:
        "List files and subdirectories inside a relative path of the current project.",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: 'Relative folder path to inspect (for example "." or "src").',
          },
        },
        required: ["path"],
      },
    },
  },
];

function createStarterToolExecutor(workspaceDir: string): ToolExecutor {
  return async (name, args) => {
    if (name !== "list_files") {
      return `Error: Unknown tool "${name}". Available tools: list_files.`;
    }

    const relPath = typeof args.path === "string" && args.path.trim() ? args.path.trim() : ".";
    const targetDir = resolve(workspaceDir, relPath);

    try {
      const entries = readdirSync(targetDir, { withFileTypes: true })
        .filter((entry) => entry.name !== "node_modules" && entry.name !== ".git")
        .map((entry) => (entry.isDirectory() ? `${entry.name}/` : entry.name))
        .sort();

      return entries.length > 0 ? entries.join("\n") : "(empty directory)";
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return `Error reading "${relPath}": ${msg}. Try calling list_files with "." first.`;
    }
  };
}

function createInitialMessages(): Message[] {
  return [{ role: "system", content: SYSTEM_PROMPT }];
}

async function main(): Promise<void> {
  const config = loadConfig();
  const executeTool = createStarterToolExecutor(config.workspaceDir);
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

      // Route user prompt through our Agent Loop
      messages.push({ role: "user", content: userInput });

      let stopSpinner = startSpinner("Thinking");
      try {
        const result = await runAgentLoop(
          messages,
          STARTER_TOOLS,
          executeTool,
          config,
          {
            maxSteps: 10,
            onToolStep: ({ step, toolName, argumentsJson, result: toolResult }) => {
              stopSpinner();
              printToolStep(step, toolName, argumentsJson, toolResult);
              stopSpinner = startSpinner("Thinking");
            },
          }
        );

        stopSpinner();
        printOutput(result.content || "(empty response)");
        printTurnMeta(result.steps, result.totalTokens, result.lastFinishReason);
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
