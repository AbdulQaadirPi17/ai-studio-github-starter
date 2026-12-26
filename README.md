# AI Studio GitHub Starter

A clean, responsive React + Express starter template for trying Google's Gemini AI in a streaming chat interface and publishing the project safely to GitHub.

All Gemini API calls run exclusively on the server (`server/gemini.ts`) using the `@google/genai` SDK and an environment variable (`GEMINI_API_KEY`). No secrets are hardcoded or bundled into client-side code.

## Features

- **Responsive chat workspace** for desktop and mobile with keyboard-friendly controls (`Enter` to send, `Shift + Enter` for a new line).
- **Streaming responses** over Server-Sent Events (`POST /api/chat`) with a working Stop button.
- **Local conversation history** saved in the browser via `localStorage` (no database or paid services required).
- **Safe Markdown rendering** with copyable fenced code blocks and no raw HTML injection.
- **Built-in Setup & GitHub guide** showing real environment readiness (`GET /api/status`), local run commands, and a pre-push checklist.
- **Actionable error handling** for missing API configuration, rejected keys, rate limits, and network failures.

## Prerequisites

- **Node.js 22+** (LTS recommended) and `npm`
- **A Gemini API key** from [Google AI Studio](https://aistudio.google.com/apikey)
- **Git** and a GitHub account (for publishing)

## Environment Variables

Copy the example environment file before running locally:

```bash
cp .env.example .env
```

Open `.env` and fill in your key:

| Variable | Required | Description |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Yes | Server-side API key used by `server/gemini.ts`. Never expose this in browser code or commit it to Git. |
| `PORT` | No | Port for the Express server (defaults to `3000`). |
| `APP_URL` | No | Optional public URL where the app is hosted. |

> **Running in Google AI Studio?** Add or update `GEMINI_API_KEY` in **Settings > Secrets**. It is injected automatically at runtime.

## Run Locally

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Configure `.env`:**

   ```bash
   cp .env.example .env
   ```

   Set `GEMINI_API_KEY` to your Gemini API key inside `.env`.

3. **Start the development server:**

   ```bash
   npm run dev
   ```

   This runs `server.ts` with Vite middleware mounted on `http://localhost:3000`.

4. **Verify types and build for production:**

   ```bash
   npm run lint
   npm run build
   ```

5. **Run the production build:**

   ```bash
   NODE_ENV=production npm start
   ```

## Project Structure

```text
.
├── server.ts                  # Express server (/api/status, /api/chat, Vite/static SPA)
├── server/
│   └── gemini.ts              # Server-side @google/genai client, streaming & error mapping
├── src/
│   ├── App.tsx                # Workspace shell, navigation, and chat state
│   ├── index.css              # Tailwind CSS v4 theme and base accessibility styles
│   ├── main.tsx               # React entry point
│   ├── types.ts               # Shared frontend TypeScript types
│   ├── lib/
│   │   ├── api.ts             # Fetch helpers for /api/status and streaming SSE /api/chat
│   │   └── storage.ts         # localStorage helpers for history and checklist state
│   └── components/
│       ├── ChatView.tsx       # Message history, starter prompts, loading/error states, composer
│       ├── CopyButton.tsx     # Accessible copy-to-clipboard control
│       ├── MessageContent.tsx # Safe Markdown renderer with copyable code blocks
│       ├── SetupGuideView.tsx # Setup documentation, file table, and GitHub checklist
│       └── Sidebar.tsx        # Responsive sidebar and mobile drawer navigation
├── .env.example               # Safe template for environment variables (commit this)
├── .gitignore                 # Excludes .env files, node_modules, logs, and build output
├── index.html                 # HTML entry point and font links
├── metadata.json              # App metadata
├── package.json               # Scripts and dependencies
├── tsconfig.json              # TypeScript configuration
└── vite.config.ts             # Vite build configuration
```

## Troubleshooting

| Symptom / Error | Cause | How to Fix |
| :--- | :--- | :--- |
| **API key missing** (`503`) | `GEMINI_API_KEY` is unset or still uses the placeholder value. | Add a valid key to `.env` locally (or **Settings > Secrets** in AI Studio) and restart the server. |
| **API key rejected** (`400` / `403`) | Invalid or revoked API key, or missing API permissions. | Double-check `GEMINI_API_KEY` in `.env` or regenerate a key in Google AI Studio. |
| **Rate limit reached** (`429`) | Free-tier quota or per-minute limit exceeded. | Wait briefly before retrying, or review quota and billing settings for your key. |
| **Model not found** (`404`) | The model configured in `server/gemini.ts` is unavailable for your key. | Update `DEFAULT_MODEL` in `server/gemini.ts` to a supported Gemini model. |

## Push to a New GitHub Repository

1. **Create a new empty repository on GitHub** (leave README, `.gitignore`, and license unchecked so you don't create conflicting initial commits).

2. **Initialize Git and inspect staged files:**

   ```bash
   git init
   git status
   ```

   Verify that `.env`, `node_modules/`, and `dist/` are **not** listed in `git status`. They are excluded by `.gitignore`, while `.env.example` stays tracked as a safe template.

3. **Commit and push:**

   ```bash
   git add .
   git commit -m "Initial commit: AI Studio GitHub Starter"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```

4. **Check your GitHub repository settings:** When deploying from GitHub to any hosting platform, configure `GEMINI_API_KEY` as a secret/environment variable in that host's dashboard rather than committing it to the repository.

## License

Apache-2.0 (see source headers where applicable). Replace or add a `LICENSE` file if you prefer a different license for your fork.
