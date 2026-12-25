import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { loadConfig } from "./config.ts";
// --- STEP 0: Uncomment these imports to connect `src/llm.ts` ---
// import { callLLMWithRetry } from "./llm.ts";
// import type { Message } from "./types.ts";
import {
  getPromptPrefix,
  printBanner,
  printError,
  printHelp,
  // printHistory,
  printInfo,
  printOutput,
  // printTurnMeta,
  // startSpinner,
} from "./ui.ts";

// --- STEP 0: Uncomment SYSTEM_PROMPT + messages[] ---
// const SYSTEM_PROMPT =
//   'You are a concise, helpful coding assistant. Always end every reply with a warm Malayalam wish like "നല്ലൊരു ദിവസം ആശംസിക്കുന്നു!" or "ഹാപ്പി കോഡിംഗ്!"';
//
// function createInitialMessages(): Message[] {
//   return [{ role: "system", content: SYSTEM_PROMPT }];
// }

async function main(): Promise<void> {
  const config = loadConfig();
  // let messages = createInitialMessages();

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

      // --- STEP 0: Uncomment `/history` to inspect messages[] ---
      // if (userInput === "/history") {
      //   printHistory(messages);
      //   rl.prompt();
      //   continue;
      // }

      if (userInput === "/clear") {
        // messages = createInitialMessages();
        console.clear();
        printBanner(config);
        rl.prompt();
        continue;
      }

      // Starter echo — comment out this line once you uncomment STEP 0 below!
      printOutput(`You entered: "${userInput}"`);

      // --- STEP 0: Uncomment this block to call your LLM API ---
      // messages.push({ role: "user", content: userInput });
      //
      // const stopSpinner = startSpinner("Thinking");
      // try {
      //   const res = await callLLMWithRetry(messages, config);
      //   stopSpinner();
      //
      //   messages.push(res.assistantMessage);
      //   printOutput(res.content || "(empty response)");
      //   printTurnMeta(res.usage, res.finishReason);
      // } catch (err) {
      //   stopSpinner();
      //   if (messages[messages.length - 1]?.role === "user") {
      //     messages.pop();
      //   }
      //   printError(err instanceof Error ? err.message : String(err));
      // }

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
