import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Circle,
  Clock,
  Eye,
  Minus,
} from 'lucide-react';
import type { TaskPriority, TaskStatus } from '../types/task';

export const STATUS_META: Record<
  TaskStatus,
  { label: string; colorClass: string; icon: typeof Circle }
> = {
  todo: {
    label: 'To Do',
    colorClass: 'text-slate-600 dark:text-slate-400',
    icon: Circle,
  },
  in_progress: {
    label: 'In Progress',
    colorClass: 'text-blue-600 dark:text-blue-400',
    icon: Clock,
  },
  review: {
    label: 'In Review',
    colorClass: 'text-amber-600 dark:text-amber-400',
    icon: Eye,
  },
  completed: {
    label: 'Completed',
    colorClass: 'text-emerald-600 dark:text-emerald-400',
    icon: CheckCircle2,
  },
  archived: {
    label: 'Archived',
    colorClass: 'text-slate-400 dark:text-slate-500',
    icon: Archive,
  },
};

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; colorClass: string; icon: typeof Minus }
> = {
  low: {
    label: 'Low',
    colorClass: 'text-slate-500 dark:text-slate-400',
    icon: ArrowDown,
  },
  medium: {
    label: 'Medium',
    colorClass: 'text-blue-600 dark:text-blue-400',
    icon: Minus,
  },
  high: {
    label: 'High',
    colorClass: 'text-amber-600 dark:text-amber-400',
    icon: ArrowUp,
  },
  urgent: {
    label: 'Urgent',
    colorClass: 'text-red-600 dark:text-red-400',
    icon: AlertTriangle,
  },
};

export function isTaskOverdue(dueDate: string, status: TaskStatus): boolean {
  if (!dueDate || status === 'completed' || status === 'archived') return false;
  const todayStr = new Date().toISOString().slice(0, 10);
  return dueDate < todayStr;
}
