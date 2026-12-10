# CRA 2.0 local development snapshot

## Run the local model comparison
Use Node.js 22 with Ollama running and qwen2.5-coder:3b installed. From this directory run:
```
node test/review-batch.js --direct
node test/review-batch.js
```
Each invocation creates a separate results folder with model name, mode, input, expected result, response and elapsed milliseconds. Human scoring should distinguish detecting the change, explaining it correctly and raising false alarms. The four small Python examples are development fixtures. Reserve independent repositories for final evaluation.

## Run the service
Run npm ci. Configure MONGODB_URI, GITHUB_TOKEN, GITHUB_WEBHOOK_SECRET and CRA_ADMIN_TOKEN in a local .env. Set CRA_MODEL for a different installed Ollama model. Optionally configure CRA_EMBED_MODEL with an installed Ollama embedding model. Run npm start and open http://localhost:3000/dashboard.html. Existing GitHub webhook routes generate real comments when connected. Keep the dashboard and read APIs private.

## Review flow
CRA reads a signed PR event, retrieves approved repository rules, generates candidate findings, then rechecks the diff in a second local model call. It checks quoted evidence and severity and renders accepted comments. Quotation matching does not establish behavioral correctness. Repository settings select English, Hindi, Bengali or Assamese and a reviewer tone. Dashboard administrators can approve, reject or deprecate suggested conventions. Legacy rules require approval before retrieval.

## Offline check
Run node test/baseline-offline.js. The signed webhook simulator uses in-process substitutes for GitHub, MongoDB and Ollama.

## Training
Open training/CRA-QLoRA.ipynb in Colab with GPU acceleration. It requires human-reviewed JSONL input in Drive and records base and adapter test losses. Training, export and evaluation on a GPU are pending. Do not use the evaluation fixtures in training. The earlier GitHub README describes the original app.
