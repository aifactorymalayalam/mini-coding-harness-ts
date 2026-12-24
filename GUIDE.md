# Step-by-Step Onboarding & Learning Guide

Welcome to the **AI Factory Malayalam — Harness Engineering in TypeScript** build guide.

By the end of this guide, you will have built a working **coding agent harness from scratch in plain TypeScript** — with zero AI frameworks — and understood every single layer that turns a stateless LLM into a reliable coding agent.

---

## Two Ways to Follow Along

### Mode A: DIY Mode (Recommended for Maximum Learning)
Work through **Step 0 → Step 8** alongside the video. Read the **Why** and **Key Concepts** for each step, write the files yourself, and check off the **Verify** items before moving on.

### Mode B: Coding Agent Coach Mode (Claude Code / Codex / Antigravity / Cursor)
Because [`AGENTS.md`](./AGENTS.md) enforces a **Mandatory 3-Phase Coach Protocol**, you don't need long prompts. Just open this repo in your coding agent and type:

- **`Onboard me`** — explains the starter structure, checks progress, and walks you into Step 0/1.
- **`Start Step 1`** *(or **`Implement Step 1`**)* — your agent will automatically:
  1. **Explain first & STOP** (explains *why*, key concepts, and files to touch — waits for your go-ahead before editing).
  2. **Implement ONLY that step** (plain TypeScript, zero runtime dependencies).
  3. **Verify & explain everything built** (runs `npm run verify`, walks through every key block, and gives you the exact test prompt to run in `npm start`).

*(Want to skip the explanation for a step? Just say `"Just build Step X, skip explanation"`.)*

---

## Progress Tracker

- [ ] **Step 0:** Starter CLI & Environment Verification *(already wired)*
- [ ] **Step 1:** LLM Communication Layer (`src/types.ts`, `src/llm.ts`)
- [ ] **Step 2:** Building Block #1 — Agent Loop (`src/loop.ts`)
- [ ] **Step 3:** Building Block #2 — Tools (`src/tools.ts`)
- [ ] **Step 4:** Building Block #3 — Context Management (`src/context.ts`)
- [ ] **Step 5:** Building Block #4 — Memory & State (`src/memory.ts`)
- [ ] **Step 6:** Building Block #5 — Guardrails & Sandboxing (`src/guardrails.ts`)
- [ ] **Step 7:** Building Block #6 — Verification (`src/verify.ts`)
- [ ] **Step 8:** Building Block #7 — Observability (`src/logger.ts`)

---

## Step 0 — Starter CLI & Environment Setup

**Goal:** Confirm Node.js, TypeScript, and the minimal terminal shell work before adding any LLM code.

**What is already built:**
- `src/config.ts` — Tiny zero-dependency `.env` loader + workspace path.
- `src/ui.ts` — Minimal Claude-style banner, `❯ ` prompt, spinner, and ANSI output helpers.
- `src/index.ts` — Interactive terminal REPL supporting `/help`, `/clear`, `/exit`, and `Ctrl+C` (currently echoes whatever you type).

**Verify before moving on:**
1. Run `npm install && npm run verify` — both `typecheck` and `smoke` must pass.
2. Run `npm start`, type `hello`, confirm it prints `● You entered: "hello"`, and exit with `/exit`.
3. Copy `.env.example` to `.env` and configure **LM Studio (`qwen3-vl-8b`, Context Length >= 16384)** or **OpenRouter (`openrouter/free`)** per `README.md`.

---

## Step 1 — LLM Communication Layer (`src/types.ts`, `src/llm.ts`)

**Why this step exists:**
A raw LLM is just a **stateless HTTP endpoint** — it remembers nothing between requests and cannot take actions on its own. Before building any agent logic, our harness needs a clean, framework-free HTTP layer using Node's native `fetch()` to send requests and parse responses.

**Key concepts to understand thoroughly:**
1. **Statelessness & `messages[]`:** Every API call must resend the conversation history (`messages[]`) so the model has context of earlier turns.
2. **The 3 initial message roles:**
   - `system` — rules and behavior instructions for the model.
   - `user` — the human prompt.
   - `assistant` — the model's previous replies.
3. **API Standards (Why we default to OpenAI-compatible):**
   - **OpenAI-compatible `/v1/chat/completions`** is the industry "USB-C" standard supported by LM Studio, OpenRouter, OpenAI, and Google Gemini's OpenAI-compatible endpoint.
   - **Anthropic `/v1/messages`** uses its own native format (different auth/version headers, top-level `system` field instead of a `system` message, and different request/response JSON shapes). We handle it with a small optional branch when `LLM_PROVIDER=anthropic`.
