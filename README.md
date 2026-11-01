# 🤖 Code Review Assistant (CRA) with Team Memory

> **Automated AI-powered Pull Request reviewer that remembers past team conventions and gets smarter over time.**

---

## 📌 Problem & Solution

- **Problem:** Manual code reviews are slow, inconsistent, and often repeat the exact same feedback. Standard AI review bots are stateless—they review every PR in isolation with zero memory of the team's agreed conventions or architectural decisions.
- **Solution:** **CRA** listens to GitHub Pull Requests, fetches the code diff, queries a persistent **Team Memory database (MongoDB)** for repository conventions, feeds this context to OpenAI (`gpt-4o-mini`), posts an actionable review comment directly on GitHub, and extracts new patterns to learn continuously.

---

## 🏗️ Architecture & Workflow

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Developer
    participant GH as GitHub (PR)
    participant Srv as CRA Server (Express)
    participant DB as MongoDB Atlas (Team Memory)
    participant AI as OpenAI (gpt-4o-mini)

    Dev->>GH: Open or Update Pull Request
    GH->>Srv: Webhook Event (POST /webhook/github)
    Note over Srv: HMAC-SHA256 Signature Verification
    Srv-->>GH: 200 OK (Fast Ack)
    Srv->>GH: Fetch PR Diff (Octokit)
    GH-->>Srv: Return Plain-Text Diff
    Srv->>DB: Query Known Patterns (getPatterns)
    DB-->>Srv: Return Team Memory List
    Srv->>AI: Send Diff + Team Memory Prompt
    AI-->>Srv: Return 5-point Bulleted Review
    Srv->>GH: Post Review Comment (postComment)
    Srv->>DB: Save Review Document
    Srv->>DB: Extract & Update Learned Patterns
    Dev->>Srv: View Dashboard (/dashboard.html)
    Srv->>DB: Fetch Patterns & Reviews (/api/*)
    DB-->>Srv: Real-time Memory Data
    Srv-->>Dev: Display Dark-Theme Metrics & History
```

---

## 🚀 Tech Stack

| Component | Technology | Purpose |
| :--- | :--- | :--- |
| **Runtime & Server** | Node.js (v20+ LTS), Express.js | Fast HTTP server & webhook handler |
| **Database** | MongoDB Atlas / Mongoose | Document store for reviews & learned patterns |
| **GitHub Integration** | `@octokit/rest` + Personal Access Token | Fetch PR diffs and post review comments |
| **AI Review Model** | OpenAI API (`gpt-4o-mini`) | Context-aware code diff analysis |
| **Security** | Crypto (HMAC-SHA256), `dotenv` | Webhook signature verification & secret isolation |
| **Dashboard** | HTML5, CSS3, JavaScript (Vanilla) | Clean dark-mode metrics and memory viewer |

---

## 📁 Project Structure

```
.
├── public/
│   └── dashboard.html       # Visual dashboard for learned patterns & reviews
├── src/
│   ├── server.js            # Express server entrypoint & static hosting
│   ├── db.js                # MongoDB connection handler
│   ├── models/
│   │   ├── Review.js        # Mongoose schema for PR reviews
│   │   └── Pattern.js       # Mongoose schema for team patterns/conventions
│   ├── github.js            # Octokit API helpers (getPRDiff, postComment)
│   ├── ai.js                # OpenAI API code review prompt & completion
│   ├── patterns.js          # Pattern extraction & memory persistence engine
│   └── routes/
│       ├── webhook.js       # GitHub webhook handler (Signature check + review flow)
│       └── api.js           # REST endpoints (/api/patterns, /api/reviews, /api/stats)
├── test/
│   ├── test-patterns.js     # Unit tests for pattern extraction
│   └── test-webhook.js      # Webhook simulator script
├── .env.example             # Template for required environment secrets
├── .gitignore               # Ignores node_modules, .env, and logs
└── package.json             # Project dependencies and npm scripts
```

---

## ⚙️ Quickstart & Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Fill in your credentials:
```env
PORT=3000
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/cra?retryWrites=true&w=majority
GITHUB_TOKEN=ghp_your_classic_personal_access_token
GITHUB_WEBHOOK_SECRET=your_random_webhook_secret
OPENAI_API_KEY=sk-your_openai_api_key
```

### 3. Start Development Server
```bash
npm run dev
```

- Server Running: `http://localhost:3000`
- Web Dashboard: `http://localhost:3000/dashboard.html`
- API Patterns: `http://localhost:3000/api/patterns`

---

## 🧪 Testing

### Run Unit Tests
```bash
npm run test:patterns
```

### Test Webhook Locally (Simulated)
In a separate terminal while the server is running:
```bash
npm run test:webhook
```

### Live Test with GitHub & ngrok
1. Start ngrok tunnel:
   ```bash
   ngrok http 3000
   ```
2. Copy the forwarding HTTPS URL (e.g. `https://xxxx.ngrok-free.app`).
3. In your GitHub repository:
   - Go to **Settings** > **Webhooks** > **Add webhook**
   - **Payload URL**: `https://xxxx.ngrok-free.app/webhook/github`
   - **Content type**: `application/json`
   - **Secret**: *(Same string as in your `.env` `GITHUB_WEBHOOK_SECRET`)*
   - **Events**: Select *"Let me select individual events"* > Check **Pull requests**.
4. Open a Pull Request on your test repo.
5. Within 10–20 seconds, CRA will post a review comment on the PR and update the web dashboard!

---

## 🌐 Deployment (Render.com)

1. Push your repository to GitHub (`git init`, `git add .`, `git commit -m "Initial commit"`, `git push`).
2. Log in to [Render.com](https://render.com) and click **New +** > **Web Service**.
3. Select your repository.
4. Settings:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
5. Add Environment Variables in the Render dashboard:
   - `MONGODB_URI`
   - `GITHUB_TOKEN`
   - `GITHUB_WEBHOOK_SECRET`
   - `OPENAI_API_KEY`
6. Update your GitHub Webhook Payload URL to `https://your-service.onrender.com/webhook/github`.

---

## 🎓 Viva / Defense Preparation

- **What problem does CRA solve?**
  > Standard code review bots are stateless and provide repetitive, generic suggestions without context. CRA maintains a persistent memory of team conventions and past PR feedback to give consistent, repo-tailored reviews.
- **How does the memory mechanism work?**
  > When a review is generated, CRA analyzes the review text for recurring coding conventions (e.g., naming styles, async/await standards, error handling patterns) and increments their frequency in MongoDB. When a new PR is opened, past conventions are retrieved and dynamically injected into the AI system prompt.
- **How is security handled?**
  > All webhook payloads are cryptographically verified using HMAC-SHA256 signatures (`x-hub-signature-256`) against a shared secret before processing. API keys and tokens are stored in `.env` and never committed.
- **What are the next extensions (Future Scope)?**
  > 1. Vector embedding-based semantic search over past PR discussions (using pgvector / Pinecone).
  > 2. Automated Architecture Compliance Checker.
- [Comprehensive Project Report (Progress Seminar)](./PROJECT_REPORT.md)
