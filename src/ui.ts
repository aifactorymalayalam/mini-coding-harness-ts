import type { FinishReason, HarnessConfig, Message } from "./types.ts";

// Minimal ANSI helpers — zero external UI libraries needed
const c = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  cyan: "\x1b[36m",
  magenta: "\x1b[35m",
  yellow: "\x1b[33m",
  green: "\x1b[32m",
  red: "\x1b[31m",
  gray: "\x1b[90m",
};

function truncate(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

export function printBanner(config: HarnessConfig): void {
  const width = 62;
  const line = "─".repeat(width);
  const pad = (label: string, value: string): string => {
    const truncated = truncate(value, width - label.length - 6);
    const raw = `  ${label}: ${truncated}`;
    const spaces = Math.max(0, width - raw.length);
    return (
      `${c.gray}│${c.reset}  ${c.dim}${label}:${c.reset} ` +
      `${truncated}${" ".repeat(spaces)}${c.gray}│${c.reset}`
    );
  };

  const title = "  Mini Coding Harness  ·  AI Factory Malayalam";
  const titlePad = Math.max(0, width - title.length);

  console.log("");
  console.log(`${c.gray}╭${line}╮${c.reset}`);
  console.log(
    `${c.gray}│${c.reset}${c.bold}${c.cyan}${title}${c.reset}${" ".repeat(titlePad)}${c.gray}│${c.reset}`
  );
  console.log(pad("Model", `${config.model} (${config.provider})`));
  console.log(pad("API", config.baseUrl));
  console.log(pad("Dir", config.workspaceDir));
  console.log(`${c.gray}╰${line}╯${c.reset}`);
  console.log(
    `${c.dim}  Type a prompt to start. Commands: /help  /history  /clear  /exit${c.reset}\n`
  );
}

export function getPromptPrefix(): string {
  return `${c.bold}${c.cyan}❯${c.reset} `;
}

export function startSpinner(label = "Thinking"): () => void {
  const frames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
  let i = 0;

  if (!process.stdout.isTTY) {
    process.stdout.write(`${label}...\n`);
    return () => {};
  }

  const timer = setInterval(() => {
    const frame = frames[i % frames.length];
    process.stdout.write(
      `\r${c.magenta}${frame}${c.reset} ${c.dim}${label}...${c.reset}`
    );
    i += 1;
  }, 80);

  return () => {
    clearInterval(timer);
    process.stdout.write("\r\x1b[2K");
  };
}

export function printToolStep(
  step: number,
  toolName: string,
  argsJson: string,
  result: string
): void {
  const compactArgs = argsJson.replace(/\s+/g, " ").trim();
  const preview = truncate(result.replace(/\r?\n/g, ", "), 90);
  console.log(
    `  ${c.yellow}[Step ${step}]${c.reset} ${c.cyan}${toolName}${c.reset}${c.dim}(${compactArgs})${c.reset}`
  );
  console.log(`  ${c.gray}↳ ${preview}${c.reset}`);
}

export function printOutput(content: string): void {
  console.log(`\n${c.bold}${c.magenta}●${c.reset} ${content}\n`);
}

export function printTurnMeta(
  steps: number,
  totalTokens: number,
  finishReason: FinishReason
): void {
  const tokenPart = totalTokens > 0 ? ` · tokens: ${totalTokens} total` : "";
  console.log(
    `${c.dim}  [steps: ${steps}${tokenPart} | stop: ${finishReason}]${c.reset}\n`
  );
}

export function printError(message: string): void {
  console.log(`\n${c.bold}${c.red}✖ Error:${c.reset} ${c.red}${message}${c.reset}\n`);
}

export function printInfo(message: string): void {
  console.log(`${c.dim}  ${message}${c.reset}\n`);
}

export function printHistory(messages: Message[]): void {
  console.log(`\n${c.bold}Conversation History (${messages.length} messages):${c.reset}`);
  messages.forEach((msg, index) => {
    const roleColor =
      msg.role === "system"
        ? c.gray
        : msg.role === "user"
          ? c.cyan
          : msg.role === "assistant"
            ? c.magenta
            : c.green;

    const toolInfo =
      msg.role === "assistant" && msg.tool_calls?.length
        ? ` [tool_calls: ${msg.tool_calls.map((t) => `${t.name}(${t.arguments})`).join(", ")}]`
        : msg.role === "tool"
          ? ` [tool_call_id: ${msg.tool_call_id}]`
          : "";

    const body = truncate(msg.content.replace(/\r?\n/g, " "), 100);
    console.log(
      `  ${c.dim}${index + 1}.${c.reset} ${roleColor}${msg.role}${c.reset}${c.yellow}${toolInfo}${c.reset} ${body}`
    );
  });
  console.log("");
}

export function printHelp(): void {
  console.log(`\n${c.bold}Available Commands:${c.reset}`);
  console.log(`  ${c.cyan}/help${c.reset}     Show this help menu`);
  console.log(`  ${c.cyan}/history${c.reset}  Inspect the raw messages[] array (all 4 roles)`);
  console.log(`  ${c.cyan}/clear${c.reset}    Clear the terminal and reset conversation history`);
  console.log(`  ${c.cyan}/exit${c.reset}     Quit the CLI (or press Ctrl+C)\n`);
}
