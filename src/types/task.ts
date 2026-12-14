import type { Timestamp } from 'firebase/firestore';

export type MemberRole = 'owner' | 'editor' | 'viewer';
export type ProjectStatus = 'active' | 'archived';
export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'completed' | 'archived';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface UserPublicProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  updatedAt: Timestamp | null;
}

export interface ProjectAccess {
  projectId: string;
  userId: string;
  projectName: string;
  role: MemberRole;
  addedBy: string;
  updatedAt: Timestamp | null;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  status: ProjectStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ProjectMember {
  uid: string;
  projectId: string;
  displayName: string;
  photoURL: string;
  role: MemberRole;
  addedBy: string;
  joinedAt: Timestamp | null;
}

export interface TaskItem {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string;
  tags: string[];
  creatorId: string;
  assigneeId: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface TaskFormValues {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string;
  tags: string[];
  assigneeId: string;
}