4. **Request & Response Anatomy:**
   - **Request:** `model`, `messages`, `temperature` (keep low, e.g. `0.2`, for coding/tool reliability), `max_tokens`.
   - **Response:** `choices[0].message` (content text), `finish_reason` (`"stop"`, `"length"`, etc.), and `usage` (prompt/completion tokens).

**Files to create / update:**
- Update `src/config.ts` — read `LLM_PROVIDER`, `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`, `LLM_TEMPERATURE`, `LLM_MAX_TOKENS` from `.env`.
- Create `src/types.ts` — clean TypeScript types for `Message`, `LLMResponse`, and token usage.
- Create `src/llm.ts` — `callLLM()` using native `fetch()` (OpenAI-compatible default + optional `callAnthropic()` branch).
- Update `src/index.ts` — maintain `messages[]` in memory, show the spinner while waiting, and print the real model reply (plus `/clear` resetting conversation state).

**Verify & notice the "wall":**
1. Run `npm run verify`.
2. Start the CLI (`npm start`) and test multi-turn memory:
   - Turn 1: `My name is Alex.`
   - Turn 2: `What is my name?` → confirms `messages[]` is being sent back correctly.
3. Now hit the chatbot wall: ask **`List the files in this project`**.
   - The model can only *tell* you to run `ls` — it cannot inspect your folder. That proves why a single LLM call is only a chatbot, setting up Step 2!

---

## Step 2 — Building Block #1: Agent Loop (`src/loop.ts`)

**Why this step exists:**
This is the moment your app stops being a chatbot and becomes an **AI Agent** (`Agent = Model + Harness`). Instead of one request → one reply, the harness runs a controlled loop where the model can inspect the real world via tools, read the results, and decide the next step until the task is complete.

**Key concepts to understand thoroughly:**
1. **Workflow vs. Agent:**
   - **Workflow:** Fixed, developer-coded sequence (`Step A → Step B → Step C`).
   - **Agent:** Dynamic loop where the LLM inspects results and decides what tool to call next (or when to stop).
2. **ReAct + Native Tool Calling:**
   - Pass tool definitions (`tools[]` with JSON Schema parameters) in every LLM request.
   - Check `finish_reason` (or `tool_calls`):
     - `"tool_calls"` → execute each requested tool, append a **4th role (`role: "tool"`)** message with the exact matching **`tool_call_id`**, and call the LLM again.
     - `"stop"` → print the final answer and exit the loop.
     - `"length"` → warn that the response hit `max_tokens`.
3. **Production Safety Guards (Never ship a bare `while (true)`!):**
   - **Step / Token cap (`maxSteps`):** Hard ceiling (e.g. `10` steps) so a confused model never runs forever.
   - **Doom-Loop Detection:** Track recent `(toolName + args)` signatures; if the model repeats the exact same failing call 2–3 times, break or inject a nudge.
   - **Error Separation:**
     - *Infrastructure errors* (`429`, `503`, network timeouts) → retry with backoff **outside** `messages[]`.
     - *Tool errors* (file not found, invalid argument) → return the error string **inside** `messages[]` as a `tool` result so the model can self-correct!

**Files to create / update:**
- Update `src/types.ts` — add `ToolDefinition`, `ToolCall`, and `role: "tool"` with `tool_call_id`.
- Update `src/llm.ts` — send `tools[]` in the request and parse `tool_calls` + `finish_reason` in the response.
- Create `src/loop.ts` — `runAgentLoop()` with `maxSteps`, doom-loop detection, retry/error handling, and one tiny starter read-only tool (`list_files`) to test the loop end-to-end.
- Update `src/index.ts` — route user prompts through `runAgentLoop()`.

**Verify:**
1. Run `npm run verify`.
2. Start `npm start` and ask **`List the files in this project`**.
3. Confirm you see a real multi-step trace:
   - Step 1: Model emits `tool_call: list_files`
   - Harness executes `list_files` and appends the `role: "tool"` result
   - Step 2: Model reads the tool output and replies with your actual filenames (`finish_reason: "stop"`).

---

## Step 3 — Building Block #2: Tools (`src/tools.ts`)

**Why this step exists:**
An agent is only as useful as the tools in its harness. Here we move from one demo tool (`list_files`) to a clean, extensible tool registry that lets the coding agent read, write, edit, and run commands.

