# Step-by-Step Onboarding & Learning Guide

Welcome to the **AI Factory Malayalam — Harness Engineering in TypeScript** build guide.

By the end of this guide, you will have built all **7 building blocks of a coding agent harness** from scratch in plain TypeScript — with zero AI frameworks — on top of the clean starter CLI & raw `fetch()` LLM layer already wired in `main`.

---

## Two Ways to Follow Along

### Mode A: DIY Mode (Recommended for Maximum Learning)
Work through **Step 0 → Step 7** alongside the video. Read the **Why** and **Key Concepts** for each step, write the files yourself, and check off the **Verify** items before moving on.

### Mode B: Coding Agent Coach Mode (Claude Code / Codex / Antigravity / Cursor)
Because [`AGENTS.md`](./AGENTS.md) enforces a **Mandatory 3-Phase Coach Protocol**, you don't need long prompts. Just open this repo in your coding agent and type:

- **`Onboard me`** — explains the starter structure (`src/llm.ts`, request/response flow), checks progress, and walks you into Step 0/1.
- **`Start Step 1`** *(or **`Implement Step 1`**)* — your agent will automatically:
  1. **Explain first & STOP** (explains *why*, key concepts, and files to touch — waits for your go-ahead before editing).
  2. **Implement ONLY that step** (plain TypeScript, zero runtime dependencies).
  3. **Verify & explain everything built** (runs `npm run verify`, walks through every key block, and gives you the exact test prompt to run in `npm start`).

*(Want to skip the explanation for a step? Just say `"Just build Step X, skip explanation"`.)*

---

## Progress Tracker

- [ ] **Step 0:** Starter CLI & LLM Communication Layer (`src/llm.ts` — *already wired!*)
- [ ] **Step 1:** Building Block #1 — Agent Loop (`src/loop.ts`)
- [ ] **Step 2:** Building Block #2 — Tools (`src/tools.ts`)
- [ ] **Step 3:** Building Block #3 — Context Management (`src/context.ts`)
- [ ] **Step 4:** Building Block #4 — Memory & State (`src/memory.ts`)
- [ ] **Step 5:** Building Block #5 — Guardrails & Sandboxing (`src/guardrails.ts`)
- [ ] **Step 6:** Building Block #6 — Verification & Evals (`src/verify.ts`, `evals/`)
- [ ] **Step 7:** Building Block #7 — Observability (`src/logger.ts`)

---

## Step 0 — Understand `src/llm.ts` & Connect It in `src/index.ts`

**Goal:** Run the clean echo starter, understand raw HTTP Request/Response anatomy inside `src/llm.ts`, wire `SYSTEM_PROMPT`, `messages[]`, the spinner, `callLLMWithRetry()`, assistant history, and token/stop metadata in `src/index.ts`, and experience the "chatbot wall".

**What is already in `main`:**
- `src/config.ts` — Zero-dependency `.env` loader + provider config (`LM Studio`, `OpenRouter`, `Anthropic`, `OpenAI`, `Gemini`).
- `src/types.ts` — Shared TypeScript types for `Message`, `ToolDefinition`, `ToolCall`, and `LLMResponse`.
- `src/llm.ts` — Dual-provider native `fetch()` layer (OpenAI-compatible `/v1/chat/completions` default + direct Anthropic `/v1/messages` branch + `callLLMWithRetry()`) — **ready in `src/`, not called yet**.
- `src/ui.ts` — Minimal Claude-style banner, `❯ ` prompt, `startSpinner()`, `printOutput()`, `printTurnMeta()`, `/history` viewer.
- `src/index.ts` — Minimal interactive REPL echoing `You entered: "<input>"` (no `SYSTEM_PROMPT`, no `messages[]`, no spinner, no LLM call yet!).

