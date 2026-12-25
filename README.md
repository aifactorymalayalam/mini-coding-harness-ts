# Mini Coding Harness — Starter Kit (TypeScript)

Starter repository for the **AI Factory Malayalam** *Harness Engineering in TypeScript* tutorial.

> **How to use this repo:** Stay on **`main`** to build all 7 harness building blocks from scratch, checkout any **`step-XX-*`** branch to jump to a specific checkpoint, or run `git checkout complete` for the finished harness.

This starter gives you a clean, minimal, **Claude-Code-style terminal CLI** plus a ready-to-use **zero-SDK `fetch()` LLM layer (`src/llm.ts`)** — **not connected in `src/index.ts` yet**, with **zero Agent Loop, zero Tools, and zero AI frameworks**. We connect the LLM together in Step 0, then build all 7 Harness Engineering building blocks:

- **Building Block #1:** Agent Loop (`src/loop.ts`)
- **Building Block #2:** Tools (`src/tools.ts`)
- **Building Block #3:** Context Management (`src/context.ts`)
- **Building Block #4:** Memory & State (`src/memory.ts`)
- **Building Block #5:** Guardrails & Sandboxing (`src/guardrails.ts`)
- **Building Block #6:** Verification & Evals (`src/verify.ts`)
- **Building Block #7:** Observability (`src/logger.ts`)

---

## Prerequisites

- **Node.js v20+** (`node -v`)
- One LLM provider configured in `.env` (pick **Option A** or **Option B** below — both are **free**!)

---

## Quick Start

```bash
git clone https://github.com/aifactorymalayalam/mini-coding-harness-ts.git
cd mini-coding-harness-ts
npm install
cp .env.example .env
npm start
```

Inside the starter CLI:
- Type `"hello"` at the `❯ ` prompt — it simply echoes `You entered: "hello"` back (`src/llm.ts` is ready in `src/`, not called yet until Step 0!).
- `/clear` — Clear the terminal screen.
- `/help` — Show available commands.
- `/exit` (or `Ctrl+C`) — Quit cleanly.

---

## Branches & Chapter Checkpoints

Each building block is saved on its own branch so you can follow along from `main`, compare diffs (`git diff main..step-01-agent-loop`), or jump straight to any checkpoint:

| Branch | What's Built |
|---|---|
| `main` *(default)* | Starter CLI + zero-SDK `src/llm.ts` (OpenAI-compatible + Anthropic `/v1/messages`) + AI onboarding (`AGENTS.md`, `GUIDE.md`) |
| `step-01-agent-loop` | Building Block #1 — Agent Loop (`src/loop.ts` + starter `list_files` tool) |
| `step-02-tools` | Building Block #2 — File & Shell Tools (`src/tools.ts`) |
| `step-03-context` | Building Block #3 — Context Budgeting, Pruning & Compaction (`src/context.ts`) |
| `step-04-memory` | Building Block #4 — Session Persistence & Project Memory (`src/memory.ts`) |
| `step-05-guardrails` | Building Block #5 — Workspace Sandboxing, Secret Denylist & Approvals (`src/guardrails.ts`) |
| `step-06-verification` | Building Block #6 — Verification Gate & Evals (`src/verify.ts`, `evals/`) |
| `step-07-observability` | Building Block #7 — JSONL + Zero-SDK OpenTelemetry & Langfuse (`src/logger.ts`) |
| `complete` | Full finished coding agent harness (all 7 building blocks wired together) |

---

## Model Setup Guide

### Option A (Recommended): LM Studio — Free & Local

Best for following along with zero API cost, no rate limits, and live visibility into tokens, context window, and raw requests.

