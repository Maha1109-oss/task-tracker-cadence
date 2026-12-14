/**
 * Phase 0 Security Verification Spec for Firestore Rules (Dirty Dozen Test Matrix)
 * Intended for execution with @firebase/rules-unit-testing against the Firestore Emulator.
 */

export interface DirtyDozenCase {
  id: string;
  pillar: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  actor: { uid: string; email?: string; email_verified?: boolean; role?: string };
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 'DD-01-IDENTITY-SPOOF',
    pillar: 'Validation Blueprint / Identity Integrity',
    operation: 'create',
    path: 'projects/proj_1/tasks/task_1',
    actor: { uid: 'user_b', email_verified: true, role: 'editor' },
    payload: {
      id: 'task_1',
      projectId: 'proj_1',
      title: 'Spoofed creator',
      description: '',
      status: 'todo',
      priority: 'medium',
      dueDate: '',
      tags: [],
      creatorId: 'user_a',
      assigneeId: '',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02-SHADOW-FIELD',
    pillar: 'Anti-Update-Gap / Strict Keys',
    operation: 'create',
    path: 'projects/proj_1/tasks/task_2',
    actor: { uid: 'user_a', email_verified: true, role: 'owner' },
    payload: {
      id: 'task_2',
      projectId: 'proj_1',
      title: 'Ghost field task',
      description: '',
      status: 'todo',
      priority: 'low',
      dueDate: '',
      tags: [],
      creatorId: 'user_a',
      assigneeId: '',
      isVerified: true,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03-EMAIL-SPOOF-ADMIN',
    pillar: 'Verified Users & Email Spoofing Guard',
    operation: 'get',
    path: 'users/user_other',
    actor: { uid: 'attacker', email: 'rajusrinivasan1970@gmail.com', email_verified: false },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04-PII-LEAK',
    pillar: 'PII Isolation',
    operation: 'get',
    path: 'users/user_a',
    actor: { uid: 'user_b', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05-UNSCOPED-LIST',
    pillar: 'Secure List Queries',
    operation: 'list',
    path: 'projects',
    actor: { uid: 'user_b', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06-PRIVILEGE-ESCALATION',
    pillar: 'Tiered Identity Logic',
    operation: 'update',
    path: 'projects/proj_1/members/user_b',
    actor: { uid: 'user_b', email_verified: true, role: 'editor' },
    payload: { role: 'owner' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07-VIEWER-FIELD-MUTATION',
    pillar: 'Tiered Identity Logic / affectedKeys',
    operation: 'update',
    path: 'projects/proj_1/tasks/task_assigned_to_viewer',
    actor: { uid: 'user_viewer', email_verified: true, role: 'viewer' },
    payload: { title: 'Hijacked Title', status: 'in_progress' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08-TERMINAL-STATE-BYPASS',
    pillar: 'Terminal State Locking',
    operation: 'update',
    path: 'projects/proj_1/tasks/task_archived',
    actor: { uid: 'user_editor', email_verified: true, role: 'editor' },
    payload: { status: 'todo' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09-RESOURCE-POISONING',
    pillar: 'Path Variable Hardening & Total Array Guarding',
    operation: 'create',
    path: `projects/proj_1/tasks/${'x'.repeat(140)}`,
    actor: { uid: 'user_a', email_verified: true, role: 'owner' },
    payload: {
      title: 'T'.repeat(200),
      tags: ['1', '2', '3', '4', '5', '6'],
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10-TEMPORAL-FORGERY',
    pillar: 'Temporal Integrity',
    operation: 'create',
    path: 'projects/proj_1/tasks/task_backdated',
    actor: { uid: 'user_a', email_verified: true, role: 'owner' },
    payload: {
      id: 'task_backdated',
      projectId: 'proj_1',
      title: 'Backdated',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11-ORPHAN-TASK',
    pillar: 'Master Gate / Global Consistency Invariant',
    operation: 'create',
    path: 'projects/nonexistent_project/tasks/task_orphan',
    actor: { uid: 'user_a', email_verified: true },
    payload: {
      id: 'task_orphan',
      projectId: 'nonexistent_project',
      title: 'Orphan',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12-IMMORTAL-FIELD-TAMPER',
    pillar: 'Immortal Field Rule',
    operation: 'update',
    path: 'projects/proj_1/tasks/task_1',
    actor: { uid: 'user_editor', email_verified: true, role: 'editor' },
    payload: {
      creatorId: 'user_editor',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
];