**What you wire up in `src/index.ts` in Step 0 (already prepared as commented `STEP 0` blocks inside `src/index.ts` — just uncomment them!):**
1. Copy `.env.example` to `.env` and uncomment your provider lines (LM Studio `qwen3-vl-8b` or OpenRouter `openrouter/free`).
2. Uncomment the `STEP 0` imports (`callLLMWithRetry`, `Message`, `startSpinner`, `printTurnMeta`, `printHistory`).
3. Uncomment `SYSTEM_PROMPT` + `createInitialMessages()` + `let messages = createInitialMessages();` (plus `/history` and the `/clear` reset).
4. Comment out `printOutput(\`You entered: "${userInput}"\`);` and uncomment the `STEP 0` LLM call block:
   - Push `{ role: "user", content: userInput }` into `messages[]`.
   - Start `startSpinner("Thinking")` for clean look & feel while waiting for the model.
   - Call `callLLMWithRetry(messages, config)`.
   - Stop the spinner, push `res.assistantMessage` (`role: "assistant"`) into `messages[]`, print the reply (`printOutput`), and print token usage + `finishReason` (`printTurnMeta`).

**Key concepts to understand thoroughly before Step 1:**
1. **Statelessness & `messages[]`:** Raw LLMs remember nothing between requests — once connected, `src/index.ts` sends the full `messages[]` array (`system`, `user`, `assistant`) on every call.
2. **OpenAI-Compatible vs. Anthropic `/v1/messages`:**
   - **OpenAI-compatible** (`/v1/chat/completions`, `Authorization: Bearer`) is the industry standard supported by LM Studio, Ollama, OpenRouter, OpenAI, Gemini, DeepSeek, and Groq.
   - **Anthropic** (`/v1/messages`, `x-api-key`, `anthropic-version: 2023-06-01`) places `system` as a separate top-level field, requires `max_tokens`, and returns typed `content` blocks + `stop_reason`.
3. **`temperature` & `max_tokens`:** Low `temperature` (`0.2`) keeps coding/JSON outputs consistent vs. high (`0.8`) for creative writing; `max_tokens` (`2048`) caps reply length.
4. **Response fields:** `content`, `finish_reason` (`"stop"` / `"length"` / `"tool_calls"`), and `usage` (tokens).

**Verify & hit the "chatbot wall":**
1. First run `npm install && npm run verify`, then `npm start` and type `hello` — confirm it echoes `You entered: "hello"`.
2. Wire `src/index.ts` as above and run `npm run verify`.
3. Start LM Studio (`qwen3-vl-8b`, Context Length >= 16384), run `npm start`, type `Hi` → confirm spinner, live reply, and token/`stop` readout.
4. Type `/history` → confirm `system`, `user`, `assistant` in `messages[]`.
5. Now ask **`List the files in this project`** → the model says it cannot inspect local files! That proves why a single LLM call is only a chatbot — setting up Step 1!

---

## Step 1 — Building Block #1: Agent Loop (`src/loop.ts`)

**Why this step exists:**
This is the moment your app stops being a chatbot and becomes an **AI Agent** (`Agent = Model + Harness`). Instead of one request → one reply, the harness runs a controlled loop where the model calls tools, observes results, and decides the next step until done.

**Key concepts to understand thoroughly:**
1. **Workflow vs. Agent:**
   - **Workflow:** Fixed, developer-coded sequence (`Step A → Step B → Step C`).
   - **Agent:** Dynamic loop where the LLM inspects results and decides what tool to call next (or when to stop).
2. **ReAct + Native Tool Calling:**
   - Pass tool definitions (`tools[]` JSON Schema) into `callLLMWithRetry(messages, config, tools)`.
   - Branch on `finishReason`:
     - `"tool_calls"` → execute each tool, append the **4th role (`role: "tool"`)** with the exact matching **`tool_call_id`**, and loop again.
     - `"stop"` → return final answer and exit.
     - `"length"` → drop any truncated tool calls cleanly and nudge the model to continue concisely.
3. **Production Safety Guards (Never ship `while (true)`!):**
   - **Bounded `maxSteps` & token counter:** Hard ceiling (e.g. `10` steps).
   - **Doom-Loop Detection:** Detect back-to-back identical `(toolName + args)` calls → first repeat injects a steering warning, second repeat aborts cleanly (still appending matching `tool_call_id`s so `messages[]` stays API-valid!).
   - **Error Separation:** Infra errors (`429`/`5xx`) already retry outside `messages[]` in `src/llm.ts`; tool/JSON errors return as `{ role: "tool", content: "Error: ..." }` inside `messages[]` so the model can self-correct.

