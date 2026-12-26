import { AlertTriangle, CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { loadChecklistState, saveChecklistState } from '../lib/storage';
import type { ServerStatus } from '../types';
import { CopyButton } from './CopyButton';

const COMMAND_BLOCKS = {
  copyEnv: `cp .env.example .env`,
  installAndRun: `npm install
npm run dev`,
  verifyBuild: `npm run lint
npm run build`,
  gitInitAndPush: `git init
git status
git add .
git commit -m "Initial commit: AI Studio GitHub Starter"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main`,
};

const FILE_STRUCTURE = [
  { path: 'server.ts', purpose: 'Express server serving /api/status, /api/chat, and the Vite app.' },
  { path: 'server/gemini.ts', purpose: 'Server-side Gemini SDK helper reading process.env.GEMINI_API_KEY.' },
  { path: 'src/App.tsx', purpose: 'Main workspace state connecting navigation, chat, and setup views.' },
  { path: 'src/components/ChatView.tsx', purpose: 'Accessible chat history, starter prompts, loading, and error states.' },
  { path: 'src/components/SetupGuideView.tsx', purpose: 'Environment instructions, file map, and GitHub publishing guide.' },
  { path: 'src/lib/api.ts', purpose: 'Browser fetch helpers for checking server status and streaming SSE.' },
  { path: '.env.example', purpose: 'Safe template documenting required environment variables (no secrets).' },
  { path: '.gitignore', purpose: 'Excludes node_modules, build artifacts, logs, and local .env files.' },
  { path: 'README.md', purpose: 'Complete setup, troubleshooting, and GitHub publishing documentation.' },
];

const CHECKLIST_ITEMS = [
  {
    id: 'gitignore-env',
    label: 'Confirmed .gitignore excludes .env, .env.local, and node_modules/',
  },
  {
    id: 'no-secrets',
    label: 'Verified no API keys are hardcoded in source files or committed history',
  },
  {
    id: 'status-checked',
    label: 'Tested the chat route locally with GEMINI_API_KEY set in your environment',
  },
  {
    id: 'build-passes',
    label: 'Ran npm run lint and npm run build without errors',
  },
  {
    id: 'readme-reviewed',
    label: 'Updated README.md with your repository name and deployment notes',
  },
];

interface CodeBlockProps {
  title: string;
  code: string;
}

function CodeBlock({ title, code }: CodeBlockProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-950 text-slate-100 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800">
        <span className="font-mono text-xs text-slate-400">{title}</span>
        <CopyButton
          text={code}
          label="Copy"
          copiedLabel="Copied"
          className="text-slate-300 hover:text-white hover:bg-slate-800"
        />
      </div>
      <pre className="p-4 overflow-x-auto font-mono text-[13px] leading-6">
        <code>{code}</code>
      </pre>
    </div>
  );
}

interface SetupGuideViewProps {
  serverStatus: ServerStatus;
  onRecheckStatus: () => void;
  onOpenChat: () => void;
}

