# Mini Coding Harness — Starter Kit (TypeScript)

Starter repository for the **AI Factory Malayalam** *Harness Engineering in TypeScript* tutorial.

> **How to use this repo:** Stay on **`main`** to build along from scratch, checkout any **`step-XX-*`** branch to jump to a specific checkpoint, or run `git checkout complete` for the finished harness.

This is a clean, minimal, **Claude-Code-style terminal CLI shell** written in **plain TypeScript** with **zero AI frameworks and zero LLM code wired yet**. It handles interactive user input (`❯ `) and basic slash commands so we can build every single harness layer from scratch during the tutorial:

- **LLM Communication Layer (`src/llm.ts`)** — built live first
- **Building Block #1:** Agent Loop
- **Building Block #2:** Tools
- **Building Block #3:** Context Management
- **Building Block #4:** Memory & State
- **Building Block #5:** Guardrails & Sandboxing
- **Building Block #6:** Verification
- **Building Block #7:** Observability

---

## Prerequisites

- **Node.js v20+** (`node -v`)
- One LLM provider ready for when we build `src/llm.ts` (pick **Option A** or **Option B** below — both are **free**!)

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
- Type any input at the `❯ ` prompt and press Enter (minimal echo interface ready to wire up).
- `/clear` — Clear the terminal screen.
- `/help` — Show available commands.
- `/exit` (or `Ctrl+C`) — Quit cleanly.

---

## Branches & Chapter Checkpoints

Each checkpoint is saved on its own branch so you can follow along from `main`, compare diffs (`git diff main..step-01-llm-connection-plus-agent-loop`), or jump straight to any checkpoint:

| Branch | What's Built |
|---|---|
| `main` *(default)* | Clean 3-file starter CLI (`src/config.ts`, `src/ui.ts`, `src/index.ts`) + AI onboarding (`AGENTS.md`, `GUIDE.md`) |
| `step-01-llm-connection-plus-agent-loop` | Raw `fetch()` LLM layer (`src/types.ts`, `src/llm.ts` — OpenAI-compatible + Anthropic `/v1/messages`) + Building Block #1: Agent Loop (`src/loop.ts` + `list_files`) |
| `step-02-tools` | Building Block #2 — File & Shell Tools (`src/tools.ts`) |
| `step-03-context` | Building Block #3 — Context Budgeting, Pruning & Compaction (`src/context.ts`) |
| `step-04-memory` | Building Block #4 — Session Persistence & Project Memory (`src/memory.ts`) |
| `step-05-guardrails` | Building Block #5 — Workspace Sandboxing, Secret Denylist & Approvals (`src/guardrails.ts`) |
| `step-06-verification` | Building Block #6 — Verification Gate & Evals (`src/verify.ts`, `evals/`) |
| `step-07-observability` | Building Block #7 — JSONL + Zero-SDK OpenTelemetry & Langfuse (`src/logger.ts`) |
| `complete` | Full finished coding agent harness (all 7 building blocks wired together) |

---

## Model Setup Guide (For Chapter 2 Onward)

### Option A (Recommended): LM Studio — Free & Local

Best for following along with zero API cost, no rate limits, and live visibility into tokens, context window, and raw requests.

1. Download and install **LM Studio** from [lmstudio.ai](https://lmstudio.ai).
2. Open LM Studio → **Discover (Search)** → download a model with the **Tool Use (hammer) badge**:
   - **8–16 GB RAM:** `qwen3-vl-8b` (Instruct) or `qwen3-8b`
   - **24–32 GB+ RAM:** `qwen3-coder-30b-a3b-instruct` (4-bit MLX on Apple Silicon / `Q4_K_M` GGUF)
3. Load the model and set **Context Length** to **`16384`** (or higher — avoid leaving it on the `4096` default).
4. Go to the **Developer** tab → click **Start Server** (runs at `http://localhost:1234/v1`).
5. Ensure your `.env` has:

```env
LLM_BASE_URL=http://localhost:1234/v1
LLM_API_KEY=lm-studio
LLM_MODEL=qwen3-vl-8b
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

See `.env.example` for copy-paste presets for direct **Anthropic Claude** (`/v1/messages`), **OpenAI**, and **Google Gemini** when we wire up `src/llm.ts`.

---

## Using a Coding Agent (Claude Code / Codex / Antigravity / Cursor)?

This repo includes [`AGENTS.md`](./AGENTS.md), [`CLAUDE.md`](./CLAUDE.md), and a step-by-step [`GUIDE.md`](./GUIDE.md) pre-configured with our tutorial rules:
- Keeps the project in **plain TypeScript with zero runtime dependencies** (no AI SDKs or frameworks installed behind your back).
- Works **one step at a time** in Coach Mode — explaining concepts before writing code instead of dumping the whole harness at once.
- Runs `npm run verify` (typecheck + non-interactive CLI smoke test) after edits.

See [`GUIDE.md`](./GUIDE.md) for the complete **Step 0 → Step 8** onboarding roadmap, concept breakdowns, checklists, and a ready-to-paste Coach Mode prompt.

> **Tip for later chapters:** Once we add file-editing tools, point your homemade agent at a separate sample folder rather than this repo's own `src/` so test runs don't accidentally edit your harness code.

---

## Project Structure (Clean Starter)

```text
mini-coding-harness-ts/
├── AGENTS.md        # Project rules & architecture guide for coding agents
├── CLAUDE.md        # Pointer to AGENTS.md for Claude Code
├── GUIDE.md         # Step-by-step onboarding roadmap (Step 0 -> Step 8) & Coach Mode guide
├── .env.example     # Presets for LM Studio, OpenRouter Free, Claude, OpenAI & Gemini
├── package.json     # Minimal scripts (start, dev, typecheck, verify) — zero AI frameworks
├── tsconfig.json    # Strict TypeScript config
└── src/
    ├── config.ts    # Zero-dependency .env loader & workspace config
    ├── ui.ts        # Minimal Claude-Code-style terminal banner, prompt & spinner
    └── index.ts     # Interactive terminal REPL accepting user input
```
