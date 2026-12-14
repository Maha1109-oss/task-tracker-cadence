import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BLUEPRINT_LIMITS,
  generateEntityId,
  ID_PATTERN,
  sanitizeDisplayName,
  sanitizePhotoUrl,
  sanitizeProjectPayload,
  sanitizeTaskInput,
} from '../lib/validation';
import type {
  MemberRole,
  Project,
  ProjectAccess,
  ProjectMember,
  ProjectStatus,
  TaskFormValues,
  TaskItem,
  TaskStatus,
  UserPublicProfile,
} from '../types/task';

export async function syncUserProfile(user: User): Promise<string | null> {
  const uid = user.uid;
  const displayName = sanitizeDisplayName(user.displayName, user.email);
  const photoURL = sanitizePhotoUrl(user.photoURL);
  const email = (user.email || '').trim().slice(0, BLUEPRINT_LIMITS.EMAIL_MAX);

  const userRef = doc(db, 'users', uid);
  const publicRef = doc(db, 'users_public', uid);

  let isFirstTimeUser = false;

  try {
    const existingPrivate = await getDoc(userRef);
    if (!existingPrivate.exists()) {
      isFirstTimeUser = true;
      await setDoc(userRef, {
        uid,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (email && existingPrivate.data().email !== email) {
      await updateDoc(userRef, {
        email,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  try {
    const existingPublic = await getDoc(publicRef);
    if (!existingPublic.exists()) {
      await setDoc(publicRef, {
        uid,
        displayName,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(publicRef, {
        displayName,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users_public/${uid}`);
  }

  if (isFirstTimeUser) {
    return createProject(
      uid,
      displayName,
      photoURL,
      'Personal Workspace',
      'Your primary workspace for tracking tasks, deadlines, and milestones.'
    );
  }

  return null;
}

export function subscribeUserProjects(
  uid: string,
  onData: (items: ProjectAccess[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/projectAccess`;
  const q = query(
    collection(db, 'users', uid, 'projectAccess'),
    where('userId', '==', uid),
    limit(50)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ProjectAccess[] = snapshot.docs.map((d) => d.data() as ProjectAccess);
      items.sort((a, b) => {
        const aMs = a.updatedAt?.toMillis?.() ?? 0;
        const bMs = b.updatedAt?.toMillis?.() ?? 0;
        return bMs - aMs;
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeProject(
  projectId: string,
  onData: (project: Project | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `projects/${projectId}`;
  return onSnapshot(
    doc(db, 'projects', projectId),
    (snapshot) => {
      onData(snapshot.exists() ? (snapshot.data() as Project) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeProjectMembers(
  projectId: string,
  onData: (members: ProjectMember[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `projects/${projectId}/members`;
  const q = query(collection(db, 'projects', projectId, 'members'), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const members: ProjectMember[] = snapshot.docs.map((d) => d.data() as ProjectMember);
      const roleOrder: Record<MemberRole, number> = { owner: 0, editor: 1, viewer: 2 };
      members.sort((a, b) => roleOrder[a.role] - roleOrder[b.role] || a.displayName.localeCompare(b.displayName));
      onData(members);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeProjectTasks(
  projectId: string,
  onData: (tasks: TaskItem[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `projects/${projectId}/tasks`;
  const q = query(collection(db, 'projects', projectId, 'tasks'), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const tasks: TaskItem[] = snapshot.docs.map((d) => d.data() as TaskItem);
      tasks.sort((a, b) => {
        const aMs = a.updatedAt?.toMillis?.() ?? 0;
        const bMs = b.updatedAt?.toMillis?.() ?? 0;
        return bMs - aMs;
      });
      onData(tasks);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function createProject(
  ownerUid: string,
  ownerName: string,
  ownerPhoto: string,
  name: string,
  description: string
): Promise<string> {
  const sanitized = sanitizeProjectPayload(name, description);
  if (sanitized.error) {
    throw new Error(sanitized.error);
  }

  const projectId = generateEntityId('proj');
  const displayName = sanitizeDisplayName(ownerName, null);
  const photoURL = sanitizePhotoUrl(ownerPhoto);

  const batch = writeBatch(db);
  batch.set(doc(db, 'projects', projectId), {
    id: projectId,
    name: sanitized.name,
    description: sanitized.description,
    ownerId: ownerUid,
    status: 'active' as ProjectStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'projects', projectId, 'members', ownerUid), {
    uid: ownerUid,
    projectId,
    displayName,
    photoURL,
    role: 'owner' as MemberRole,
    addedBy: ownerUid,
    joinedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', ownerUid, 'projectAccess', projectId), {
    projectId,
    userId: ownerUid,
    projectName: sanitized.name,
    role: 'owner' as MemberRole,
    addedBy: ownerUid,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return projectId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `projects/${projectId}`);
  }
}

export async function updateProject(
  projectId: string,
  actorUid: string,
  members: ProjectMember[],
  updates: { name: string; description: string; status?: ProjectStatus }
): Promise<void> {
  const sanitized = sanitizeProjectPayload(updates.name, updates.description);
  if (sanitized.error) {
    throw new Error(sanitized.error);
  }

  const batch = writeBatch(db);
  const projectPayload: Record<string, unknown> = {
    name: sanitized.name,
    description: sanitized.description,
    updatedAt: serverTimestamp(),
  };
  if (updates.status) {
    projectPayload.status = updates.status;
  }

  batch.update(doc(db, 'projects', projectId), projectPayload);

  for (const member of members) {
    batch.update(doc(db, 'users', member.uid, 'projectAccess', projectId), {
      projectName: sanitized.name,
      addedBy: actorUid,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `projects/${projectId}`);
  }
}

export async function deleteProject(projectId: string, members: ProjectMember[]): Promise<void> {
  const batch = writeBatch(db);
  for (const member of members) {
    batch.delete(doc(db, 'users', member.uid, 'projectAccess', projectId));
  }
  batch.delete(doc(db, 'projects', projectId));

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `projects/${projectId}`);
  }
}

export async function addProjectMember(
  projectId: string,
  projectName: string,
  actorUid: string,
  targetUidRaw: string,
  role: MemberRole
): Promise<{ ok: boolean; message?: string }> {
  const targetUid = targetUidRaw.trim();
  if (!targetUid || !ID_PATTERN.test(targetUid) || targetUid.length > BLUEPRINT_LIMITS.ID_MAX) {
    return { ok: false, message: 'Please enter a valid User ID.' };
  }

  let publicSnap;
  try {
    publicSnap = await getDoc(doc(db, 'users_public', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users_public/${targetUid}`);
  }

  if (!publicSnap.exists()) {
    return {
      ok: false,
      message: 'No registered user found with that User ID. Ask your teammate to sign in once first.',
    };
  }

  let existingMember;
  try {
    existingMember = await getDoc(doc(db, 'projects', projectId, 'members', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `projects/${projectId}/members/${targetUid}`);
  }

  if (existingMember.exists()) {
    return { ok: false, message: 'This user is already a member of the project.' };
  }

  const profile = publicSnap.data() as UserPublicProfile;
  const safeName = sanitizeDisplayName(profile.displayName, null);
  const safePhoto = sanitizePhotoUrl(profile.photoURL);
  const safeProjectName = projectName.trim().slice(0, BLUEPRINT_LIMITS.PROJECT_NAME_MAX) || 'Workspace';

  const batch = writeBatch(db);
  batch.set(doc(db, 'projects', projectId, 'members', targetUid), {
    uid: targetUid,
    projectId,
    displayName: safeName,
    photoURL: safePhoto,
    role,
    addedBy: actorUid,
    joinedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', targetUid, 'projectAccess', projectId), {
    projectId,
    userId: targetUid,
    projectName: safeProjectName,
    role,
    addedBy: actorUid,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { ok: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `projects/${projectId}/members/${targetUid}`);
  }
}

export async function updateProjectMemberRole(
  projectId: string,
  projectName: string,
  actorUid: string,
  member: ProjectMember,
  newRole: MemberRole
): Promise<void> {
  const safeProjectName = projectName.trim().slice(0, BLUEPRINT_LIMITS.PROJECT_NAME_MAX) || 'Workspace';
  const batch = writeBatch(db);

  batch.update(doc(db, 'projects', projectId, 'members', member.uid), {
    role: newRole,
    displayName: sanitizeDisplayName(member.displayName, null),
    photoURL: sanitizePhotoUrl(member.photoURL),
  });

  batch.update(doc(db, 'users', member.uid, 'projectAccess', projectId), {
    role: newRole,
    projectName: safeProjectName,
    addedBy: actorUid,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `projects/${projectId}/members/${member.uid}`);
  }
}

export async function removeProjectMember(projectId: string, targetUid: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'projects', projectId, 'members', targetUid));
  batch.delete(doc(db, 'users', targetUid, 'projectAccess', projectId));

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `projects/${projectId}/members/${targetUid}`);
  }
}

export async function createTask(
  projectId: string,
  creatorId: string,
  input: TaskFormValues
): Promise<string> {
  const { data, error } = sanitizeTaskInput(input);
  if (error) {
    throw new Error(error);
  }

  const taskId = generateEntityId('task');
  const path = `projects/${projectId}/tasks/${taskId}`;

  try {
    await setDoc(doc(db, 'projects', projectId, 'tasks', taskId), {
      id: taskId,
      projectId,
      title: data.title,
      description: data.description,
      status: data.status,
      priority: data.priority,
      dueDate: data.dueDate,
      tags: data.tags,
      creatorId,
      assigneeId: data.assigneeId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return taskId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateTask(
  projectId: string,
  taskId: string,
  input: TaskFormValues,
  isViewerSelfUpdate: boolean
): Promise<void> {
  const path = `projects/${projectId}/tasks/${taskId}`;

  if (isViewerSelfUpdate) {
    const safeStatus: TaskStatus =
      input.status === 'archived' ? 'completed' : input.status;
    try {
      await updateDoc(doc(db, 'projects', projectId, 'tasks', taskId), {
        status: safeStatus,
        updatedAt: serverTimestamp(),
      });
      return;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  const { data, error } = sanitizeTaskInput(input);
  if (error) {
    throw new Error(error);
  }

  try {
    await updateDoc(doc(db, 'projects', projectId, 'tasks', taskId), {
      title: data.title,
      description: data.description,
      status: data.status,
      priority: data.priority,
      dueDate: data.dueDate,
      tags: data.tags,
      assigneeId: data.assigneeId,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function quickUpdateTaskStatus(
  projectId: string,
  task: TaskItem,
  nextStatus: TaskStatus,
  isViewerSelfUpdate: boolean
): Promise<void> {
  return updateTask(
    projectId,
    task.id,
    {
      title: task.title,
      description: task.description,
      status: nextStatus,
      priority: task.priority,
      dueDate: task.dueDate,
      tags: task.tags,
      assigneeId: task.assigneeId,
    },
    isViewerSelfUpdate
  );
}

export async function deleteTask(projectId: string, taskId: string): Promise<void> {
  const path = `projects/${projectId}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'projects', projectId, 'tasks', taskId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function seedSampleTasks(projectId: string, creatorId: string): Promise<void> {
  const today = new Date();
  const formatDate = (offsetDays: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  };

  const samples: TaskFormValues[] = [
    {
      title: 'Finalize Q4 product roadmap milestones',
      description: 'Review stakeholder priorities, lock scope for Sprint 12, and confirm delivery dates.',
      status: 'in_progress',
      priority: 'high',
      dueDate: formatDate(2),
      tags: ['planning', 'roadmap'],
      assigneeId: creatorId,
    },
    {
      title: 'Audit role-based permissions for external collaborators',
      description: 'Verify viewer vs editor task transitions and confirm workspace invite guidelines.',
      status: 'review',
      priority: 'urgent',
      dueDate: formatDate(1),
      tags: ['security', 'rbac'],
      assigneeId: creatorId,
    },
    {
      title: 'Prepare mobile viewport QA checklist',
      description: 'Test drawer navigation, filter tabs, and task editor sheets at 375px and 768px breakpoints.',
      status: 'todo',
      priority: 'medium',
      dueDate: formatDate(5),
      tags: ['qa', 'responsive'],
      assigneeId: '',
    },
    {
      title: 'Set up weekly release notes template',
      description: 'Standardize changelog formatting for engineering and design updates.',
      status: 'completed',
      priority: 'low',
      dueDate: formatDate(-1),
      tags: ['docs'],
      assigneeId: creatorId,
    },
  ];

  const batch = writeBatch(db);
  for (const sample of samples) {
    const taskId = generateEntityId('task');
    batch.set(doc(db, 'projects', projectId, 'tasks', taskId), {
      id: taskId,
      projectId,
      title: sample.title,
      description: sample.description,
      status: sample.status,
      priority: sample.priority,
      dueDate: sample.dueDate,
      tags: sample.tags,
      creatorId,
      assigneeId: sample.assigneeId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${projectId}/tasks`);
  }
}