export function SetupGuideView({
  serverStatus,
  onRecheckStatus,
  onOpenChat,
}: SetupGuideViewProps) {
  const [checklist, setChecklist] = useState<Record<string, boolean>>(() =>
    loadChecklistState(),
  );

  useEffect(() => {
    saveChecklistState(checklist);
  }, [checklist]);

  function toggleChecklistItem(id: string) {
    setChecklist((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  const completedCount = CHECKLIST_ITEMS.filter((item) => checklist[item.id]).length;

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="max-w-3xl mx-auto space-y-12 pb-12">
        {/* Intro */}
        <header className="space-y-3">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
            Setup &amp; GitHub Publishing Guide
          </h1>
          <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-2xl">
            This starter keeps Gemini API calls strictly on the Express server and reads your key
            from an environment variable, so the repository is safe to share publicly on GitHub.
          </p>
        </header>

        {/* Live environment summary */}
        <section
          aria-labelledby="status-heading"
          className="rounded-xl border border-slate-200 bg-white overflow-hidden"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200">
            <h2 id="status-heading" className="text-base font-semibold text-slate-900">
              Current environment
            </h2>
            <button
              type="button"
              onClick={onRecheckStatus}
              disabled={serverStatus.loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {serverStatus.loading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>Recheck status</span>
            </button>
          </div>
          <dl className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 text-sm">
            <div className="px-5 py-4 space-y-1">
              <dt className="text-xs text-slate-500">Server API key</dt>
              <dd className="flex items-center gap-2 font-medium text-slate-900">
                {serverStatus.loading ? (
                  <span>Checking...</span>
                ) : serverStatus.configured ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                    <span>GEMINI_API_KEY detected</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                    <span>{serverStatus.error ? 'Server unreachable' : 'Not configured yet'}</span>
                  </>
                )}
              </dd>
            </div>
            <div className="px-5 py-4 space-y-1">
              <dt className="text-xs text-slate-500">Configured model &amp; route</dt>
              <dd className="font-mono text-[13px] text-slate-900">
                {serverStatus.model} · POST /api/chat
              </dd>
            </div>
          </dl>
        </section>

        {/* Step 01 */}
        <section aria-labelledby="step-01" className="space-y-4">
          <h2 id="step-01" className="font-display text-2xl font-bold text-slate-900">
            01. Configure the Gemini API
          </h2>
          <p className="text-[15px] text-slate-600 leading-relaxed">
            Never hardcode API keys or pass them in client-side code. This app reads{' '}
            <code className="font-mono text-[13px] bg-slate-100 text-slate-900 rounded px-1.5 py-0.5">
              GEMINI_API_KEY
            </code>{' '}
            only on the server inside{' '}
            <code className="font-mono text-[13px] bg-slate-100 text-slate-900 rounded px-1.5 py-0.5">
              server/gemini.ts
            </code>
            .
          </p>
          <ul className="list-disc pl-5 space-y-2 text-[15px] text-slate-700 leading-relaxed">
            <li>
              <strong className="font-semibold text-slate-900">In AI Studio:</strong> Open{' '}
              <span className="font-medium text-slate-900">Settings &gt; Secrets</span> and confirm{' '}
              <code className="font-mono text-[13px] bg-slate-100 px-1.5 py-0.5 rounded">
                GEMINI_API_KEY
              </code>{' '}
              is set. AI Studio injects it automatically at runtime.
            </li>
            <li>
              <strong className="font-semibold text-slate-900">Locally on your machine:</strong>{' '}
              Copy the template file below, then replace the placeholder value inside{' '}
              <code className="font-mono text-[13px] bg-slate-100 px-1.5 py-0.5 rounded">.env</code>{' '}
              with a key from Google AI Studio.
            </li>
          </ul>
          <CodeBlock title="Terminal" code={COMMAND_BLOCKS.copyEnv} />
        </section>

        {/* Step 02 */}
        <section
          aria-labelledby="step-02"
          className="space-y-4 pt-8 border-t border-slate-200"
        >
          <h2 id="step-02" className="font-display text-2xl font-bold text-slate-900">
            02. Run locally
          </h2>
          <p className="text-[15px] text-slate-600 leading-relaxed">
            Install dependencies and start the Express server with Vite middleware. Open{' '}
            <code className="font-mono text-[13px] bg-slate-100 text-slate-900 rounded px-1.5 py-0.5">
              http://localhost:3000
            </code>{' '}
            in your browser once it starts.
          </p>
          <CodeBlock title="Start development server" code={COMMAND_BLOCKS.installAndRun} />
          <p className="text-[15px] text-slate-600 leading-relaxed">
            Before committing or deploying changes, run the type check and production build:
          </p>
          <CodeBlock title="Type check & build" code={COMMAND_BLOCKS.verifyBuild} />
        </section>

        {/* Step 03 */}
        <section
          aria-labelledby="step-03"
          className="space-y-4 pt-8 border-t border-slate-200"
        >
          <h2 id="step-03" className="font-display text-2xl font-bold text-slate-900">
            03. Project structure
          </h2>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3 whitespace-nowrap">File</th>
                  <th className="px-4 py-3">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {FILE_STRUCTURE.map((row) => (
                  <tr key={row.path} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-mono text-[13px] text-slate-900 whitespace-nowrap align-top">
                      {row.path}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{row.purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Step 04 */}
        <section
          aria-labelledby="step-04"
          className="space-y-4 pt-8 border-t border-slate-200"
        >
          <h2 id="step-04" className="font-display text-2xl font-bold text-slate-900">
            04. Publish to GitHub
          </h2>
          <p className="text-[15px] text-slate-600 leading-relaxed">
            Create an empty repository on GitHub (without initializing a second README or{' '}
            <code className="font-mono text-[13px] bg-slate-100 px-1.5 py-0.5 rounded">
              .gitignore
            </code>
            ), then run these commands from the project root. Double-check{' '}
            <code className="font-mono text-[13px] bg-slate-100 px-1.5 py-0.5 rounded">
              git status
            </code>{' '}
            to confirm your local{' '}
            <code className="font-mono text-[13px] bg-slate-100 px-1.5 py-0.5 rounded">.env</code>{' '}
            file does not appear in the staged list.
          </p>
          <CodeBlock title="Initialize & push repository" code={COMMAND_BLOCKS.gitInitAndPush} />

          {/* Interactive pre-push checklist */}
          <div className="pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">Pre-push checklist</h3>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {completedCount}/{CHECKLIST_ITEMS.length} completed
              </span>
            </div>
            <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
              {CHECKLIST_ITEMS.map((item) => {
                const checked = Boolean(checklist[item.id]);
                return (
                  <li key={item.id}>
                    <label className="flex items-start gap-3 px-4 py-3 cursor-pointer hover:bg-slate-50 transition-colors">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleChecklistItem(item.id)}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700 cursor-pointer"
                      />
                      <span
                        className={`text-sm leading-relaxed ${
                          checked ? 'text-slate-500 line-through' : 'text-slate-800'
                        }`}
                      >
                        {item.label}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="pt-4">
            <button
              type="button"
              onClick={onOpenChat}
              className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              Return to chat
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
