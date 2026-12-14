'use client';

import * as React from 'react';
import { Lock, Github, Sparkles, AlertCircle, ArrowLeft, KeyRound } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

interface AdminLoginViewProps {
  authConfigured: boolean;
  passphraseEnabled: boolean;
  oauthEnabled: boolean;
  allowedOwner: string;
  initialError?: string | null;
}

const ERROR_MESSAGES: Record<string, string> = {
  oauth_not_configured: 'GitHub OAuth is not configured on this server.',
  oauth_state_invalid: 'OAuth session check expired. Please try signing in again.',
  oauth_state_mismatch: 'OAuth security verification failed. Please retry.',
  oauth_token_exchange_failed: 'Failed to exchange GitHub OAuth authorization code.',
  oauth_token_missing: 'GitHub did not return a valid OAuth access token.',
  oauth_user_fetch_failed: 'Could not verify your GitHub account identity.',
  forbidden_owner: 'Access denied: only the portfolio owner can enter this studio.',
};

export function AdminLoginView({
  authConfigured,
  passphraseEnabled,
  oauthEnabled,
  allowedOwner,
  initialError,
}: AdminLoginViewProps) {
  const [passphrase, setPassphrase] = React.useState('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(
    initialError ? ERROR_MESSAGES[initialError] || initialError : null
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passphrase.trim() || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passphrase }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Authentication failed.');
        return;
      }

      window.location.href = '/admin';
    } catch {
      setError('Network error while authenticating. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center px-4 py-12 relative">
      <div className="w-full max-w-lg space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-muted hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Portfolio</span>
          </Link>
          <span className="text-xs font-mono text-muted px-3 py-1 rounded-full bg-surface-1 border border-white/[0.08]">
            Owner Only · @{allowedOwner}
          </span>
        </div>

        <Card className="p-7 sm:p-9 border-white/[0.09] bg-[#0e1118]/95 shadow-2xl space-y-6">
          <div className="space-y-2.5 text-center">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-accent/15 border border-accent/35 flex items-center justify-center text-accent-light">
              <Lock className="h-5 w-5" />
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-mono text-accent-light uppercase tracking-wider">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Git-Backed Content Studio</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              Owner Studio Access
            </h1>
            <p className="text-sm text-muted leading-relaxed">
              Sign in to preview live sections, edit portfolio markdown safely, and publish verified updates to GitHub.
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-300 flex items-start gap-2.5">
              <AlertCircle className="h-4.5 w-4.5 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {!authConfigured ? (
            <div className="p-5 rounded-xl bg-surface-2 border border-border space-y-2 text-sm text-muted">
              <p className="font-semibold text-foreground">Studio Authentication Not Configured</p>
              <p className="leading-relaxed">
                Set <code className="text-accent-light font-mono">ADMIN_PASSWORD</code> and{' '}
                <code className="text-accent-light font-mono">ADMIN_SESSION_SECRET</code> (and/or{' '}
                <code className="text-accent-light font-mono">GITHUB_OAUTH_CLIENT_ID</code> /{' '}
                <code className="text-accent-light font-mono">GITHUB_OAUTH_CLIENT_SECRET</code>) in your
                environment variables to unlock <code className="font-mono">/admin</code>.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {oauthEnabled && (
                <a href="/api/admin/auth/github" className="block">
                  <Button variant="primary" size="lg" className="w-full h-11 gap-2 text-sm font-semibold">
                    <Github className="h-4.5 w-4.5" />
                    <span>Sign in with GitHub (@{allowedOwner})</span>
                  </Button>
                </a>
              )}

              {oauthEnabled && passphraseEnabled && (
                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-border" />
                  <span className="flex-shrink mx-3 text-xs font-mono uppercase text-muted">
                    or owner passphrase
                  </span>
                  <div className="flex-grow border-t border-border" />
                </div>
              )}

              {passphraseEnabled && (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="admin-passphrase"
                      className="text-xs font-mono uppercase tracking-wider text-muted block"
                    >
                      Owner Passphrase
                    </label>
                    <div className="relative">
                      <KeyRound className="h-4 w-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="admin-passphrase"
                        type="password"
                        value={passphrase}
                        onChange={(e) => setPassphrase(e.target.value)}
                        placeholder="Enter owner passphrase"
                        autoComplete="current-password"
                        required
                        className="w-full h-11 pl-10 pr-4 rounded-xl bg-surface-2 border border-white/[0.1] text-base text-foreground placeholder:text-muted/50 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    variant="accent"
                    size="lg"
                    disabled={isSubmitting || !passphrase.trim()}
                    className="w-full h-11 text-sm font-semibold"
                  >
                    {isSubmitting ? 'Verifying Credentials...' : 'Unlock Studio'}
                  </Button>
                </form>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
