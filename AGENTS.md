# AGENTS.md — Mini Coding Harness (AI Factory Malayalam)

This repository is a step-by-step educational project for learning **Harness Engineering** by building a coding agent harness from scratch in plain TypeScript.

## Non-Negotiable Rules

1. **Zero runtime dependencies:** Keep `dependencies` empty in `package.json`. Use Node.js built-ins (`node:fs`, `node:path`, `node:child_process`, `node:readline/promises`) and native `fetch()` only. Do **not** install `openai`, `@anthropic-ai/sdk`, `langchain`, `ai`, `zod`, `dotenv`, `chalk`, `commander`, `langfuse`, `@opentelemetry/*`, or similar libraries.
2. **Plain, readable TypeScript:** Keep `strict: true` and ESM (`"type": "module"`). Always keep `.ts` extensions on relative imports (for example, `import { loadConfig } from "./config.ts"`). Prefer small, clear functions over deep class hierarchies or unnecessary abstractions.
3. **Never inspect or leak `.env` secrets:** Use `.env.example` to see supported environment variables. Never print, log, or commit real API keys from `.env`.
4. **Preserve the minimal CLI UX:** Keep the clean terminal interface in `src/ui.ts` and keep `/help`, `/history`, `/clear`, and `/exit` working across every step.

## Mandatory 3-Phase Coach Protocol (Strict Rule)

This is a learning repository. Whenever the user asks to onboard (e.g. `"Onboard me"`), asks what is next, or asks to work on a step (e.g. `"Start Step 1"`, `"Implement Step 2"`), you **MUST** follow all three phases in order:

- **Before starting:** Read the matching step in [`GUIDE.md`](./GUIDE.md) and inspect `src/` to verify current progress. Never guess the roadmap. If `src/index.ts` does not call `callLLMWithRetry()` yet, Step 0 comes before Step 1.
- **Phase 1 — Explain & STOP (No file edits yet):**
  - Briefly explain **why** this step exists, the core concepts & data flow, and list the exact files you will create or edit.
  - **STOP** and ask: *"Ready for me to implement Step X?"*
  - **NEVER** create or modify any code file before the user explicitly confirms *(unless the user explicitly writes `"just build"` or `"skip explanation"`).*
- **Phase 2 — Implement ONLY This Single Step:**
  - Implement strictly the files and scope for that single step in `GUIDE.md`.
  - **NEVER** jump ahead or scaffold future steps.
- **Phase 3 — Verify & Explain Everything Built:**
  - Run `npm run verify` and fix any errors before replying.
  - Walk through **every file and key code block** you wrote (*what* it does and *why*).
  - Give the exact manual live test prompt from `GUIDE.md` for the user to try in `npm start`, then **STOP** — do not auto-start the next step until asked.

## API Conventions

- `src/llm.ts` defaults to the **OpenAI-compatible `/v1/chat/completions`** format (works with LM Studio `qwen3-vl-8b`, OpenRouter `openrouter/free`, OpenAI, and Google Gemini) and includes a direct **Anthropic `/v1/messages`** branch when `LLM_PROVIDER=anthropic`.
- For **Verification & Observability (Steps 6–7)**, export OpenTelemetry traces (`POST /api/public/otel/v1/traces` with OTLP/HTTP JSON) and eval scores (`POST /api/public/scores`) directly to **Langfuse** using native `fetch()` + Basic Auth — no SDKs.

## Architecture (1 File per Building Block)

**Included in the starter (`main` — minimal echo CLI + ready `src/llm.ts`, not connected yet):**
- `src/config.ts` — Zero-dependency `.env` loader & LLM provider config
- `src/types.ts` — Shared message, tool, and response types
- `src/llm.ts` — Raw `fetch()` LLM layer (OpenAI-compatible + direct Anthropic `/v1/messages` + infra retry wrapper — ready to call)
- `src/ui.ts` — Minimal Claude-style terminal banner, prompt, spinner, `/history` & output helpers
- `src/index.ts` — Minimal interactive terminal REPL echoing user input (no `SYSTEM_PROMPT`, no `messages[]`, no LLM call yet until Step 0)

**Built step-by-step during the tutorial (create only when working on that step):**
- `src/loop.ts` — **Step 1 / Building Block #1:** Agent Loop (ReAct + safety guards)
- `src/tools.ts` — **Step 2 / Building Block #2:** File & shell tools
- `src/context.ts` — **Step 3 / Building Block #3:** Context budget, pruning & compaction
- `src/memory.ts` — **Step 4 / Building Block #4:** Session persistence & project memory
- `src/guardrails.ts` — **Step 5 / Building Block #5:** Path sandboxing & command approvals
- `src/verify.ts` — **Step 6 / Building Block #6:** Automated verification hooks & evals
- `src/logger.ts` — **Step 7 / Building Block #7:** Structured JSONL & OpenTelemetry/Langfuse tracing

## Verification (Always Run After Edits)

```bash
npm run verify
```

This runs TypeScript type-checking (`npm run typecheck`) plus a non-interactive CLI smoke test (`npm run smoke` — tests `/help` and `/exit` without calling any LLM API).

> Never run bare `npm start` in a non-interactive shell — it opens an interactive REPL waiting for stdin.