**Key concepts to understand thoroughly:**
1. **Minimal Core Coding Toolset:**
   - `list_files` — explore directories (skipping `node_modules` and `.git`).
   - `read_file` — read files with line numbers and optional line ranges (`startLine` / `endLine`) so huge files don't blow up context.
   - `write_file` — create or overwrite files cleanly.
   - `edit_file` — targeted search-and-replace edits (much safer and cheaper in tokens than rewriting entire files).
   - `run_command` — execute shell commands with output capture and timeouts.
2. **Concise Tool Schemas Matter:** Especially for 8B local models like `qwen3-vl-8b`, clear parameter names and short descriptions dramatically improve tool-calling accuracy.
3. **Never Crash the Loop on Tool Failure:** Return clear, actionable error strings (e.g. `"Error: target string not found in src/app.ts"`) so the model can fix its next call.

**Files to create / update:**
- Create `src/tools.ts` — tool schema definitions, handlers, and a `executeTool(name, args, workspaceDir)` dispatcher.
- Update `src/loop.ts` — use the registry from `src/tools.ts` instead of the hardcoded starter `list_files`.

**Verify:**
1. Run `npm run verify`.
2. **Important:** Create a separate temporary folder (e.g. `mkdir ../demo-sandbox && cd ../demo-sandbox`) when testing file writes/edits so your experimental agent does not accidentally overwrite this repo's own `src/`.
3. Ask the agent to create a small JS/TS file, read it back, modify one function, and run it.

---

## Step 4 — Building Block #3: Context Management (`src/context.ts`)

**Why this step exists:**
Every LLM has a fixed context window, and performance degrades long before you hit 100% ("context rot"). A few large `read_file` or `run_command` outputs will quickly fill your 16K local context window if left unmanaged.

**Key concepts to understand thoroughly:**
1. **Token Budgeting:** Estimate current token usage across `messages[]` (fast char/4 heuristic + actual `usage.prompt_tokens` from responses).
2. **Tool Output Truncation & Pruning:** Cap huge individual tool outputs (keep head + tail + truncation notice) and prune bulky old tool results from earlier turns while keeping recent turns intact.
3. **Compaction / Summarization:** When history approaches a threshold (e.g. 75% of context budget), summarize older turns into a compact state recap while **always preserving the `system` prompt and valid `assistant(tool_calls) → tool` pairs**.

**Files to create / update:**
- Create `src/context.ts` — token estimator, tool-output truncator, old-turn pruner, and compaction helper.
- Update `src/loop.ts` — run context checks before each LLM call and truncate large tool outputs before appending to `messages[]`.

**Verify:**
1. Run `npm run verify`.
2. Trigger several large file reads in one session and confirm the context stays within budget without crashing or breaking `tool_call_id` pairing.

---

## Step 5 — Building Block #4: Memory & State (`src/memory.ts`)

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

## Step 6 — Building Block #5: Guardrails & Sandboxing (`src/guardrails.ts`)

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

## Step 7 — Building Block #6: Verification & Evals (`src/verify.ts`)

**Why this step exists:**
An agent that edits code and immediately declares *"Done!"* without checking its work will ship broken syntax, type errors, and failing tests. Verification closes the feedback loop inside the harness, and **Evals** measure reliability across repeated runs (`pass@k` vs. `pass^k`).

**Key concepts to understand thoroughly:**
1. **Deterministic Verification Signals (Backpressure):** Run real project checks (`tsc --noEmit`, linters, unit tests) after file edits before letting the agent stop.
2. **Self-Correction Feedback Loop:** When verification fails, feed the structured compiler/test error output back into `messages[]` so the model can diagnose and fix the bug on the next step.
3. **Bounded Repair Attempts:** Cap auto-repair cycles (e.g. max 2–3 retries) so the agent hands control back to the human with a clear summary if it stays stuck.
4. **Recording Eval Scores (No SDK):** Post deterministic eval scores (`pass`, `typecheck_passed`, `tests_passed`) straight to **Langfuse** via `POST /api/public/scores` using native `fetch()` + Basic Auth, linked to the exact `traceId` from Step 8.

**Files to create / update:**
- Create `src/verify.ts` — auto-detect/run project verification commands, format concise pass/fail summaries, and optionally post eval scores to Langfuse (`POST /api/public/scores`) via native `fetch()`.
- Update `src/loop.ts` — trigger verification after code edits (or expose a `verify` tool + post-edit check).

**Verify:**
1. Run `npm run verify`.
2. In your separate test folder, deliberately introduce a TypeScript error and ask your agent to fix a feature — confirm it runs verification, catches any type error it introduced, and fixes it before finishing.

