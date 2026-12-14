# CRA 2.0 Experimental Evaluation (`qwen2.5-coder:3b`)

All experiments were executed locally using Ollama (`qwen2.5-coder:3b`, `temperature: 0`, `num_predict: 1024`) on the development machine. No synthetic benchmark results are fabricated; both positive improvements and negative limitations are reported directly from saved raw outputs.

---

## 1. Development Fixtures (4 Python Changes)

Raw runs:
- Direct baseline: `outputs/CRA-Ready/cra-batch-suYab6`
- Staged initial (before fix): `outputs/CRA-Ready/cra-batch-9Ufy4O`
- Staged fixed: `outputs/CRA-Ready/cra-batch-dZU5gI`

| Mode | Bug Detection | False Alarms | Abstentions | Accurate Before/After Explanation | Total Time (s) |
|---|---:|---:|---:|---:|---:|
| Direct | 2/2 | 0/2 | 0/4 | 3/4 (`eligible.py` misstated BEFORE age 18 as `False`) | 35.765 |
| Staged (initial) | 0/2 | 0/2 | 4/4 | 0/4 (`unmatched_evidence` on all 4) | 13.897 |
| **Staged (fixed)** | **2/2** | **0/2** | **0/4** | **4/4** | **24.023** |

---

## 2. Held-Out Ablation Benchmark (8 Unseen Python & JavaScript Diffs)

Source: `test/evaluate-benchmark.js`  
Raw results: `cra-eval-P9mR5V/summary.json`

| Metric | Direct (`directReview`) | Staged (`reviewCodeDetailed`) |
|---|---:|---:|
| Total Cases (5 buggy / 3 clean) | 8 | 8 |
| True Positives (TP) | 5 | 4 |
| False Positives (FP) | 1 (`validate.js`) | 1 (`validate.js`) |
| False Negatives (FN) | 0 | 1 (`auth.py` aborted on token length) |
| True Negatives (TN) | 2 | 2 |
| Abstentions / Incomplete | 0 | 1 (`auth.py`) |
| Precision | 0.833 | 0.800 |
| Recall | 1.000 | 0.800 |
| F1-score | 0.909 | 0.800 |
| False-Positive Rate | 0.333 | 0.333 |
| Total / Avg Latency | 35.204s / 4.401s | 68.029s / 8.504s |

### Qualitative Findings on Held-Out Cases
- **Where Staged improved over Direct**:
  - `average.py`: Staged restored `return 0` when empty; Direct changed the contract to `raise ValueError(...)`.
  - `is_positive.py`: Staged returned cleanly (`2.7–5.6s`) via `equivalent_behavior` even when the model hallucinated `convention_violation: true` with zero supplied conventions; Direct repeated 10 verbose findings over `20.884s`.
  - `user.js` (supplied convention): Staged cited exact diff evidence and `const` replacement.
- **Honest Limitations of `qwen2.5-coder:3b`**:
  - **Runtime execution tracing**: On `clamp.js` and `total.js`, Staged flagged the bug and gave the exact right fix, but misstated concrete runtime values (`clampMax(5, 10)` as `10 -> 5`, `sumPrices([1,2,3])` as `6 -> 6`).
  - **Boolean / control-flow inversion**: Both Direct and Staged misread `validate.js` (`if (list.length === 0) return false; return true;`) as returning `true` for `[]`.
  - **Token-limit abort**: On `auth.py`, Staged hit the `1024`-token output cap (`done_reason === 'length'`) in one run and failed cleanly instead of hanging. (Meanwhile, Direct flagged `auth.py` but recommended keeping the buggy `or` logic!)

---

## 3. Multilingual & Tone Rendering Evaluation

Tested live across `Hindi` (`Professional`), `Bengali` (`Friendly`), `Assamese` (`Strict`), and `English` (`Typical Boss`):
- Asking `qwen2.5-coder:3b` to translate/restyle technical findings inside JSON caused English fallback, flipped `True`/`False` in Hindi/English paraphrases, or entered a 5-minute Bengali repetition loop.
- Separating deterministic localization/tone framing (`formatAcceptedComments`) from Stage 1/2 technical verification preserved **100% factual consistency** across all 4 languages and 4 tones while reducing latency to `4.7s–7.6s`.

---

## 4. QLoRA Fine-Tuning Execution (Google Colab Tesla T4 GPU)

### Run A: Initial 18-Row Curated Baseline (`qwen3b-lora-ac4a6980d25bedc2`)
- **Dataset**: `training/reviews.jsonl` (`18` curated MIT examples across `6` distinct repositories: `12` train, `3` validation, `3` test; validated with `training/validate-dataset.js` for `0` schema errors and `0` evaluation fixture leakage).
- **Training configuration**: `Qwen/Qwen2.5-Coder-3B-Instruct`, 4-bit NF4 quantization (`bitsandbytes>=0.48.0`), LoRA (`r=8`, `lora_alpha=16`, `q_proj`/`v_proj`), `3` epochs (`9` optimizer steps), `lr=2e-4`, `gradient_accumulation_steps=4`.
- **Measured loss (Tesla T4, Python 3)**:
  - **Base model test loss (`base_loss`)**: `1.5317` (`6.06s` eval)
  - **Validation loss (`eval_loss`)**: `1.1447` (`1.55s` eval)
  - **Fine-tuned model test loss (`tuned_loss`)**: `1.2006` (`1.54s` eval) — **21.6% reduction** (`-0.3312`) over the untuned base model on the held-out test repository split.

### Run B: Scaled 1,500-PR / 479-Row Curated GitHub Run (`qwen3b-lora-4459e61f43fc1bd7`)
- **Collection & Dataset**: `training/collect-github-prs.js` collected `1,500` merged permissive-licensed Python/JS Pull Requests across 13 open-source repositories; `training/build-training-dataset.js` built `training/reviews_1500.jsonl` (`479` validated rows across `19` repos: `213` inline-reviewed issues + `266` balanced clean PRs, `0` errors / `0` eval leakage). Disjoint Colab splits: `train=406` (after 2048-token filter), `validation=26` (`pallets/flask`), `test=41` (`psf/requests`).
- **Training configuration**: `Qwen/Qwen2.5-Coder-3B-Instruct`, 4-bit NF4, LoRA (`r=8`, `lora_alpha=16`, `q_proj`/`v_proj`), `1` epoch (`102` global steps, `total_flos=5.05e15`), `lr=2e-4`, `gradient_accumulation_steps=4`.
- **Measured loss (Tesla T4, Python 3)**:
  - **Base model test loss (`base_loss`)**: `1.4782` (held-out `psf/requests`, 41 PRs)
  - **Validation loss (`eval_loss`)**: `0.2588` (held-out `pallets/flask`, 26 PRs)
  - **Fine-tuned model test loss (`tuned_loss`)**: **`0.4867`** (**-67.1% / -0.9915 loss reduction** on held-out `psf/requests`).
- **Artifact output**: Both LoRA adapters (`qwen3b-lora-ac4a6980d25bedc2/` and `qwen3b-lora-4459e61f43fc1bd7/`) and their `metrics.json` files are archived locally. GGUF export/quantization (`Q4_K_M`) and downstream Ollama F1 benchmark comparison (`CRA_MODEL=cra-qwen3b-lora`) remain optional follow-up steps.
