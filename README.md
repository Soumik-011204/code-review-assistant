# CRA 2.0 — Code Review Assistant with Team Memory

> **Local open-weight AI Pull Request reviewer (`qwen2.5-coder:3b` via Ollama) with staged verification, human-governed team memory (MongoDB + optional embeddings), multilingual/tone formatting, and a private admin dashboard.**

---

## Architecture & Workflow

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Developer
    participant GH as GitHub (PR)
    participant Srv as CRA 2.0 Server (Express)
    participant DB as MongoDB Atlas (Memory & Settings)
    participant LLM as Ollama (qwen2.5-coder:3b)

    Dev->>GH: Open or Update Pull Request
    GH->>Srv: Webhook POST /webhook/github (HMAC-SHA256 + x-github-delivery)
    Srv-->>GH: 200 OK (Fast Ack + Replay & PR Concurrency Guard)
    Srv->>GH: Fetch PR Diff (Octokit)
    Srv->>DB: Load Approved Conventions & Repo Language/Tone Settings
    Srv->>LLM: Stage 1 Candidate Analysis (BEFORE vs AFTER + Concrete Input)
    LLM-->>Srv: Candidate JSON Findings
    Srv->>LLM: Stage 2 Independent Verification (Behavior Equivalence & Fix Check)
    LLM-->>Srv: Verified JSON Findings
    Note over Srv: Evidence, File Path, Severity, Equivalence & Deduplication Gate
    Srv->>GH: Post Formatted Review (or Clean / Incomplete Verdict)
    Srv->>DB: Save Review & Suggested Patterns (Requires Admin Approval)
    Dev->>Srv: Unlock Dashboard (/dashboard.html via CRA_ADMIN_TOKEN)
```

---

## Key Features (CRA 2.0)

- **Local Open-Weight Inference**: Runs `qwen2.5-coder:3b` locally via Ollama (`http://127.0.0.1:11434/api/chat`) with `CRA_MODEL` override, `num_predict` token caps, 180s timeouts, and transient `5xx` retry.
- **Two-Stage Hybrid Verification**:
  - **Stage 1**: Generates candidate regressions/convention violations with concrete `input`, `before_output`, and `after_output`.
  - **Stage 2 + Evidence Gate**: Independently checks behavioral equivalence (`equivalent_behavior`), validates quoted diff lines against parsed hunk lines (`unknown_file_path`, `unmatched_evidence`), checks required fields/severity (`missing_fields`, `invalid_severity`, `malformed_output`), deduplicates, and keeps clean verdicts distinct from failed verifications (`Review incomplete`).
- **Human-Governed Team Memory**: Patterns start as `suggested` and must be `approved` in the dashboard before `getPatterns()` injects them into future reviews (with optional semantic ranking via `CRA_EMBED_MODEL`).
- **Multilingual & Reviewer Tones**: Supports `English`, `Hindi`, `Bengali`, `Assamese` and `Professional`, `Friendly`, `Strict`, `Typical Boss` per repository via `Settings`, keeping verified technical findings intact while localizing labels and tone framing deterministically.
- **Security & Hardening**: Timing-safe HMAC-SHA256 webhook verification (`rawBody`), `1mb` JSON limit, `x-github-delivery` replay protection, per-PR in-flight concurrency lock, and `CRA_ADMIN_TOKEN`-authenticated read and admin APIs.
- **QLoRA Fine-Tuning & Diagnostics**: Includes `training/CRA-QLoRA.ipynb`, dataset schema/leakage validator (`training/validate-dataset.js`), per-finding batch diagnostics (`test/review-batch.js`), and an 8-case held-out ablation runner (`test/evaluate-benchmark.js`).

---

## Project Structure

