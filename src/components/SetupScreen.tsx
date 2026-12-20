import { CloudOff, Copy, Database, ExternalLink, Terminal } from 'lucide-react'
import { useState } from 'react'

export function SetupScreen() {
  const [copied, setCopied] = useState(false)
  const snippet = `VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co\nVITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY`

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(snippet)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <main
      className="flex min-h-screen items-center justify-center p-4 sm:p-6"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <section className="surface-card w-full max-w-xl p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-2xl border"
            style={{
              backgroundColor: 'var(--accent-amber-soft)',
              borderColor: 'var(--accent-amber-border)',
              color: 'var(--accent-amber)',
            }}
          >
            <CloudOff className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Connect Your Cloud Database</h1>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              IronLog stores all workouts securely in Supabase (PostgreSQL).
            </p>
          </div>
        </div>

        <p className="mt-5 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Supabase environment variables were not detected yet. Follow these 3 quick steps to connect your free cloud database — takes about 2 minutes:
        </p>

        <ol className="mt-5 space-y-4 text-sm">
          <li className="flex gap-3">
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums"
              style={{ backgroundColor: 'var(--accent-emerald-soft)', color: 'var(--accent-emerald-text)' }}
            >
              1
            </span>
            <div>
              <p className="font-semibold">Create a Supabase project &amp; run the schema</p>
              <p className="mt-1 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Open{' '}
                <a
                  href="https://supabase.com/dashboard"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 underline"
                  style={{ color: 'var(--accent-emerald-text)' }}
                >
                  Supabase Dashboard <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                , go to <strong>SQL Editor → New query</strong>, paste the contents of{' '}
                <code className="rounded px-1.5 py-0.5 text-xs" style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
                  supabase/schema.sql
                </code>
                , and click <strong>Run</strong>.
              </p>
            </div>
          </li>

          <li className="flex gap-3">
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums"
              style={{ backgroundColor: 'var(--accent-emerald-soft)', color: 'var(--accent-emerald-text)' }}
            >
              2
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">Add your API keys to <code className="text-xs">.env</code> (or Netlify)</p>
              <p className="mt-1 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Copy these two values from <strong>Project Settings → API Keys</strong> in Supabase:
              </p>
              <div
                className="relative mt-2.5 overflow-x-auto rounded-xl border p-3 font-mono text-xs"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <pre className="pr-10 leading-relaxed">{snippet}</pre>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="btn-touch absolute right-1 top-1 flex items-center justify-center rounded-lg p-2 transition hover:opacity-80"
                  style={{ color: 'var(--text-secondary)' }}
                  aria-label="Copy environment variable template"
                >
                  <Copy className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              {copied && (
                <p className="mt-1.5 text-xs font-medium" style={{ color: 'var(--accent-emerald-text)' }}>
                  Copied to clipboard!
                </p>
              )}
            </div>
          </li>

          <li className="flex gap-3">
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums"
              style={{ backgroundColor: 'var(--accent-emerald-soft)', color: 'var(--accent-emerald-text)' }}
            >
              3
            </span>
            <div>
              <p className="font-semibold">Restart the app (or redeploy on Netlify)</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
                Local: save <code className="rounded px-1 py-0.5" style={{ backgroundColor: 'var(--bg-surface-muted)' }}>.env</code> and restart <code className="rounded px-1 py-0.5" style={{ backgroundColor: 'var(--bg-surface-muted)' }}>npm run dev</code>.
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                <Database className="h-3.5 w-3.5" aria-hidden="true" />
                Netlify: Site configuration → Environment variables → Redeploy.
              </p>
            </div>
          </li>
        </ol>
      </section>
    </main>
  )
}