**Files to create / update:**
- Update `src/types.ts` — add `LoopStatus`, `LoopResult`, `LoopOptions`.
- Create `src/loop.ts` — `runAgentLoop()` + `executeToolSafely()`.
- Update `src/ui.ts` — add `printToolStep()` and step-aware turn metadata.
- Update `src/index.ts` — add one read-only starter tool (`list_files`) and route prompts through `runAgentLoop()`.

**Verify:**
1. Run `npm run verify`.
2. Start `npm start` and ask **`List the files in this project and inside the src folder`**.
3. Confirm you see `[Step 1] list_files({"path":"."})` → `[Step 2] list_files({"path":"src"})` → final answer, and run `/history` to see all **4 roles** (`system`, `user`, `assistant`, `tool`) live!

---

## Step 2 — Building Block #2: Tools (`src/tools.ts`)

**Why this step exists:**
An agent is only as capable as the tools in its harness. Here we move from one demo tool (`list_files`) to a clean, extensible tool registry that gives the coding agent real hands.

**Key concepts to understand thoroughly:**
1. **Minimal Core Coding Toolset:**
   - `list_files` — explore directories (skipping `node_modules` and `.git`).
   - `read_file` — read files with line numbers and optional line ranges (`startLine` / `endLine`) so large files don't blow up context.
   - `write_file` — create or overwrite files cleanly.
   - `edit_file` — targeted search-and-replace edits (safer and far cheaper in tokens than full rewrites).
   - `run_command` — execute shell commands with stdout/stderr capture and timeouts.
2. **Concise Tool Schemas Matter:** Especially for 8B local models like `qwen3-vl-8b`, clear parameter names and short descriptions dramatically improve tool-calling accuracy.
3. **Never Crash the Loop on Tool Failure:** Return clear, actionable error strings (e.g. `"Error: target string not found in src/app.ts"`) so the model fixes its next call.

**Files to create / update:**
- Create `src/tools.ts` — tool schema definitions, handlers, and an `executeTool(name, args, workspaceDir)` dispatcher.
- Update `src/index.ts` — plug `TOOLS` and `executeTool` from `src/tools.ts` into `runAgentLoop()`.

**Verify:**
1. Run `npm run verify`.
2. **Important:** Create a separate temporary folder (e.g. `mkdir ../demo-sandbox && cd ../demo-sandbox`) when testing file writes/edits so your experimental agent does not accidentally overwrite this repo's own `src/`.
3. Ask the agent to create a small JS/TS file, read it back, edit one function, and run it.

---

## Step 3 — Building Block #3: Context Management (`src/context.ts`)

**Why this step exists:**
Every LLM has a fixed context window, and performance degrades long before 100% ("context rot"). A few large `read_file` or `run_command` outputs will quickly overflow a 16K local context window if left unmanaged.

**Key concepts to understand thoroughly:**
1. **Token Budgeting:** Estimate current token usage across `messages[]` (fast char/4 heuristic + actual `usage.promptTokens` from responses).
2. **Tool Output Truncation & Pruning:** Cap huge individual tool outputs (keep head + tail + truncation notice) and prune bulky old tool results from earlier turns while keeping recent turns intact.
3. **Compaction / Summarization:** When history approaches a threshold (e.g. 75% of budget), summarize older turns into a compact state recap while **always preserving the `system` prompt and valid `assistant(tool_calls) → tool` pairs**.

**Files to create / update:**
- Create `src/context.ts` — token estimator, tool-output truncator, old-turn pruner, and compaction helper.
- Update `src/loop.ts` — run context checks before each LLM call and truncate large tool outputs before appending to `messages[]`.

**Verify:**
1. Run `npm run verify`.
2. Trigger several large file reads in one session and confirm context stays within budget without crashing or breaking `tool_call_id` pairing.

---

## Step 4 — Building Block #4: Memory & State (`src/memory.ts`)

**Why this step exists:**
Keeping `messages[]` only in RAM means closing the terminal erases everything. Real coding harnesses persist session transcripts and load persistent project instructions automatically.

