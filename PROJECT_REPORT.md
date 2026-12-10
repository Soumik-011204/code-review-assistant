# CRA 2.0: An Intelligent Multilingual Code Review Assistant with Persistent Team Memory, Hybrid LLM Verification, and Parameter-Efficient Fine-Tuning

## Final Year B.E. Project Report

**Submitted in partial fulfillment of the requirements for the degree of**  
**Bachelor of Engineering in Computer Science & Engineering**

**Submitted by:** Soumik Sarkar (`Soumik-011204`)  
**Roll Number:** `[Your Roll Number]`  
**Semester:** 7th Semester  
**Department:** Department of Computer Science & Engineering  
**Institution:** Jorhat Engineering College (JEC), Jorhat, Assam  
**Supervisor:** `[Supervisor Name, Designation, Dept. of CSE]`  
**Date:** December 2026  
**Repository:** `https://github.com/Soumik-011204/code-review-assistant`

---

## Abstract

Manual Pull Request (PR) reviews consume significant developer time and often suffer from inconsistent standards and lost institutional memory. While cloud-based AI code review bots automate basic feedback, they are stateless, incur recurring API costs, raise source-code privacy concerns, and frequently repeat generic advice or hallucinate unsupported claims. **CRA 2.0 (Code Review Assistant with Team Memory)** addresses these gaps by pairing a locally hosted open-weight coding model (**Qwen2.5-Coder 3B Instruct** served via Ollama) with a **two-stage hybrid verification pipeline**, **human-governed MongoDB team memory**, **multilingual and tone-controlled presentation** (English, Hindi, Bengali, Assamese), and **parameter-efficient QLoRA fine-tuning**.

To prevent unverified hallucinations and false positives common in small 3B-parameter models, CRA 2.0 separates candidate generation (Stage 1) from independent behavioral verification (Stage 2) and enforces a deterministic validation gate checking file paths, diff hunk line evidence, required fields, severity bounds, behavioral equivalence, and deduplication. A diagnostic runner records per-finding accept/reject reasons (`malformed_output`, `missing_fields`, `unknown_file_path`, `unmatched_evidence`, `invalid_severity`, `equivalent_behavior`, `duplicate`), distinguishing verified clean reviews from failed verifications (`Review incomplete`). Experimental evaluation demonstrates that resolving multi-line scaffold evidence mismatches and enforcing concrete before/after execution prompts improved staged accuracy on four development fixtures from **0/4 verdicts (4/4 abstentions)** to **4/4 accurate verdicts (0 false alarms, 0 abstentions in 24.023s)**. An additional 8-case held-out Python/JavaScript ablation and live multilingual/tone evaluation document both strengths and honest 3B-model limitations, while 4-bit NF4 QLoRA fine-tuning on a Google Colab Tesla T4 GPU reduced held-out test cross-entropy loss from **1.5317** (`base_loss`) to **1.2006** (`tuned_loss`, **-21.6%**).

---

## Table of Contents

