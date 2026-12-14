import type { User } from 'firebase/auth';
import {
  CalendarClock,
  Check,
  Copy,
  Flame,
  FolderKanban,
  Inbox,
  LogOut,
  Moon,
  Plus,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { sanitizeDisplayName, sanitizePhotoUrl } from '../lib/validation';
import type { ProjectAccess } from '../types/task';

export type QuickFilterMode = 'all' | 'assigned' | 'due_soon' | 'urgent';

interface SidebarProps {
  user: User;
  projects: ProjectAccess[];
  selectedProjectId: string | null;
  quickFilter: QuickFilterMode;
  isDark: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectProject: (projectId: string) => void;
  onSelectQuickFilter: (mode: QuickFilterMode) => void;
  onOpenNewProject: () => void;
  onToggleTheme: () => void;
  onSignOut: () => void;
}

const ROLE_LABELS: Record<ProjectAccess['role'], string> = {
  owner: 'Owner',
  editor: 'Editor',
  viewer: 'Viewer',
};

export function Sidebar({
  user,
  projects,
  selectedProjectId,
  quickFilter,
  isDark,
  mobileOpen,
  onCloseMobile,
  onSelectProject,
  onSelectQuickFilter,
  onOpenNewProject,
  onToggleTheme,
  onSignOut,
}: SidebarProps) {
  const [copiedId, setCopiedId] = useState(false);
  const [imgError, setImgError] = useState(false);

  const displayName = sanitizeDisplayName(user.displayName, user.email);
  const photoURL = sanitizePhotoUrl(user.photoURL);
  const initials = displayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  const quickItems: { id: QuickFilterMode; label: string; icon: typeof Inbox }[] = [
    { id: 'all', label: 'All Tasks', icon: Inbox },
    { id: 'assigned', label: 'Assigned to Me', icon: UserCheck },
    { id: 'due_soon', label: 'Due Within 7 Days', icon: CalendarClock },
    { id: 'urgent', label: 'High & Urgent', icon: Flame },
  ];

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Workspace navigation"
        className={`fixed inset-y-0 left-0 z-40 w-64 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform duration-150 ease-out lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
            Cadence
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden p-2 -mr-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          <div>
            <div className="px-2.5 mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Views
            </div>
            <nav className="space-y-1">
              {quickItems.map((item) => {
                const Icon = item.icon;
                const active = quickFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectQuickFilter(item.id);
                      onCloseMobile();
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 min-h-[40px] rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div>
            <div className="px-2.5 mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Projects
              </span>
              <button
                type="button"
                onClick={() => {
                  onOpenNewProject();
                  onCloseMobile();
                }}
                aria-label="Create new project"
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                New
              </button>
            </div>

            {projects.length === 0 ? (
              <div className="px-2.5 py-3 text-xs text-slate-500 dark:text-slate-400">
                No projects yet. Create one to begin tracking tasks.
              </div>
            ) : (
              <div className="space-y-1">
                {projects.map((proj) => {
                  const active = proj.projectId === selectedProjectId;
                  return (
                    <button
                      key={proj.projectId}
                      type="button"
                      onClick={() => {
                        onSelectProject(proj.projectId);
                        onCloseMobile();
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 min-h-[40px] rounded-lg text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100 font-semibold'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/70 dark:hover:bg-slate-800/50 font-medium'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <FolderKanban className="w-4 h-4 shrink-0 text-slate-400 dark:text-slate-500" />
                        <span className="text-sm truncate">{proj.projectName}</span>
                      </span>
                      <span className="text-xs font-normal text-slate-500 dark:text-slate-400 shrink-0">
                        {ROLE_LABELS[proj.role]}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center gap-2.5 px-1.5">
            {photoURL && !imgError ? (
              <img
                src={photoURL}
                alt={displayName}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                {displayName}
              </div>
              <button
                type="button"
                onClick={handleCopyUid}
                title="Copy your User ID to share with teammates"
                className="inline-flex items-center gap-1 text-xs font-mono text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
              >
                {copiedId ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    <span>ID Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span className="truncate max-w-[130px]">ID: {user.uid.slice(0, 10)}...</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleTheme}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {isDark ? 'Light' : 'Dark'}
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
