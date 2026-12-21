import { useState, type FormEvent } from 'react'
import { ArrowRight, CheckCircle2, Cloud, Eye, EyeOff, Lock, Mail, Moon, Sun, TrendingUp } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useTheme } from '../contexts/ThemeContext'

export function AuthScreen() {
  const { signIn, signUp } = useAuth()
  const { theme, toggleTheme } = useTheme()

  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [infoMessage, setInfoMessage] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setInfoMessage(null)

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    setSubmitting(true)
    try {
      if (mode === 'login') {
        await signIn(email, password)
      } else {
        const res = await signUp(email, password)
        if (res.needsEmailConfirm) {
          setInfoMessage(
            'Account created! Check your email inbox to confirm your address, then sign in here.'
          )
          setMode('login')
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed. Please try again.'
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main
      className="flex min-h-dvh flex-col items-center justify-center px-4 py-10"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <div className="fixed right-4 top-4">
        <button
          type="button"
          onClick={toggleTheme}
          className="btn-touch flex items-center justify-center rounded-xl border transition hover:opacity-85"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          {theme === 'dark' ? <Sun className="h-5 w-5" aria-hidden="true" /> : <Moon className="h-5 w-5" aria-hidden="true" />}
        </button>
      </div>

      <div className="w-full max-w-md space-y-6">
        {/* Brand header */}
        <header className="text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border shadow-sm"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <img src="/icon.svg" alt="" className="h-10 w-10 rounded-lg" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">IronLog</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
            Your simple daily record for workouts, food, sleep, and weight
          </p>
        </header>

        {/* Auth Card */}
        <section className="surface-card p-6 sm:p-7">
          <div
            className="mb-5 grid grid-cols-2 rounded-xl border p-1"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
            role="tablist"
            aria-label="Authentication mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login')
                setError(null)
              }}
              className="min-h-[44px] rounded-lg text-sm font-semibold transition"
              style={
                mode === 'login'
                  ? { backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--text-primary)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => {
                setMode('signup')
                setError(null)
              }}
              className="min-h-[44px] rounded-lg text-sm font-semibold transition"
              style={
                mode === 'signup'
                  ? { backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--text-primary)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              Create Account
            </button>
          </div>

          {infoMessage && (
            <div
              className="mb-4 flex items-start gap-2.5 rounded-xl border p-3 text-sm"
              style={{
                backgroundColor: 'var(--accent-emerald-soft)',
                borderColor: 'var(--accent-emerald-border)',
                color: 'var(--accent-emerald-text)',
              }}
              role="status"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{infoMessage}</span>
            </div>
          )}

          {error && (
            <div
              className="mb-4 rounded-xl border px-3.5 py-2.5 text-sm"
              style={{
                backgroundColor: 'var(--accent-danger-soft)',
                borderColor: 'var(--accent-danger)',
                color: 'var(--accent-danger-text)',
              }}
              role="alert"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="auth-email" className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="min-h-[46px] w-full rounded-xl border pl-10 pr-4 text-sm transition"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="min-h-[46px] w-full rounded-xl border pl-10 pr-12 text-sm transition"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="btn-touch absolute right-0.5 top-1/2 flex -translate-y-1/2 items-center justify-center rounded-lg"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl font-semibold text-white transition active:scale-[0.99] disabled:opacity-60"
              style={{ backgroundColor: 'var(--accent-emerald)' }}
            >
              {submitting
                ? mode === 'login'
                  ? 'Signing in...'
                  : 'Creating account...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Free Account'}
              {!submitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
            </button>
          </form>
        </section>

        {/* Quiet feature assurances */}
        <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2 sm:gap-3" style={{ color: 'var(--text-muted)' }}>
          <div className="surface-card flex items-center gap-2.5 px-3.5 py-3">
            <Cloud className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
            <span>Synced securely to Supabase Cloud</span>
          </div>
          <div className="surface-card flex items-center gap-2.5 px-3.5 py-3">
            <TrendingUp className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
            <span>Double Progression Auto-Coach</span>
          </div>
        </div>
      </div>
    </main>
  )
}