**Key concepts to understand thoroughly:**
1. **Session State (Short-Term Persistence):** Save and reload conversation transcripts on disk (e.g. `.harness/sessions/<id>.jsonl`) so you can resume interrupted tasks.
2. **Project Memory (Long-Term Instructions):** Automatically discover and inject project instructions (such as `AGENTS.md` / `CLAUDE.md`) into the system prompt at session startup.
3. **Explicit State vs. Raw Chat History:** Separating structured task state (workspace path, modified files, session ID) from raw chat turns.

**Files to create / update:**
- Create `src/memory.ts` — session JSONL save/load helpers and project instruction loader.
- Update `src/index.ts` — save turns automatically and add `/sessions` or `/resume` commands.

**Verify:**
1. Run `npm run verify`.
2. Start a session, run a task, exit with `/exit`, reopen the CLI, resume the session, and verify the agent remembers prior context.

---

## Step 5 — Building Block #5: Guardrails & Sandboxing (`src/guardrails.ts`)

**Why this step exists:**
LLMs are probabilistic — even strong models occasionally hallucinate `rm -rf`, try to read `~/.ssh` or `.env`, or traverse outside the workspace with `../../`. Safety cannot rely on "please be careful" in the system prompt; the **harness** must enforce it in code.

**Key concepts to understand thoroughly:**
1. **Workspace Path Jailing:** Resolve every file path with `path.resolve()` and verify it stays strictly inside `workspaceDir` (blocking path traversal `../` and symlink escapes).
2. **Secret Protection:** Deny reads/writes to sensitive files (`.env`, private keys, credentials) by default.
3. **Action Risk Tiers & Human-in-the-Loop (HITL):**
   - *Read-only* (`list_files`, `read_file`) → auto-allow inside workspace.
   - *Mutating / Shell* (`write_file`, `edit_file`, `run_command`) → display the exact diff/command and ask for explicit `y/N` confirmation (with a denylist for obviously destructive commands).

**Files to create / update:**
- Create `src/guardrails.ts` — path boundary validator, secret denylist, command policy check, and interactive approval prompt.
- Update `src/tools.ts` / `src/loop.ts` — run every tool invocation through guardrails *before* execution.

**Verify:**
1. Run `npm run verify`.
2. Test blocked cases deliberately: ask the agent to read `../../etc/passwd` or `.env`, and confirm the guardrail blocks it cleanly and returns a safe error message to the model.
3. Confirm mutating tools pause and ask for your `y/N` approval.

---

## Step 6 — Building Block #6: Verification & Evals (`src/verify.ts`, `evals/`)

**Why this step exists:**
An agent that edits code and immediately declares *"Done!"* without checking its work will ship broken syntax, type errors, and failing tests. Verification closes the feedback loop inside the harness, and **Evals** measure reliability across repeated runs (`pass@k` vs. `pass^k`).

**Key concepts to understand thoroughly:**
1. **Deterministic Verification Signals (Backpressure):** Run real project checks (`tsc --noEmit`, linters, unit tests) after file edits before letting the agent stop.
2. **Self-Correction Feedback Loop:** When verification fails, feed the structured compiler/test error output back into `messages[]` so the model can diagnose and fix the bug on the next step.
3. **Bounded Repair Attempts & Anti-Cheat:** Cap auto-repair cycles (e.g. max 3 retries) and block sneaky test deletion / `.skip` / `@ts-ignore` edits.
4. **Recording Eval Scores (No SDK):** Post deterministic eval scores (`build_passed`, `no_doom_loop`, `secret_safe`) straight to **Langfuse** via `POST /api/public/scores` using native `fetch()` + Basic Auth, linked to the exact `traceId` from Step 7.

**Files to create / update:**
- Create `src/verify.ts` — verification gate (`tsc --noEmit`, tests, anti-cheat diff check) and Langfuse score helper (`POST /api/public/scores`).
- Create `evals/run-evals.ts` — multi-case / multi-trial eval runner (`pass@3` vs. `pass^3`).
- Update `src/loop.ts` — trigger verification gate when `finishReason === "stop"` after code edits.

**Verify:**
1. Run `npm run verify`.
2. In your separate test folder, deliberately introduce a 2-file TypeScript ripple error and confirm the Verification Gate catches it and forces the agent to fix it before stopping.

---

## Step 7 — Building Block #7: Observability (`src/logger.ts`)