---

## Step 8 — Building Block #7: Observability (`src/logger.ts`)

**Why this step exists:**
You cannot improve a harness you cannot see inside. When an agent burns 15,000 tokens, calls the wrong tool, or gets stuck on step 6, structured traces tell you *exactly* whether the problem is your prompt, tool schema, context pruning, or model.

**Key concepts to understand thoroughly:**
1. **What is OpenTelemetry (OTel)?**
   - **OpenTelemetry** is the open-source, vendor-neutral standard (CNCF) for collecting **Traces, Metrics, and Logs** — think of it as the **"USB-C" of observability** (just like the OpenAI-compatible API is for LLM calls).
   - Instead of locking your harness to one vendor's proprietary SDK, you emit data in the standard **OTLP (OpenTelemetry Protocol)** format once, and any OTel-compatible backend (**Langfuse**, **Arize Phoenix**, **Jaeger**, **Grafana Tempo**, **Datadog**, etc.) can read and visualize it.
   - **3 core building blocks of an OTel trace:**
     - **Trace (`traceId`):** One complete agent run from user prompt to final answer.
     - **Spans (`spanId` + `parentSpanId`):** Individual timed operations nested inside the trace (for example, a root `agent.run` span with child `llm.call` and `tool.execute` spans).
     - **Attributes (`gen_ai.*` semantic conventions):** Standard key-value tags (`gen_ai.request.model`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`, tool names, errors) so observability dashboards automatically recognize LLM calls, token usage, and latency.
2. **Local Structured Step Traces (JSONL):** Log every run and step locally as JSONL (timestamp, `traceId`, step number, latency ms, model, `finish_reason`, tool names, success/failure, prompt & completion tokens) so you always have offline debug logs.
3. **Sending OTLP over Raw `fetch()` → Langfuse (Zero SDK):**
   - Build a tiny **OTLP/HTTP JSON** payload (`resourceSpans` → `scopeSpans` → `spans`) directly in plain TypeScript.
   - Send it to **Langfuse** (`POST <LANGFUSE_BASE_URL>/api/public/otel/v1/traces`) with `Content-Type: application/json` and HTTP Basic Auth (`base64(LANGFUSE_PUBLIC_KEY:LANGFUSE_SECRET_KEY)`) — works identically on **self-hosted Langfuse** or **Langfuse Cloud** with zero `@opentelemetry/*` or `langfuse` packages!
   - Pair with `POST <LANGFUSE_BASE_URL>/api/public/scores` using the same `traceId` so **traces + nested tool spans + eval scores** all appear together in one dashboard.
4. **Redaction by Default:** Strip API keys and secrets before writing traces to disk or exporting over HTTP.
5. **Closing the Harness Engineering Loop:** Use traces + eval scores to measure pass rate, average steps, latency, and token cost — proving whether harness changes actually improve reliability.

**Files to create / update:**
- Create `src/logger.ts` — local JSONL trace writer, raw OTLP/HTTP JSON exporter for Langfuse (`POST /api/public/otel/v1/traces`), score reporter (`POST /api/public/scores`), and per-run summary printer.
- Update `src/llm.ts` & `src/loop.ts` — generate `traceId` / `spanId` per run and step, record timing, token usage, tool outcomes, and export spans when `LANGFUSE_*` env vars are configured.

**Verify:**
1. Run `npm run verify`.
2. Run a multi-step prompt and inspect both the local JSONL trace file and your Langfuse dashboard to confirm nested LLM + tool spans, token counts, and eval scores appear cleanly with zero secrets exposed.

---

## Troubleshooting Quick Reference

- **LM Studio returns connection refused (`ECONNREFUSED`):** Open LM Studio → **Developer** tab → click **Start Server** and verify `LLM_BASE_URL=http://localhost:1234/v1` in `.env`.
- **Model stops mid-response or forgets tools in LM Studio:** Increase LM Studio's **Context Length** to at least **`16384`** (do not leave it on `4096`) and keep `LLM_TEMPERATURE=0.2`.
- **OpenRouter returns `429 Too Many Requests`:** The base free tier is capped at 20 req/min and 50 req/day. Wait a minute, switch to LM Studio locally, or use a paid API key.
- **TypeScript import error (`Cannot find module`):** Make sure relative imports include the `.ts` extension (e.g. `import { callLLM } from "./llm.ts"`).
- **Coding agent tries to install `openai` or `langchain`:** Remind it to read `AGENTS.md` — this tutorial intentionally uses zero runtime dependencies and native `fetch()`.
