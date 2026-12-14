import type { MemberRole, ProjectMember, TaskItem, TaskStatus } from '../types/task';
import { isTaskOverdue, PRIORITY_META, STATUS_META } from './taskMeta';

interface TaskBoardProps {
  tasks: TaskItem[];
  members: ProjectMember[];
  currentUid: string;
  userRole: MemberRole;
  onSelectTask: (task: TaskItem) => void;
  onQuickStatusChange: (task: TaskItem, nextStatus: TaskStatus, isViewerSelfUpdate: boolean) => void;
}

const BOARD_COLUMNS: TaskStatus[] = ['todo', 'in_progress', 'review', 'completed'];
const ALL_STATUSES: TaskStatus[] = ['todo', 'in_progress', 'review', 'completed', 'archived'];
const VIEWER_STATUSES: TaskStatus[] = ['todo', 'in_progress', 'review', 'completed'];

export function TaskBoard({
  tasks,
  members,
  currentUid,
  userRole,
  onSelectTask,
  onQuickStatusChange,
}: TaskBoardProps) {
  const memberMap = new Map(members.map((m) => [m.uid, m]));
  const isOwnerOrEditor = userRole === 'owner' || userRole === 'editor';

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
      {BOARD_COLUMNS.map((colStatus) => {
        const colMeta = STATUS_META[colStatus];
        const ColIcon = colMeta.icon;
        const columnTasks = tasks.filter((t) => t.status === colStatus);

        return (
          <section
            key={colStatus}
            aria-label={colMeta.label}
            className="rounded-xl bg-slate-100/70 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 p-3 space-y-3"
          >
            <div className="flex items-center justify-between px-1 py-1">
              <div className="flex items-center gap-2">
                <ColIcon className={`w-4 h-4 shrink-0 ${colMeta.colorClass}`} />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {colMeta.label}
                </h3>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {columnTasks.length}
              </span>
            </div>

            {columnTasks.length === 0 ? (
              <div className="py-6 px-3 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                No tasks in {colMeta.label}
              </div>
            ) : (
              <div className="space-y-2.5">
                {columnTasks.map((task) => {
                  const priorityMeta = PRIORITY_META[task.priority];
                  const PriorityIcon = priorityMeta.icon;
                  const assignee = task.assigneeId ? memberMap.get(task.assigneeId) : null;
                  const overdue = isTaskOverdue(task.dueDate, task.status);
                  const isAssignedViewer = userRole === 'viewer' && task.assigneeId === currentUid;
                  const canMove = isOwnerOrEditor || isAssignedViewer;
                  const statusChoices = isOwnerOrEditor ? ALL_STATUSES : VIEWER_STATUSES;

                  return (
                    <article
                      key={task.id}
                      onClick={() => onSelectTask(task)}
                      className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer space-y-2.5"
                    >
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
                        {task.title}
                      </div>

                      {task.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                          {task.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className={`inline-flex items-center gap-1 font-medium ${priorityMeta.colorClass}`}>
                          <PriorityIcon className="w-3.5 h-3.5" />
                          {priorityMeta.label}
                        </span>

                        {task.dueDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className={`font-mono tabular-nums ${overdue ? 'text-red-600 dark:text-red-400 font-semibold' : ''}`}>
                              {task.dueDate}
                            </span>
                          </>
                        )}

                        {assignee && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate max-w-[120px]">{assignee.displayName}</span>
                          </>
                        )}
                      </div>

                      {canMove && (
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2" onClick={(e) => e.stopPropagation()}>
                          <span className="text-[11px] text-slate-400 dark:text-slate-500">
                            Move to
                          </span>
                          <select
                            aria-label={`Move ${task.title} to status`}
                            value={task.status}
                            onChange={(e) =>
                              onQuickStatusChange(
                                task,
                                e.target.value as TaskStatus,
                                !isOwnerOrEditor && isAssignedViewer
                              )
                            }
                            className="text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-600/30 cursor-pointer"
                          >
                            {statusChoices.map((s) => (
                              <option key={s} value={s}>
                                {STATUS_META[s].label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
