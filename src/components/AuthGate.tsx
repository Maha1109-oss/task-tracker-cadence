import { CheckCircle2, Layers, ShieldCheck, Users } from 'lucide-react';
import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';

export function AuthGate() {
  const [signingIn, setSigningIn] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setErrorMessage(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to sign in with Google.';
      if (msg.includes('popup-closed-by-user')) {
        setErrorMessage('Sign-in popup was closed before completing authentication.');
      } else {
        setErrorMessage(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="w-full border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
            Cadence
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
            <a href="#features" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#permissions" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
              Permissions
            </a>
            <a href="#sync" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
              Real-Time Sync
            </a>
          </nav>
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={signingIn}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {signingIn ? 'Signing in...' : 'Sign In'}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-6 space-y-6">
          <p className="text-sm font-medium text-blue-600 dark:text-blue-400">
            Task Management Workspace
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.12] [text-wrap:balance]">
            Plan, assign, and track team work in real time.
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
            Organize project tasks across list and board views, enforce role-based access for owners, editors, and viewers, and stay synchronized across desktop and mobile devices.
          </p>

          <div className="pt-2 space-y-3">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="inline-flex items-center justify-center gap-3 px-6 py-3 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-60 transition-colors cursor-pointer min-h-[44px]"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              {signingIn ? 'Connecting with Google...' : 'Continue with Google'}
            </button>

            {errorMessage && (
              <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                {errorMessage}
              </p>
            )}
          </div>

          <div id="features" className="pt-8 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span>Full Task CRUD</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Create, edit, prioritize, tag, and archive tasks across list and board views.
              </p>
            </div>
            <div id="permissions" className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span>Role Permissions</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Owner, Editor, and Viewer access levels enforced directly in database rules.
              </p>
            </div>
            <div id="sync" className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Users className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span>Live Collaboration</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Instant state updates across active team sessions without manual refreshes.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Workspaces / Q4 Engineering Release
              </span>
              <span className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                4 Active Tasks
              </span>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {[
                {
                  title: 'Implement role-based task authorization',
                  meta: 'High · Security · Due Dec 18',
                  status: 'In Progress',
                  tone: 'text-blue-600 dark:text-blue-400',
                },
                {
                  title: 'Ship responsive mobile navigation drawer',
                  meta: 'Medium · Frontend · Due Dec 20',
                  status: 'In Review',
                  tone: 'text-amber-600 dark:text-amber-400',
                },
                {
                  title: 'Connect real-time Firestore task listeners',
                  meta: 'Urgent · Backend · Due Dec 16',
                  status: 'Completed',
                  tone: 'text-emerald-600 dark:text-emerald-400',
                },
                {
                  title: 'Document REST and Firestore data contracts',
                  meta: 'Low · Docs · Due Dec 22',
                  status: 'To Do',
                  tone: 'text-slate-500 dark:text-slate-400',
                },
              ].map((row) => (
                <div key={row.title} className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className={`w-4 h-4 shrink-0 ${row.tone}`} />
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {row.title}
                      </p>
                    </div>
                    <p className="mt-1 pl-6 text-xs text-slate-500 dark:text-slate-400 truncate">
                      {row.meta}
                    </p>
                  </div>
                  <span className={`text-xs font-medium whitespace-nowrap shrink-0 ${row.tone}`}>
                    {row.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