1. [Introduction & Problem Statement](#1-introduction--problem-statement)
2. [Project Objectives](#2-project-objectives)
3. [System Architecture](#3-system-architecture)
4. [Methodology & Hybrid Verification Pipeline](#4-methodology--hybrid-verification-pipeline)
5. [Team Memory, Multilingual Support, & Dashboard](#5-team-memory-multilingual-support--dashboard)
6. [Security & Reliability Engineering](#6-security--reliability-engineering)
7. [QLoRA Fine-Tuning & Dataset Pipeline](#7-qlora-fine-tuning--dataset-pipeline)
8. [Experimental Evaluation & Results](#8-experimental-evaluation--results)
9. [Technology Stack](#9-technology-stack)
10. [Limitations & Future Scope](#10-limitations--future-scope)
11. [Conclusion](#11-conclusion)
12. [References](#12-references)

---

## 1. Introduction & Problem Statement

Code review is a cornerstone of software quality assurance, yet small engineering teams and academic project groups face four persistent challenges:

1. **Review Latency & Reviewer Fatigue**: Manual line-by-line inspection slows down PR turnaround.
2. **Lack of Institutional Memory**: Team coding conventions (such as naming style, `const`/`let` vs. `var`, error handling guards) are repeatedly re-explained across PRs because stateless bots and humans forget prior decisions.
3. **Privacy, Cost, & Dependency on Proprietary Cloud APIs**: Sending proprietary or academic source code diffs to third-party paid APIs introduces cost and data-exposure constraints.
4. **Unreliability of Small Open-Weight Models**: Lightweight local models (`3B` parameters) that fit on student laptops (8 GB RAM, 4 GB RTX 3050 VRAM) frequently hallucinate code behavior, misstate boundary values, emit false positives on equivalent refactorings, or produce unstable output in non-English languages when prompted naively.

**CRA 2.0** solves these problems locally and transparently using open-weight local inference, deterministic evidence verification, and human-governed repository memory.

---

## 2. Project Objectives

1. **Automate GitHub PR Reviews Locally**: Receive signed GitHub PR webhooks, fetch unified diffs via Octokit, and post structured review comments using local Ollama inference (`qwen2.5-coder:3b`) without paid LLM APIs.
2. **Eliminate Hallucinations via Two-Stage Verification**: Separate candidate generation from independent before/after behavioral verification and enforce strict diff-line evidence checks.
3. **Build Governed Team Memory**: Persist PR reviews and extracted conventions in MongoDB Atlas with explicit admin lifecycle control (`suggested`, `approved`, `rejected`, `deprecated`) and optional semantic embedding retrieval (`CRA_EMBED_MODEL`).
4. **Support Multilingual & Tone-Controlled Reviews Safely**: Support English, Hindi, Bengali, and Assamese across `Professional`, `Friendly`, `Strict`, and `Typical Boss` tones without corrupting technical correctness.
5. **Harden Security & Reliability**: Enforce raw-body HMAC-SHA256 webhook verification, replay protection, PR concurrency locking, payload size limits, and bearer-token authentication for all dashboard read/admin APIs.
6. **Conduct Honest Empirical Evaluation & QLoRA Fine-Tuning**: Benchmark Direct vs. Staged inference on development and held-out diffs, validate leakage-free datasets, and execute QLoRA fine-tuning on Colab GPU.

---

## 3. System Architecture

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Developer
    participant GH as GitHub PR / Webhook
    participant Srv as CRA 2.0 Server (Express.js)
    participant DB as MongoDB Atlas (Memory & Settings)
    participant LLM as Local Ollama (qwen2.5-coder:3b)
    actor Admin as Reviewer / Team Lead

    Dev->>GH: Open or update Pull Request
    GH->>Srv: POST /webhook/github (HMAC-SHA256 + x-github-delivery)
    Note over Srv: Verify rawBody signature, replay cache & per-PR lock
    Srv-->>GH: 200 OK (Fast acknowledgment)
    Srv->>GH: Fetch PR unified diff (Octokit)
    Srv->>DB: Load approved patterns & repo language/tone Settings
    Srv->>LLM: Stage 1 Candidate Analysis (concrete input, BEFORE vs AFTER)
    LLM-->>Srv: Candidate JSON findings
    Srv->>LLM: Stage 2 Independent Verification (equivalence & fix check)
    LLM-->>Srv: Verified JSON findings
    Note over Srv: Evidence, File Path, Severity, Equivalence & Deduplication Gate
    Srv->>GH: Post verified review (or Clean / Incomplete verdict)
    Srv->>DB: Save Review & suggested Pattern candidates
    Admin->>Srv: Unlock Dashboard (/dashboard.html via CRA_ADMIN_TOKEN)
    Admin->>DB: Approve/reject rules & update repo language/tone
```

### Key Project Modules
- `src/server.js`: Express entrypoint with `1mb` JSON size limit, `rawBody` buffer capture, and static hosting of `public/dashboard.html`.
- `src/routes/webhook.js`: Timing-safe HMAC-SHA256 verification, `x-github-delivery` bounded replay cache (`1000` entries), PR payload validation, and per-PR in-flight concurrency guard.
- `src/routes/api.js`: `CRA_ADMIN_TOKEN`-authenticated endpoints (`GET /api/stats`, `GET /api/patterns`, `GET /api/reviews`, `GET /api/settings`, `PUT /api/admin/settings`, `PUT /api/admin/pattern/:id`).
- `src/ai.js`: Diff presentation (`presentDiff`), Ollama client with `num_predict: 1024`, `180s` timeout and transient `5xx` retry, two-stage review (`reviewCodeDetailed` / `reviewCode`), evidence normalization, equivalence filtering, and deterministic localization/tone formatting.
- `src/patterns.js`: Keyword convention extraction (`extractPatterns`), `suggested` pattern persistence, and approved/semantic retrieval (`getPatterns`).
- `src/models/`: Mongoose schemas for `Review`, `Pattern` (`status: suggested|approved|rejected|deprecated`), and `Settings` (per-repo `language` and `tone`).
- `public/dashboard.html`: Private dark/light dashboard unlocked via `CRA_ADMIN_TOKEN` (`sessionStorage`) displaying real database counts, pattern governance controls, repository settings, and PR review history.

---

## 4. Methodology & Hybrid Verification Pipeline

### 4.1 Diff Presentation (`presentDiff`)
Standard unified diff markers (`-` and `+`) frequently confuse small language models into mixing deleted and added lines. `presentDiff()` parses unified hunk ranges and expands each hunk into explicit **`BEFORE (base revision)`** and **`AFTER (proposed revision)`** blocks before passing `{ changes, conventions }` to the model.

### 4.2 Stage 1 & Stage 2 Reasoning
- **Stage 1 (Candidate Generation)**: Prompts the model to identify regressions or convention violations, pick a concrete valid input, evaluate `before_output` and `after_output`, quote diff evidence, and propose a fix preserving `BEFORE` behavior.
- **Stage 2 (Independent Verification)**: Re-evaluates `BEFORE` vs. `AFTER` on a concrete input, outputs `behavior_changed` (boolean), `convention_violation` (boolean), and `severity` (`low` | `medium` | `high`), and suppresses style-only nits when no supplied convention is violated.

### 4.3 Deterministic Evidence & Diagnostics Gate
Every returned finding passes through a deterministic verification gate in `src/ai.js`:
1. **Schema & Object Check** (`malformed_output`): Rejects non-object findings or malformed stage JSON.
2. **Required Fields Check** (`missing_fields`): Ensures non-empty strings for `file`, `evidence`, `severity`, `issue`, and (when `behavior_changed !== false`) `fix`.
3. **File Path Check** (`unknown_file_path`): Verifies `finding.file` exists among parsed `+++` diff headers.
4. **Normalized Evidence Check** (`unmatched_evidence`): `normalizeEvidenceLines()` strips `BEFORE (base revision)` / `AFTER (proposed revision)` markers, file-specific diff headers, and optional inline `BEFORE:` / `AFTER:` prefixes, requiring at least one actual code line and confirming **every** quoted code line exists in the parsed diff hunk for that file.
5. **Severity Bounds Check** (`invalid_severity`): Restricts severity to `low`, `medium`, or `high`.
6. **Behavioral Equivalence Filter** (`equivalent_behavior`): Drops findings when `behavior_changed === false` (or `before_output === after_output` without `behavior_changed === true`) unless `knownPatterns.length > 0 && convention_violation === true`.
7. **Deduplication** (`duplicate`): Deduplicates identical `[file, evidence, issue]` tuples.

Crucially, **clean verdicts remain strictly distinguishable from failed verifications**:
- If `checked.findings` is empty or all findings fail only `equivalent_behavior`, CRA returns the localized clean verdict (`No supported issues found.`).
- If any finding fails evidence/schema checks and zero findings are accepted, CRA abstains (`Review incomplete. None of the reported findings passed the evidence checks.`).
- All diagnostic traces (`candidateFindings`, `verifierFindings`, `findingDecisions`) are saved only by the local evaluation runner (`test/review-batch.js`) and never leaked into GitHub PR comments.

---

## 5. Team Memory, Multilingual Support, & Dashboard

### 5.1 Human-Governed Team Memory
To prevent AI hallucinations from poisoning future reviews ("memory contamination"), newly extracted patterns are stored with `status: 'suggested'` and are **ignored** during future PR retrieval until a team admin explicitly marks them `approved` in the dashboard. Rejected or obsolete rules (`rejected`, `deprecated`) are excluded from `getPatterns()`. When `CRA_EMBED_MODEL` is configured in Ollama, approved rules are ranked semantically via cosine similarity against the PR diff; otherwise frequency-ranked approved rules are returned safely.

### 5.2 Multilingual & Tone Control
CRA supports four languages (`English`, `Hindi`, `Bengali`, `Assamese`) and four reviewer personalities (`Professional`, `Friendly`, `Strict`, `Typical Boss`) configured per repository in `Settings`. Live experiments showed that asking `qwen2.5-coder:3b` to translate/restyle technical findings inside JSON caused English fallback, reversed `True`/`False` logic, or triggered repetitive Bengali generation loops. Therefore, technical analysis remains strictly accurate in Stage 2 while `formatAcceptedComments()` applies deterministic localized labels, severity badges, clean/incomplete banners, and tone framing—preserving **100% factual consistency across all languages and tones**.

### 5.3 Private Dashboard
`public/dashboard.html` provides:
- `CRA_ADMIN_TOKEN` lock/unlock bar stored in `sessionStorage`
- Live metrics (`Total Conventions`, `Approved Rules`, `Pending Approval`, `PRs Reviewed`, `Database` status)
- Repository review settings (`owner/repo`, `language`, `tone`)
- Pattern status filter and one-click `Approve` / `Reject` / `Deprecate` governance buttons
- Dark/light theme toggle and recent PR review history

---

## 6. Security & Reliability Engineering

| Control | Implementation | Location |
|---|---|---|
| Webhook Authenticity | HMAC-SHA256 using `rawBody` + `crypto.timingSafeEqual` | `src/server.js`, `src/routes/webhook.js` |
| Replay Protection | Bounded `1000`-entry `x-github-delivery` cache checked post-signature | `src/routes/webhook.js` |
| Concurrency Guard | Per-PR in-flight lock (`owner/repo#prNumber`) with `finally` cleanup | `src/routes/webhook.js` |
| Payload Size & JSON Safety | `express.json({ limit: '1mb' })` returning `413` / `400` | `src/server.js` |
| Private Read & Admin APIs | Constant-time `Bearer CRA_ADMIN_TOKEN` guard (`403` fail-closed) | `src/routes/api.js` |
| Prompt Injection Resistance | Untrusted-data isolation in system prompts; no execution of PR code | `src/ai.js` |
| Model Resilience | `num_predict: 1024` loop cap, `180s` abort timeout, transient `5xx` retry | `src/ai.js` |
| Credential Hygiene | Secrets excluded via `.gitignore` (`.env`, `*.safetensors`, `*.gguf`) | `.gitignore` |

---

## 7. QLoRA Fine-Tuning & Dataset Pipeline

Because the development laptop's NVIDIA RTX 3050 Laptop GPU has **4096 MiB VRAM** (`~2.4 GB` occupied by Ollama and desktop processes) and lacks local PyTorch CUDA packages, QLoRA fine-tuning is structured for **Google Colab (Tesla T4 15.6 GB GPU)** via `training/CRA-QLoRA.ipynb`:

- **Dataset Collector (`training/collect-github-prs.js`)**: Fetches closed PR diffs and comments via Octokit while filtering repositories against permissive SPDX licenses (`MIT`, `Apache-2.0`, `BSD-3-Clause`, `BSD-2-Clause`, `ISC`) and recording source provenance.
- **Schema & Leakage Validator (`training/validate-dataset.js`)**: Enforces `{repository, license, diff, findings}`, valid severities, `>= 3` distinct repositories for repository-disjoint splits, deduplicated diffs, and zero exact or 4-gram Jaccard (`>= 0.7`) leakage against evaluation fixtures.
- **Curated Dataset (`training/reviews.jsonl`)**: `18` MIT-licensed examples across `6` distinct repositories (`12` train, `3` validation, `3` test; `6` clean and `12` issue examples), verified with `0` validation errors and `0` eval leakage.
- **Ollama Export Template (`training/Modelfile.template`)**: Ready ChatML template (`temperature 0`, `num_predict 1024`) for importing merged/quantized `Q4_K_M` GGUF weights into Ollama.

---

## 8. Experimental Evaluation & Results

All experiments below were actually executed and recorded on `qwen2.5-coder:3b`.

### 8.1 Root-Cause Diagnosis & 4-Fixture Comparison

Diagnostic logging (`cra-batch-CH1gZJ`) revealed that all 4 abstentions in the initial staged pipeline (`cra-batch-9Ufy4O`) were caused by `unmatched_evidence`: `qwen2.5-coder:3b` quoted multi-line blocks containing `BEFORE (base revision)` / `AFTER (proposed revision)` markers while `reviewCode()` previously required an exact single-line match. Secondary diagnostics also exposed Stage 2 echoing clean refactorings and reversing the `discount.py` fix.

| Mode & Run | Bug Detection | False Alarms | Abstentions | Accurate Before/After Explanation | Total Elapsed (s) |
|---|---:|---:|---:|---:|---:|
| Direct baseline (`cra-batch-suYab6`) | 2/2 | 0/2 | 0/4 | 3/4 (`eligible.py` misstated age 18 BEFORE as `False`) | 35.765 |
| Staged initial (`cra-batch-9Ufy4O`) | 0/2 | 0/2 | 4/4 | 0/4 | 13.897 |
| **Staged fixed (`cra-batch-dZU5gI`)** | **2/2** | **0/2** | **0/4** | **4/4** | **24.023** |

### 8.2 Held-Out Ablation Benchmark (8 Unseen Python & JavaScript Diffs)

Evaluated via `node test/evaluate-benchmark.js` (`cra-eval-P9mR5V/summary.json`):

| Metric | Direct (`directReview`) | Staged (`reviewCodeDetailed`) |
|---|---:|---:|
| Total Cases (5 buggy / 3 clean) | 8 | 8 |
| True Positives / False Positives | 5 / 1 (`validate.js`) | 4 / 1 (`validate.js`) |
| False Negatives / True Negatives | 0 / 2 | 1 (`auth.py`) / 2 |
| Abstentions | 0 | 1 (`auth.py` hit `1024`-token cap) |
| Precision / Recall / F1 | 0.833 / 1.000 / 0.909 | 0.800 / 0.800 / 0.800 |
| False-Positive Rate | 0.333 | 0.333 |
| Total / Avg Latency | 35.204s / 4.401s | 68.029s / 8.504s |

**Honest Error Analysis**: Staged review restored the exact `return 0` contract on `average.py` (where Direct changed the contract to `raise ValueError`), cleanly enforced `const` over `var` on `user.js`, and suppressed a hallucinated `convention_violation` on `is_positive.py`. However, the 3B model still miscomputed concrete runtime values on `clamp.js` and `total.js`, misread `validate.js` early-return logic in both modes, and hit the `1024`-token cap on `auth.py` in Staged mode (while Direct recommended the buggy `or` logic on `auth.py`).

### 8.3 Google Colab QLoRA Training Results (Tesla T4 GPU)

Executed in `training/CRA-QLoRA.ipynb` (`4-bit NF4`, LoRA `r=8`, `lora_alpha=16`, `q_proj`/`v_proj`, `3` epochs, `lr=2e-4`):

| Metric | Value | Notes |
|---|---:|---|
| Base Test Loss (`base_loss`) | `1.5317` | Untuned `Qwen/Qwen2.5-Coder-3B-Instruct` (`6.06s` eval) |
| Validation Loss (`eval_loss`) | `1.1447` | Repository-disjoint validation split (`1.55s` eval) |
| Fine-Tuned Test Loss (`tuned_loss`) | `1.2006` | **-21.6% (`-0.3312`)** loss reduction (`1.54s` eval) |

Saved weights (`adapter_model.safetensors`, `adapter_config.json`) and `metrics.json` are stored in `training/artifacts/qwen3b-lora-ac4a6980d25bedc2/`.

### 8.4 Automated Verification Suites
- `test/baseline-offline.js`: Pattern extraction unit tests (3/3) + signed webhook end-to-end simulation (**Passed**).
- `test/test-diagnostics.js`: All rejection reasons, deduplication, convention preservation, clean-vs-incomplete distinction, and HTTP `500` retry (**Passed**).
- `test/test-security-api.js`: Fail-closed `403` auth, `GET/PUT` settings & pattern governance, `401` signature rejection, `x-github-delivery` replay protection, and per-PR concurrency lock (**Passed**).
- `training/validate-dataset.js`: Dataset schema, license, repo-split, and eval-leakage checks (**Passed**).
- Live integration checks: Express (`200`), MongoDB Atlas (`[OK] MongoDB connected`), GitHub `ping` webhook (`200 OK`), and read-only PR diff fetch (**Passed**).

---

## 9. Technology Stack

| Layer | Technology | Role |
|---|---|---|
| Runtime & Backend | Node.js v22, Express.js v4 | HTTP server, webhook endpoint, REST APIs |
| Local AI Inference | Ollama (`qwen2.5-coder:3b`) | Open-weight local code review & optional embeddings |
| Database | MongoDB Atlas, Mongoose v8 | Persistent `Review`, `Pattern`, and `Settings` collections |
| GitHub Integration | `@octokit/rest` v20 + PAT + Webhooks | Diff retrieval, PR commenting, HMAC-SHA256 delivery |
| Fine-Tuning | Python, PyTorch, `transformers`, `peft`, `bitsandbytes`, Colab T4 | 4-bit NF4 QLoRA supervised fine-tuning |
| Frontend | HTML5, CSS3, Vanilla JavaScript | Private authenticated dashboard (`dashboard.html`) |

---

## 10. Limitations & Future Scope

1. **Small-Model Reasoning Ceiling**: `qwen2.5-coder:3b` still makes occasional arithmetic/control-flow tracing mistakes on unseen diffs (`clamp.js`, `total.js`, `validate.js`); benchmarking `7B`+ models (`CRA_MODEL`) or merging the fine-tuned LoRA adapter into Ollama (`Q4_K_M` GGUF) is planned next.
2. **Dataset Scale**: While `training/reviews.jsonl` validated the end-to-end Colab QLoRA pipeline with a `21.6%` test loss drop, production quality requires scaling to hundreds of human-reviewed permissive PRs across diverse repositories.
3. **In-Memory Replay/Lock State**: `seenDeliveries` and `inFlightPRs` reset on Node process restart; persisting delivery state in MongoDB or Redis would provide durable multi-instance replay recovery.
4. **AST / Static Analysis Augmentation**: Integrating deterministic AST/linter checks (e.g., ESLint, Ruff/AST parsing) alongside LLM verification in Stage D can catch syntax and static bugs without relying on 3B token generation.

---

## 11. Conclusion

CRA 2.0 successfully demonstrates an end-to-end, privacy-preserving, locally hosted AI Code Review Assistant tailored for team workflows. By combining **two-stage hybrid LLM reasoning**, **strict diff-evidence validation**, **human-governed MongoDB team memory**, **deterministic multilingual/tone presentation**, **cryptographic webhook & API hardening**, and **verified 4-bit QLoRA fine-tuning on Colab GPU**, the project addresses the major reliability, cost, and memory limitations of stateless review bots while honestly documenting empirical benchmarks and model boundaries.

---

## 12. References

1. Hui, B., et al. (2024). *Qwen2.5-Coder Technical Report*. Alibaba Group.
2. Dettmers, T., Pagnoni, A., Holtzman, A., & Zettlemoyer, L. (2023). *QLoRA: Efficient Finetuning of Quantized LLMs*. NeurIPS.
3. Hu, E. J., et al. (2021). *LoRA: Low-Rank Adaptation of Large Language Models*. ICLR.
4. Ning, X., et al. (2023). *Skeleton-of-Thought: Prompting LLMs for Efficient Parallel Generation*.
5. Wei, J., et al. (2022). *Chain-of-Thought Prompting Elicits Reasoning in Large Language Models*. NeurIPS.
6. GitHub REST API & Webhooks Documentation — *Validating Webhook Deliveries & Pull Request Diffs*.
7. Ollama Documentation — *Local Model Serving & Modelfile Specification*.
8. MongoDB & Mongoose Documentation — *Schema Design and Atlas Cloud Clusters*.
