# QLoRA Fine-Tuning & Deployment Guide (`CRA 2.0`)

## Why Google Colab (Not Local RTX 3050 4 GB)
On Laptop 1 (`RTX 3050 Laptop GPU`, `4096 MiB` VRAM, Windows + Ollama + desktop processes already using `~2.4 GB`), local 4-bit QLoRA SFT on `Qwen/Qwen2.5-Coder-3B-Instruct` will hit out-of-memory limits and PyTorch/bitsandbytes CUDA dependencies are not installed locally. Use **Google Colab (T4 15 GB GPU)** for training and quantization, then import the quantized `GGUF` into local Ollama.

---

## Step 1: Collect & Curate Licensed PR Reviews
1. Collect candidate diffs from >= 3 permissive-licensed (`MIT`, `Apache-2.0`, `BSD-*`, `ISC`) GitHub repositories:
   ```bash
   node training/collect-github-prs.js owner/repo1 owner/repo2 owner/repo3 --limit 20
   ```
2. Curate and verify human-reviewed `findings` (`file`, `severity`, `evidence`, `issue`, `fix`, or `[]` for clean PRs) into `training/reviews.jsonl`.
3. Validate schema, licenses, repo counts, deduplication, and zero evaluation leakage:
   ```bash
   node training/validate-dataset.js training/reviews.jsonl
   ```
   *(You can test the pipeline first with `training/sample_reviews.jsonl`.)*

---

## Step 2: Run Fine-Tuning on Google Colab
1. Upload `reviews.jsonl` to Google Drive at:
   `MyDrive/CRA/reviews.jsonl`
2. Open `training/CRA-QLoRA.ipynb` in Google Colab (`Runtime -> Change runtime type -> T4 GPU`).
3. Run cells top-to-bottom. The notebook:
   - Splits repositories cleanly across `train`, `validation`, and `test` (no repo leakage).
   - Evaluates base `Qwen/Qwen2.5-Coder-3B-Instruct` test loss before training.
   - Fine-tunes with QLoRA (`r=8`, `lora_alpha=16`, `lr=2e-4`, checkpointing to Drive).
   - Evaluates fine-tuned test loss and writes `metrics.json` + LoRA adapter to `MyDrive/CRA/qwen3b-lora-<hash>/`.

---

## Step 3: Export to GGUF & Benchmark Locally in Ollama
1. Run `export_merged(adapter_dir)` in a high-memory Colab runtime to merge the adapter.
2. Convert and quantize with `llama.cpp`:
   ```bash
   python convert_hf_to_gguf.py merged/ --outfile qwen3b-cra-f16.gguf
   ./llama-quantize qwen3b-cra-f16.gguf qwen3b-cra-q4_k_m.gguf Q4_K_M
   ```
3. Download `qwen3b-cra-q4_k_m.gguf` alongside `training/Modelfile.template` (save as `Modelfile`), import into Ollama, and run CRA's held-out benchmark:
   ```bash
   ollama create cra-qwen3b-lora -f Modelfile
   set CRA_MODEL=cra-qwen3b-lora
   node test/evaluate-benchmark.js
   ```