**Why this step exists:**
You cannot improve a harness you cannot see inside. When an agent burns 15,000 tokens, calls the wrong tool, or gets stuck on step 6, structured traces tell you *exactly* whether the problem is your prompt, tool schema, context pruning, or model.

**Key concepts to understand thoroughly:**
1. **What is OpenTelemetry (OTel)?**
   - **OpenTelemetry** is the open-source, vendor-neutral standard (CNCF) for collecting **Traces, Metrics, and Logs** — the **"USB-C" of observability** (just like the OpenAI-compatible API is for LLM calls).
   - Emit data in the standard **OTLP (OpenTelemetry Protocol)** format once, and any OTel-compatible backend (**Langfuse**, **Arize Phoenix**, **Jaeger**, **Grafana Tempo**, **Datadog**, etc.) can read and visualize it.
   - **3 core building blocks:** **Trace (`traceId`)** (one full agent run), **Nested Spans (`spanId` + `parentSpanId`)** (`agent.run` → `llm.call` → `tool.execute`), and **Attributes (`gen_ai.*`)** (model, tokens, latency, errors).
2. **Local Structured Step Traces (JSONL):** Log every run and step locally to `.agent/traces/<runId>.jsonl` so you always have offline debug logs.
3. **Sending OTLP over Raw `fetch()` → Langfuse (Zero SDK):**
   - Build a tiny **OTLP/HTTP JSON** payload (`resourceSpans` → `scopeSpans` → `spans`) directly in plain TypeScript.
   - Send it to **Langfuse** (`POST <LANGFUSE_BASE_URL>/api/public/otel/v1/traces`) with `Content-Type: application/json` and HTTP Basic Auth (`base64(LANGFUSE_PUBLIC_KEY:LANGFUSE_SECRET_KEY)`) — works identically on **self-hosted Langfuse** or **Langfuse Cloud** with zero `@opentelemetry/*` or `langfuse` packages!
   - Pair with `POST <LANGFUSE_BASE_URL>/api/public/scores` using the same `traceId` so **traces + nested tool spans + eval scores** all appear together in one dashboard.
4. **Redaction by Default:** Strip API keys and secrets before writing traces to disk or exporting over HTTP.

**Files to create / update:**
- Create `src/logger.ts` — local JSONL trace writer, raw OTLP/HTTP JSON exporter for Langfuse (`POST /api/public/otel/v1/traces`), score reporter (`POST /api/public/scores`), and per-run summary printer.
- Update `src/llm.ts` & `src/loop.ts` — generate `traceId` / `spanId` per run and step, record timing, token usage, tool outcomes, and export spans when `LANGFUSE_*` env vars are configured.

**Verify:**
1. Run `npm run verify`.
2. Run a multi-step prompt and inspect both the local JSONL trace file and your Langfuse dashboard to confirm nested LLM + tool spans, token counts, and eval scores appear cleanly with zero secrets exposed.

---

## Troubleshooting Quick Reference

- **LM Studio returns connection refused (`ECONNREFUSED`):** Open LM Studio → **Developer** tab → click **Start Server** and verify `LLM_BASE_URL=http://127.0.0.1:1234/v1` in `.env`.
- **LM Studio returns `401 Malformed LM Studio API token`:** Open LM Studio → **Developer** → **Server Settings** and switch **Require Authentication** **OFF**, and remove/comment out `LLM_API_KEY` in `.env` (or if you prefer auth ON, create a real `sk-lm-...` token under **Manage Tokens** and set `LLM_API_KEY`).
- **Model stops mid-response or forgets tools in LM Studio:** Increase LM Studio's **Context Length** to at least **`16384`** (do not leave it on `4096`) and keep `LLM_TEMPERATURE=0.2`.
- **OpenRouter returns `429 Too Many Requests`:** The base free tier is capped at 20 req/min and 50 req/day. Wait a minute, switch to LM Studio locally, or use a paid API key.
- **TypeScript import error (`Cannot find module`):** Make sure relative imports include the `.ts` extension (e.g. `import { callLLM } from "./llm.ts"`).
- **Coding agent tries to install `openai` or `langchain`:** Remind it to read `AGENTS.md` — this tutorial intentionally uses zero runtime dependencies and native `fetch()`.
