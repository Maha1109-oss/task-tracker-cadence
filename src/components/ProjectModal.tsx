import { Shield, Trash2, UserMinus, UserPlus, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { BLUEPRINT_LIMITS } from '../lib/validation';
import type { MemberRole, Project, ProjectMember } from '../types/task';

interface ProjectModalProps {
  open: boolean;
  mode: 'create' | 'manage';
  initialTab?: 'settings' | 'team';
  project: Project | null;
  members: ProjectMember[];
  currentUid: string;
  userRole: MemberRole;
  onClose: () => void;
  onCreateProject: (name: string, description: string) => Promise<void>;
  onUpdateProject: (name: string, description: string) => Promise<void>;
  onDeleteProject: () => Promise<void>;
  onAddMember: (targetUid: string, role: MemberRole) => Promise<{ ok: boolean; message?: string }>;
  onChangeMemberRole: (member: ProjectMember, role: MemberRole) => Promise<void>;
  onRemoveMember: (targetUid: string) => Promise<void>;
}

export function ProjectModal({
  open,
  mode,
  initialTab = 'settings',
  project,
  members,
  currentUid,
  userRole,
  onClose,
  onCreateProject,
  onUpdateProject,
  onDeleteProject,
  onAddMember,
  onChangeMemberRole,
  onRemoveMember,
}: ProjectModalProps) {
  const [tab, setTab] = useState<'settings' | 'team'>(initialTab);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [inviteUid, setInviteUid] = useState('');
  const [inviteRole, setInviteRole] = useState<MemberRole>('editor');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setError(null);
    setFeedback(null);
    setConfirmDelete(false);
    setInviteUid('');
    setInviteRole('editor');
    if (mode === 'manage' && project) {
      setName(project.name);
      setDescription(project.description);
    } else {
      setName('');
      setDescription('');
    }
  }, [open, mode, project, initialTab]);

  if (!open) return null;

  const isOwner = userRole === 'owner';

  const handleSaveProject = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Project name is required.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'create') {
        await onCreateProject(name.trim(), description.trim());
      } else {
        await onUpdateProject(name.trim(), description.trim());
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save project.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProject = async () => {
    setBusy(true);
    setError(null);
    try {
      await onDeleteProject();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete project.');
    } finally {
      setBusy(false);
    }
  };

  const handleInviteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    if (!inviteUid.trim()) {
      setError('Enter a collaborator User ID.');
      return;
    }

    setBusy(true);
    try {
      const result = await onAddMember(inviteUid.trim(), inviteRole);
      if (!result.ok) {
        setError(result.message || 'Could not add team member.');
      } else {
        setInviteUid('');
        setFeedback('Collaborator added to project.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add team member.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
    >
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <h2
            id="project-modal-title"
            className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            {mode === 'create' ? 'Create Project' : project?.name || 'Project Settings'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close project dialog"
            className="p-2 -mr-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {mode === 'manage' && (
          <div className="px-6 pt-4">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setTab('settings');
                  setError(null);
                  setFeedback(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'settings'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                General
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('team');
                  setError(null);
                  setFeedback(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'team'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Team & Permissions ({members.length})
              </button>
            </div>
          </div>
        )}

        {(mode === 'create' || tab === 'settings') && (
          <form onSubmit={handleSaveProject} className="p-6 space-y-5">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="project-name" className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  Project Name
                </label>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {name.length}/{BLUEPRINT_LIMITS.PROJECT_NAME_MAX}
                </span>
              </div>
              <input
                id="project-name"
                type="text"
                value={name}
                disabled={(mode === 'manage' && !isOwner) || busy}
                maxLength={BLUEPRINT_LIMITS.PROJECT_NAME_MAX}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Q1 Product Launch"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 disabled:opacity-60"
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="project-desc" className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  Description
                </label>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {description.length}/{BLUEPRINT_LIMITS.PROJECT_DESC_MAX}
                </span>
              </div>
              <textarea
                id="project-desc"
                rows={3}
                value={description}
                disabled={(mode === 'manage' && !isOwner) || busy}
                maxLength={BLUEPRINT_LIMITS.PROJECT_DESC_MAX}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Scope, goals, or team context"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 disabled:opacity-60 resize-y"
              />
            </div>

            {error && (
              <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                {error}
              </p>
            )}

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                {mode === 'manage' && isOwner && (
                  confirmDelete ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleDeleteProject}
                        className="px-3 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors cursor-pointer min-h-[40px]"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmDelete(false)}
                        className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer min-h-[40px]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors cursor-pointer min-h-[40px]"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete Project
                    </button>
                  )
                )}
              </div>

              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={busy}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer min-h-[40px]"
                >
                  {mode === 'create' || isOwner ? 'Cancel' : 'Close'}
                </button>
                {(mode === 'create' || isOwner) && (
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer min-h-[40px]"
                  >
                    {busy ? 'Saving...' : mode === 'create' ? 'Create Project' : 'Save Project'}
                  </button>
                )}
              </div>
            </div>
          </form>
        )}

        {mode === 'manage' && tab === 'team' && (
          <div className="p-6 space-y-6">
            <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1 leading-relaxed">
              <div className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
                <Shield className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                Role-Based Access Control
              </div>
              <p>
                Owners manage project settings and team roles. Editors create and edit tasks. Viewers have read-only access and can update status on tasks assigned to them.
              </p>
            </div>

            {isOwner && (
              <form onSubmit={handleInviteSubmit} className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <label htmlFor="invite-uid" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                  Add Collaborator by User ID
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    id="invite-uid"
                    type="text"
                    value={inviteUid}
                    disabled={busy}
                    onChange={(e) => setInviteUid(e.target.value)}
                    placeholder="Paste teammate User ID"
                    className="flex-1 px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                  />
                  <select
                    aria-label="Collaborator role"
                    value={inviteRole}
                    disabled={busy}
                    onChange={(e) => setInviteRole(e.target.value as MemberRole)}
                    className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="editor">Editor</option>
                    <option value="viewer">Viewer</option>
                  </select>
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer min-h-[40px]"
                  >
                    <UserPlus className="w-4 h-4" />
                    Add
                  </button>
                </div>
              </form>
            )}

            {error && (
              <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                {error}
              </p>
            )}
            {feedback && (
              <p className="text-sm text-emerald-600 dark:text-emerald-400">
                {feedback}
              </p>
            )}

            <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
              {members.map((member) => {
                const isProjectCreator = project?.ownerId === member.uid;
                const isSelf = member.uid === currentUid;
                return (
                  <div key={member.uid} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {member.displayName} {isSelf ? '(You)' : ''}
                      </div>
                      <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                        {member.uid}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isOwner && !isProjectCreator ? (
                        <>
                          <select
                            aria-label={`Role for ${member.displayName}`}
                            value={member.role}
                            disabled={busy}
                            onChange={(e) => onChangeMemberRole(member, e.target.value as MemberRole)}
                            className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                          >
                            <option value="owner">Owner</option>
                            <option value="editor">Editor</option>
                            <option value="viewer">Viewer</option>
                          </select>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onRemoveMember(member.uid)}
                            aria-label={`Remove ${member.displayName}`}
                            className="p-2 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                          >
                            <UserMinus className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-400 capitalize">
                          {member.role}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
