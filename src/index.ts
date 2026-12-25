import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { loadConfig } from "./config.ts";
import {
  getPromptPrefix,
  printBanner,
  printError,
  printHelp,
  printInfo,
  printOutput,
} from "./ui.ts";

async function main(): Promise<void> {
  const config = loadConfig();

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

      if (userInput === "/clear") {
        console.clear();
        printBanner(config);
        rl.prompt();
        continue;
      }

      // Starter echo — `src/llm.ts` is ready in `src/`, not called here yet!
      // Step 0 live build: define SYSTEM_PROMPT + messages[], push user input,
      // show spinner, call `callLLMWithRetry()`, push assistant reply, and print
      // response + token/stop metadata.
      printOutput(`You entered: "${userInput}"`);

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