```
.
├── public/
│   └── dashboard.html         # Authenticated CRA 2.0 dashboard (metrics, governance, settings)
├── src/
│   ├── server.js              # Express entrypoint (1MB JSON limit, rawBody, static UI)
│   ├── db.js                  # MongoDB connection handler
│   ├── github.js              # Octokit PR diff fetcher & comment poster
│   ├── ai.js                  # Ollama client, two-stage review, evidence gate, localization
│   ├── patterns.js            # Pattern extraction & approved/semantic retrieval
│   ├── models/
│   │   ├── Review.js          # PR review history schema
│   │   ├── Pattern.js         # Team convention schema (suggested/approved/rejected/deprecated)
│   │   └── Settings.js        # Per-repo language and tone preferences
│   └── routes/
│       ├── webhook.js         # Signed PR webhook + replay/concurrency protection
│       └── api.js             # CRA_ADMIN_TOKEN-protected read & admin endpoints
├── test/
│   ├── baseline-offline.js    # Pattern tests + in-process signed webhook test
│   ├── test-diagnostics.js    # Offline tests for all diagnostic rejection & clean/incomplete paths
│   ├── test-security-api.js   # Offline tests for API auth, replay guard, and PR locking
│   ├── review-batch.js        # 4-fixture Direct vs Staged runner with per-finding diagnostics
│   ├── evaluate-benchmark.js  # 8-case held-out Direct vs Staged ablation runner
│   ├── review-diff.js         # Single diff CLI reviewer
│   └── test-webhook.js        # Local signed webhook simulator
├── training/
│   ├── CRA-QLoRA.ipynb        # Google Colab QLoRA SFT + GGUF export notebook
│   ├── validate-dataset.js    # JSONL schema, license, repo-split & eval-leakage validator
│   └── sample_reviews.jsonl   # 3-repo synthetic starter JSONL for pipeline validation
├── BASELINE.md
├── COMPARISON.md
├── DEVELOPMENT_PLAN.md
├── EVALUATION.md
└── PROGRESS.md
```

---

## Quickstart & Setup

1. **Install dependencies**:
   ```bash
   npm ci
   ```
2. **Start Ollama & pull model**:
   ```bash
   ollama pull qwen2.5-coder:3b
   ollama serve
   ```
3. **Configure `.env`**:
   ```env
   PORT=3000
   MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/cra?retryWrites=true&w=majority
   GITHUB_TOKEN=ghp_your_classic_token
   GITHUB_WEBHOOK_SECRET=your_webhook_secret
   CRA_ADMIN_TOKEN=your_private_dashboard_admin_token
   CRA_MODEL=qwen2.5-coder:3b
   ```
4. **Start the server**:
   ```bash
   npm start
   ```
   Open `http://localhost:3000/dashboard.html` and unlock with `CRA_ADMIN_TOKEN`.

---

## Testing & Evaluation Commands

```bash
# Offline unit, webhook, diagnostic, and security tests (no MongoDB/Ollama needed)
node test/baseline-offline.js
node test/test-diagnostics.js
node test/test-security-api.js

# Live 4-fixture staged comparison (requires Ollama running)
node test/review-batch.js --direct
node test/review-batch.js

# Live 8-case held-out Direct vs Staged ablation (requires Ollama running)
node test/evaluate-benchmark.js

# Validate QLoRA JSONL dataset schema & check eval fixture leakage
node training/validate-dataset.js training/sample_reviews.jsonl
```

---

## Viva / Defense Summary

- **Problem solved**: Stateless AI reviewers repeat generic advice and forget team rules; naive single-pass small models also emit false positives or hallucinated explanations. CRA 2.0 pairs a local open-weight model with human-approved MongoDB team memory and an evidence-based verification gate.
- **How verification works**: Stage 1 proposes candidate findings with concrete input/before/after traces; Stage 2 checks behavioral equivalence; and deterministic JS validation checks file paths, hunk evidence lines, required fields, severity, and duplicates—distinguishing clean reviews (`No supported issues found.`) from failed verifications (`Review incomplete...`).
- **Observed limitations (honest evaluation)**: On 4 development fixtures, the fixed staged pipeline improved from 0/4 verdicts to 4/4 accurate verdicts (0 false alarms, 0 abstentions). On unseen complex diffs and zero-shot Indic translation, `qwen2.5-coder:3b` still exhibits runtime-tracing errors on loops/conditionals and translation instability, motivating deterministic localization framing and QLoRA fine-tuning (`training/CRA-QLoRA.ipynb`).
