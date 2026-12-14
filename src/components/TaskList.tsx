import type { MemberRole, ProjectMember, TaskItem, TaskStatus } from '../types/task';
import { isTaskOverdue, PRIORITY_META, STATUS_META } from './taskMeta';

interface TaskListProps {
  tasks: TaskItem[];
  members: ProjectMember[];
  currentUid: string;
  userRole: MemberRole;
  onSelectTask: (task: TaskItem) => void;
  onQuickStatusChange: (task: TaskItem, nextStatus: TaskStatus, isViewerSelfUpdate: boolean) => void;
}

const ALL_STATUSES: TaskStatus[] = ['todo', 'in_progress', 'review', 'completed', 'archived'];
const VIEWER_STATUSES: TaskStatus[] = ['todo', 'in_progress', 'review', 'completed'];

export function TaskList({
  tasks,
  members,
  currentUid,
  userRole,
  onSelectTask,
  onQuickStatusChange,
}: TaskListProps) {
  const memberMap = new Map(members.map((m) => [m.uid, m]));

  return (
    <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
              <th className="py-3 pl-5 pr-3 font-medium">Task</th>
              <th className="py-3 px-3 font-medium whitespace-nowrap">Status</th>
              <th className="py-3 px-3 font-medium whitespace-nowrap">Priority</th>
              <th className="py-3 px-3 font-medium whitespace-nowrap">Assignee</th>
              <th className="py-3 pl-3 pr-5 font-medium text-right whitespace-nowrap">Due Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {tasks.map((task) => {
              const statusMeta = STATUS_META[task.status];
              const priorityMeta = PRIORITY_META[task.priority];
              const StatusIcon = statusMeta.icon;
              const PriorityIcon = priorityMeta.icon;
              const assignee = task.assigneeId ? memberMap.get(task.assigneeId) : null;
              const overdue = isTaskOverdue(task.dueDate, task.status);

              const isArchived = task.status === 'archived';
              const isOwnerOrEditor = userRole === 'owner' || userRole === 'editor';
              const isAssignedViewer = userRole === 'viewer' && task.assigneeId === currentUid;
              const canChangeStatus = !isArchived && (isOwnerOrEditor || isAssignedViewer);
              const statusChoices = isOwnerOrEditor ? ALL_STATUSES : VIEWER_STATUSES;

              return (
                <tr
                  key={task.id}
                  onClick={() => onSelectTask(task)}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                >
                  <td className="py-3 pl-5 pr-3 max-w-md">
                    <div className="flex items-start gap-2.5">
                      <StatusIcon className={`w-4 h-4 mt-0.5 shrink-0 ${statusMeta.colorClass}`} />
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-medium truncate ${
                            task.status === 'completed' || task.status === 'archived'
                              ? 'text-slate-500 dark:text-slate-400 line-through'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </div>
                        {task.tags.length > 0 && (
                          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                            {task.tags.map((tag, idx) => (
                              <span key={tag} className="inline-flex items-center gap-1.5">
                                {idx > 0 && <span aria-hidden="true">·</span>}
                                <span>{tag}</span>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>

                  <td className="py-3 px-3 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    {canChangeStatus ? (
                      <select
                        aria-label={`Status for ${task.title}`}
                        value={task.status}
                        onChange={(e) =>
                          onQuickStatusChange(
                            task,
                            e.target.value as TaskStatus,
                            !isOwnerOrEditor && isAssignedViewer
                          )
                        }
                        className={`text-xs font-medium bg-transparent border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-600/30 ${statusMeta.colorClass} cursor-pointer`}
                      >
                        {statusChoices.map((s) => (
                          <option key={s} value={s} className="text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900">
                            {STATUS_META[s].label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className={`text-xs font-medium ${statusMeta.colorClass}`}>
                        {statusMeta.label}
                      </span>
                    )}
                  </td>

                  <td className="py-3 px-3 whitespace-nowrap">
                    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${priorityMeta.colorClass}`}>
                      <PriorityIcon className="w-3.5 h-3.5 shrink-0" />
                      {priorityMeta.label}
                    </span>
                  </td>

                  <td className="py-3 px-3 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300">
                    {assignee ? assignee.displayName : 'Unassigned'}
                  </td>

                  <td className="py-3 pl-3 pr-5 whitespace-nowrap text-right text-xs font-mono tabular-nums">
                    {task.dueDate ? (
                      <span className={overdue ? 'text-red-600 dark:text-red-400 font-semibold' : 'text-slate-600 dark:text-slate-400'}>
                        {task.dueDate}
                        {overdue ? ' · Overdue' : ''}
                      </span>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-600">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Stacked List */}
      <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
        {tasks.map((task) => {
          const statusMeta = STATUS_META[task.status];
          const priorityMeta = PRIORITY_META[task.priority];
          const StatusIcon = statusMeta.icon;
          const assignee = task.assigneeId ? memberMap.get(task.assigneeId) : null;
          const overdue = isTaskOverdue(task.dueDate, task.status);

          return (
            <button
              key={task.id}
              type="button"
              onClick={() => onSelectTask(task)}
              className="w-full text-left px-4 py-3.5 min-h-[44px] hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-2.5">
                <StatusIcon className={`w-4 h-4 mt-0.5 shrink-0 ${statusMeta.colorClass}`} />
                <div className="min-w-0 flex-1">
                  <div
                    className={`text-sm font-medium ${
                      task.status === 'completed' || task.status === 'archived'
                        ? 'text-slate-500 dark:text-slate-400 line-through'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {task.title}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className={statusMeta.colorClass}>{statusMeta.label}</span>
                    <span aria-hidden="true">·</span>
                    <span className={priorityMeta.colorClass}>{priorityMeta.label}</span>
                    {assignee && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{assignee.displayName}</span>
                      </>
                    )}
                    {task.dueDate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className={`font-mono tabular-nums ${overdue ? 'text-red-600 dark:text-red-400 font-semibold' : ''}`}>
                          {task.dueDate}{overdue ? ' (Overdue)' : ''}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