1. Download and install **LM Studio** from [lmstudio.ai](https://lmstudio.ai).
2. Open LM Studio → **Discover (Search)** → download a model with the **Tool Use (hammer) badge**:
   - **8–16 GB RAM:** `qwen3-vl-8b` (Instruct) or `qwen3-8b`
   - **24–32 GB+ RAM:** `qwen3-coder-30b-a3b-instruct` (4-bit MLX on Apple Silicon / `Q4_K_M` GGUF)
3. Load the model and set **Context Length** to **`16384`** (or higher — avoid leaving it on the `4096` default).
4. Go to the **Developer** tab → open **Server Settings** and switch **Require Authentication** **OFF** *(so you don't need an API token locally; if you keep it ON, create a token under **Manage Tokens** and paste it as `LLM_API_KEY`)* → click **Start Server** (runs at `http://127.0.0.1:1234/v1`).
5. Ensure your `.env` has:

```env
LLM_BASE_URL=http://127.0.0.1:1234/v1
LLM_MODEL=qwen3-vl-8b
# LLM_API_KEY=  # Not needed locally unless "Require Authentication" is ON in LM Studio
```

*(Replace `LLM_MODEL` with the exact API model identifier shown in LM Studio's Developer tab.)*

---

### Option B: OpenRouter — Free Tier (For Low-RAM Machines)

If your laptop cannot run LM Studio locally, use **OpenRouter's free tier** with zero code changes:

1. Create a free account at [openrouter.ai](https://openrouter.ai).
2. Go to **Keys** → **Create API Key**.
3. Open `.env`, comment out the LM Studio lines, and uncomment:

```env
LLM_BASE_URL=https://openrouter.ai/api/v1
LLM_API_KEY=sk-or-v1-your-key-here
LLM_MODEL=openrouter/free
```

> **Note:** OpenRouter's free tier is rate-limited (20 requests/min and 50 requests/day on base free accounts). `openrouter/free` automatically picks an available free model that supports your request features.

---

### Option C: Paid APIs (Anthropic Claude / OpenAI / Gemini)

See `.env.example` for copy-paste presets for direct **Anthropic Claude** (`/v1/messages`), **OpenAI**, and **Google Gemini** — all supported out of the box by `src/llm.ts`.

---

## Using a Coding Agent (Claude Code / Codex / Antigravity / Cursor)?

This repo includes [`AGENTS.md`](./AGENTS.md), [`CLAUDE.md`](./CLAUDE.md), and a step-by-step [`GUIDE.md`](./GUIDE.md) with a **Mandatory 3-Phase Coach Protocol**:
- Keeps the project in **plain TypeScript with zero runtime dependencies** (no AI SDKs or frameworks installed behind your back).
- Just type **`"Onboard me"`** or **`"Start Step 1"`** — your agent explains concepts first, waits for your go-ahead, builds one step at a time, runs `npm run verify`, and walks through everything built.

See [`GUIDE.md`](./GUIDE.md) for the complete **Step 0 → Step 7** roadmap.

> **Tip for later chapters:** Once we add file-editing tools in Step 2, point your homemade agent at a separate sample folder rather than this repo's own `src/` so test runs don't accidentally edit your harness code.

---

## Project Structure (Starter on `main`)

```text
mini-coding-harness-ts/
├── AGENTS.md        # Strict rules & Mandatory 3-Phase Coach Protocol for coding agents
├── CLAUDE.md        # Pointer to AGENTS.md for Claude Code
├── GUIDE.md         # Step-by-step onboarding roadmap (Step 0 -> Step 7)
├── .env.example     # Presets for LM Studio, OpenRouter Free, Claude, OpenAI & Gemini
├── package.json     # Minimal scripts (start, dev, typecheck, verify) — zero AI frameworks
├── tsconfig.json    # Strict TypeScript config
└── src/
    ├── config.ts    # Zero-dependency .env loader & LLM provider config
    ├── types.ts     # Shared message, tool, and LLM response types
    ├── llm.ts       # Raw fetch() LLM layer (OpenAI-compatible + direct Anthropic /v1/messages)
    ├── ui.ts        # Minimal Claude-Code-style terminal banner, prompt, spinner & /history
    └── index.ts     # Interactive terminal REPL (echo starter — ready to wire src/llm.ts in Step 0!)
```
