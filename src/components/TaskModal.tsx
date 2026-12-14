import { Archive, Lock, Trash2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { BLUEPRINT_LIMITS, sanitizeTags } from '../lib/validation';
import type {
  MemberRole,
  ProjectMember,
  TaskFormValues,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from '../types/task';

interface TaskModalProps {
  open: boolean;
  task: TaskItem | null;
  currentUid: string;
  userRole: MemberRole;
  members: ProjectMember[];
  onClose: () => void;
  onSave: (values: TaskFormValues, existingTask: TaskItem | null, isViewerSelfUpdate: boolean) => Promise<void>;
  onDelete: (taskId: string) => Promise<void>;
}

const STATUS_OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'review', label: 'In Review' },
  { value: 'completed', label: 'Completed' },
  { value: 'archived', label: 'Archived (Locked)' },
];

const PRIORITY_OPTIONS: { value: TaskPriority; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

export function TaskModal({
  open,
  task,
  currentUid,
  userRole,
  members,
  onClose,
  onSave,
  onDelete,
}: TaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (task) {
      setTitle(task.title);
      setDescription(task.description);
      setStatus(task.status);
      setPriority(task.priority);
      setDueDate(task.dueDate);
      setAssigneeId(task.assigneeId);
      setTagsText(task.tags.join(', '));
    } else {
      setTitle('');
      setDescription('');
      setStatus('todo');
      setPriority('medium');
      setDueDate('');
      setAssigneeId('');
      setTagsText('');
    }
    setConfirmDelete(false);
    setError(null);
  }, [open, task]);

  if (!open) return null;

  const isEditing = Boolean(task);
  const isArchived = task?.status === 'archived';
  const isOwnerOrEditor = userRole === 'owner' || userRole === 'editor';
  const isAssignedViewer =
    userRole === 'viewer' && Boolean(task) && task?.assigneeId === currentUid;

  const canFullEdit = !isArchived && isOwnerOrEditor;
  const canStatusOnly = !isArchived && isAssignedViewer;
  const canDelete =
    Boolean(task) &&
    (userRole === 'owner' || (userRole === 'editor' && task?.creatorId === currentUid));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!canFullEdit && !canStatusOnly) {
      onClose();
      return;
    }

    if (canFullEdit && !title.trim()) {
      setError('Please enter a task title.');
      return;
    }

    const parsedTags = sanitizeTags(
      tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    );

    setSaving(true);
    try {
      await onSave(
        {
          title: title.trim(),
          description: description.trim(),
          status,
          priority,
          dueDate: dueDate.trim(),
          tags: parsedTags,
          assigneeId: assigneeId.trim(),
        },
        task,
        canStatusOnly && !canFullEdit
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save task.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!task) return;
    setSaving(true);
    setError(null);
    try {
      await onDelete(task.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete task.');
    } finally {
      setSaving(false);
    }
  };

  const availableStatusOptions = canStatusOnly && !canFullEdit
    ? STATUS_OPTIONS.filter((opt) => opt.value !== 'archived')
    : STATUS_OPTIONS;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
    >
      <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="task-modal-title"
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 truncate"
            >
              {isEditing ? 'Task Details' : 'Create Task'}
            </h2>
            {task && (
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                {task.id}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close task dialog"
            className="p-2 -mr-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {isArchived && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-300">
              <Archive className="w-4 h-4 shrink-0 mt-0.5" />
              <span>This task is archived and permanently locked against further edits.</span>
            </div>
          )}

          {!isArchived && userRole === 'viewer' && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-300">
              <Lock className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {isAssignedViewer
                  ? 'You have Viewer access and are assigned to this task — you can update its status.'
                  : 'You have read-only Viewer access in this project.'}
              </span>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="task-title" className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Title
              </label>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {title.length}/{BLUEPRINT_LIMITS.TASK_TITLE_MAX}
              </span>
            </div>
            <input
              id="task-title"
              type="text"
              value={title}
              disabled={!canFullEdit || saving}
              maxLength={BLUEPRINT_LIMITS.TASK_TITLE_MAX}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Summarize what needs to be completed"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 disabled:opacity-60"
              required
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="task-desc" className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Description
              </label>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {description.length}/{BLUEPRINT_LIMITS.TASK_DESC_MAX}
              </span>
            </div>
            <textarea
              id="task-desc"
              rows={4}
              value={description}
              disabled={!canFullEdit || saving}
              maxLength={BLUEPRINT_LIMITS.TASK_DESC_MAX}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add context, links, or acceptance criteria"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 disabled:opacity-60 resize-y"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="task-status" className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5">
                Status
              </label>
              <select
                id="task-status"
                value={status}
                disabled={(!canFullEdit && !canStatusOnly) || saving}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 disabled:opacity-60"
              >
                {availableStatusOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-priority" className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5">
                Priority
              </label>
              <select
                id="task-priority"
                value={priority}
                disabled={!canFullEdit || saving}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 disabled:opacity-60"
              >
                {PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-due" className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5">
                Due Date
              </label>
              <input
                id="task-due"
                type="date"
                value={dueDate}
                disabled={!canFullEdit || saving}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 disabled:opacity-60"
              />
            </div>

            <div>
              <label htmlFor="task-assignee" className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5">
                Assignee
              </label>
              <select
                id="task-assignee"
                value={assigneeId}
                disabled={!canFullEdit || saving}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 disabled:opacity-60"
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.displayName} ({m.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="task-tags" className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5">
              Labels (comma-separated, up to 5)
            </label>
            <input
              id="task-tags"
              type="text"
              value={tagsText}
              disabled={!canFullEdit || saving}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="frontend, release, qa"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 disabled:opacity-60"
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              {canDelete && (
                confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleDelete}
                      className="px-3 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors whitespace-nowrap cursor-pointer min-h-[40px]"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setConfirmDelete(false)}
                      className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer min-h-[40px]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors cursor-pointer min-h-[40px]"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete Task
                  </button>
                )
              )}
            </div>

            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer min-h-[40px]"
              >
                {canFullEdit || canStatusOnly ? 'Cancel' : 'Close'}
              </button>
              {(canFullEdit || canStatusOnly) && (
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer min-h-[40px]"
                >
                  {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Task'}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
