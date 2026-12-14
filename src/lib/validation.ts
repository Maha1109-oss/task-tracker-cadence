import type { TaskFormValues, TaskPriority, TaskStatus } from '../types/task';

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const ASSIGNEE_PATTERN = /^[a-zA-Z0-9_-]*$/;
export const DUE_DATE_PATTERN = /^(\d{4}-\d{2}-\d{2})?$/;

export const BLUEPRINT_LIMITS = {
  ID_MAX: 128,
  EMAIL_MAX: 254,
  DISPLAY_NAME_MAX: 80,
  PHOTO_URL_MAX: 500,
  PROJECT_NAME_MAX: 80,
  PROJECT_DESC_MAX: 400,
  TASK_TITLE_MAX: 140,
  TASK_DESC_MAX: 2000,
  DUE_DATE_MAX: 32,
  TAG_MAX_COUNT: 5,
  TAG_MAX_LENGTH: 32,
} as const;

export const VALID_TASK_STATUSES: TaskStatus[] = [
  'todo',
  'in_progress',
  'review',
  'completed',
  'archived',
];

export const VALID_TASK_PRIORITIES: TaskPriority[] = [
  'low',
  'medium',
  'high',
  'urgent',
];

export function generateEntityId(prefix: string): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'id';
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  return `${safePrefix}_${randomPart}`.slice(0, BLUEPRINT_LIMITS.ID_MAX);
}

export function sanitizeDisplayName(name: string | null | undefined, email: string | null | undefined): string {
  const fallback = email ? email.split('@')[0] : 'Team Member';
  const raw = (name || fallback || 'Team Member').trim();
  return (raw || 'Team Member').slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
}

export function sanitizePhotoUrl(url: string | null | undefined): string {
  if (!url) return '';
  const trimmed = url.trim();
  return trimmed.length <= BLUEPRINT_LIMITS.PHOTO_URL_MAX ? trimmed : '';
}

export function sanitizeProjectPayload(name: string, description: string): {
  name: string;
  description: string;
  error?: string;
} {
  const cleanName = name.trim().slice(0, BLUEPRINT_LIMITS.PROJECT_NAME_MAX);
  const cleanDesc = description.trim().slice(0, BLUEPRINT_LIMITS.PROJECT_DESC_MAX);
  if (!cleanName) {
    return { name: '', description: cleanDesc, error: 'Project name is required.' };
  }
  return { name: cleanName, description: cleanDesc };
}

export function sanitizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const tag of tags) {
    const t = tag.trim().slice(0, BLUEPRINT_LIMITS.TAG_MAX_LENGTH);
    if (t && !seen.has(t.toLowerCase())) {
      seen.add(t.toLowerCase());
      cleaned.push(t);
    }
    if (cleaned.length >= BLUEPRINT_LIMITS.TAG_MAX_COUNT) break;
  }
  return cleaned;
}

export function sanitizeTaskInput(input: TaskFormValues): {
  data: TaskFormValues;
  error?: string;
} {
  const title = input.title.trim().slice(0, BLUEPRINT_LIMITS.TASK_TITLE_MAX);
  if (!title) {
    return { data: input, error: 'Task title is required.' };
  }

  const description = input.description.trim().slice(0, BLUEPRINT_LIMITS.TASK_DESC_MAX);
  const status: TaskStatus = VALID_TASK_STATUSES.includes(input.status) ? input.status : 'todo';
  const priority: TaskPriority = VALID_TASK_PRIORITIES.includes(input.priority) ? input.priority : 'medium';

  const rawDate = input.dueDate.trim().slice(0, BLUEPRINT_LIMITS.DUE_DATE_MAX);
  const dueDate = DUE_DATE_PATTERN.test(rawDate) ? rawDate : '';

  const rawAssignee = input.assigneeId.trim().slice(0, BLUEPRINT_LIMITS.ID_MAX);
  const assigneeId = ASSIGNEE_PATTERN.test(rawAssignee) ? rawAssignee : '';

  const tags = sanitizeTags(input.tags);

  return {
    data: {
      title,
      description,
      status,
      priority,
      dueDate,
      tags,
      assigneeId,
    },
  };
}
