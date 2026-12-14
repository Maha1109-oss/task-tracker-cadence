import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { FIREBASE_CONSOLE_UPGRADE_URL, type FirestoreErrorInfo } from '../lib/firebase';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  firestoreInfo: FirestoreErrorInfo | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      firestoreInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let firestoreInfo: FirestoreErrorInfo | null = null;
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string' && 'operationType' in parsed) {
        firestoreInfo = parsed as FirestoreErrorInfo;
      }
    } catch {
      // Standard non-JSON error
    }

    return {
      hasError: true,
      message: firestoreInfo ? firestoreInfo.error : error.message || 'An unexpected error occurred.',
      firestoreInfo,
    };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isQuotaError =
      this.state.message.includes('Quota exceeded') ||
      this.state.message.includes('Free daily');

    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {isQuotaError ? 'Daily Firestore Quota Reached' : 'Workspace Sync Error'}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {isQuotaError
                  ? 'Free-tier daily Firestore limits reset at midnight Pacific time.'
                  : this.state.message}
              </p>

              {isQuotaError && (
                <a
                  href={FIREBASE_CONSOLE_UPGRADE_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block mt-3 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  View database quota in Firebase Console
                </a>
              )}

              {this.state.firestoreInfo && (
                <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-500 dark:text-slate-400 space-y-1">
                  <div>Operation: {this.state.firestoreInfo.operationType}</div>
                  {this.state.firestoreInfo.path && (
                    <div className="truncate">Path: {this.state.firestoreInfo.path}</div>
                  )}
                </div>
              )}

              <div className="mt-5 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  Reload Workspace
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
}
