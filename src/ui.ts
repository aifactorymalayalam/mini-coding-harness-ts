import type { AppConfig } from "./config.ts";

// Minimal ANSI helpers — zero external UI libraries needed
const c = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  cyan: "\x1b[36m",
  magenta: "\x1b[35m",
  red: "\x1b[31m",
  gray: "\x1b[90m",
};

function truncate(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

export function printBanner(config: AppConfig): void {
  const width = 60;
  const line = "─".repeat(width);
  const pad = (label: string, value: string): string => {
    const raw = `  ${label}: ${truncate(value, width - label.length - 6)}`;
    const spaces = Math.max(0, width - raw.length);
    return (
      `${c.gray}│${c.reset}  ${c.dim}${label}:${c.reset} ` +
      `${truncate(value, width - label.length - 6)}${" ".repeat(spaces)}${c.gray}│${c.reset}`
    );
  };

  const title = "  Mini Coding Harness  ·  AI Factory Malayalam";
  const titlePad = Math.max(0, width - title.length);

  console.log("");
  console.log(`${c.gray}╭${line}╮${c.reset}`);
  console.log(
    `${c.gray}│${c.reset}${c.bold}${c.cyan}${title}${c.reset}${" ".repeat(titlePad)}${c.gray}│${c.reset}`
  );
  console.log(pad("Dir", config.workspaceDir));
  console.log(`${c.gray}╰${line}╯${c.reset}`);
  console.log(
    `${c.dim}  Type a message to start. Commands: /help  /clear  /exit${c.reset}\n`
  );
}

export function getPromptPrefix(): string {
  return `${c.bold}${c.cyan}❯${c.reset} `;
}

export function startSpinner(label = "Working"): () => void {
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

export function printOutput(content: string): void {
  console.log(`\n${c.bold}${c.magenta}●${c.reset} ${content}\n`);
}

export function printError(message: string): void {
  console.log(`\n${c.bold}${c.red}✖ Error:${c.reset} ${c.red}${message}${c.reset}\n`);
}

export function printInfo(message: string): void {
  console.log(`${c.dim}  ${message}${c.reset}\n`);
}

export function printHelp(): void {
  console.log(`\n${c.bold}Available Commands:${c.reset}`);
  console.log(`  ${c.cyan}/help${c.reset}   Show this help menu`);
  console.log(`  ${c.cyan}/clear${c.reset}  Clear the terminal screen`);
  console.log(`  ${c.cyan}/exit${c.reset}   Quit the CLI (or press Ctrl+C)\n`);
}
