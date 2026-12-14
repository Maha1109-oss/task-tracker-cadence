import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  CheckSquare,
  LayoutGrid,
  List,
  Menu,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AuthGate } from './components/AuthGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProjectModal } from './components/ProjectModal';
import { Sidebar, type QuickFilterMode } from './components/Sidebar';
import { TaskBoard } from './components/TaskBoard';
import { TaskList } from './components/TaskList';
import { isTaskOverdue } from './components/taskMeta';
import { TaskModal } from './components/TaskModal';
import { auth } from './lib/firebase';
import {
  addProjectMember,
  createProject,
  createTask,
  deleteProject,
  deleteTask,
  quickUpdateTaskStatus,
  removeProjectMember,
  seedSampleTasks,
  subscribeProject,
  subscribeProjectMembers,
  subscribeProjectTasks,
  subscribeUserProjects,
  syncUserProfile,
  updateProject,
  updateProjectMemberRole,
  updateTask,
} from './services/taskService';
import type {
  MemberRole,
  Project,
  ProjectAccess,
  ProjectMember,
  TaskFormValues,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from './types/task';

type StatusFilter = 'active' | 'all' | TaskStatus;
type PriorityFilter = 'all' | TaskPriority;
type ViewMode = 'list' | 'board';

function WorkspaceApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profileSyncedUid, setProfileSyncedUid] = useState<string | null>(null);

  const [projects, setProjects] = useState<ProjectAccess[]>([]);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [tasksLoading, setTasksLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');
  const [quickFilter, setQuickFilter] = useState<QuickFilterMode>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [projectModalMode, setProjectModalMode] = useState<'create' | 'manage'>('create');
  const [projectModalTab, setProjectModalTab] = useState<'settings' | 'team'>('settings');

  const [seeding, setSeeding] = useState(false);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('cadence_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('cadence_theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage failures
    }
  }, [isDark]);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setProfileSyncedUid(null);
        setProjects([]);
        setProjectsLoaded(false);
        setSelectedProjectId(null);
        setActiveProject(null);
        setMembers([]);
        setTasks([]);
      }
    });
    return unsubscribe;
  }, []);

  // Sync user profile on login
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !user || profileSyncedUid === user.uid) return;
    let active = true;
    syncUserProfile(user)
      .then((newProjectId) => {
        if (!active) return;
        setProfileSyncedUid(user.uid);
        if (newProjectId) {
          setSelectedProjectId(newProjectId);
        }
      })
      .catch((err) => {
        if (!active) return;
        setAsyncError(err instanceof Error ? err : new Error(String(err)));
      });
    return () => {
      active = false;
    };
  }, [authReady, user, profileSyncedUid]);

  // Subscribe to user's accessible projects
  useEffect(() => {
    if (!authReady || !uid) return;
    const unsubscribe = subscribeUserProjects(
      uid,
      (items) => {
        setProjects(items);
        setProjectsLoaded(true);
        setSelectedProjectId((prev) => {
          if (prev && items.some((p) => p.projectId === prev)) {
            return prev;
          }
          return items[0]?.projectId ?? null;
        });
      },
      (err) => setAsyncError(err)
    );
    return unsubscribe;
  }, [authReady, uid]);

  // Subscribe to active project, members, and real-time tasks
  useEffect(() => {
    if (!authReady || !uid || !selectedProjectId) {
      setActiveProject(null);
      setMembers([]);
      setTasks([]);
      setTasksLoading(false);
      return;
    }

    setTasksLoading(true);
    const unsubProject = subscribeProject(
      selectedProjectId,
      (proj) => setActiveProject(proj),
      (err) => setAsyncError(err)
    );
    const unsubMembers = subscribeProjectMembers(
      selectedProjectId,
      (m) => setMembers(m),
      (err) => setAsyncError(err)
    );
    const unsubTasks = subscribeProjectTasks(
      selectedProjectId,
      (t) => {
        setTasks(t);
        setTasksLoading(false);
      },
      (err) => {
        setTasksLoading(false);
        setAsyncError(err);
      }
    );

    return () => {
      unsubProject();
      unsubMembers();
      unsubTasks();
    };
  }, [authReady, uid, selectedProjectId]);

  if (asyncError) {
    throw asyncError;
  }

  const currentAccess = useMemo(
    () => projects.find((p) => p.projectId === selectedProjectId) ?? null,
    [projects, selectedProjectId]
  );

  const userRole: MemberRole = useMemo(() => {
    const memberRecord = members.find((m) => m.uid === uid);
    return memberRecord?.role ?? currentAccess?.role ?? 'viewer';
  }, [members, uid, currentAccess]);

  const canCreateOrEdit = userRole === 'owner' || userRole === 'editor';

  const metrics = useMemo(() => {
    const activeTasks = tasks.filter((t) => t.status !== 'archived');
    const inProgress = activeTasks.filter(
      (t) => t.status === 'in_progress' || t.status === 'review'
    ).length;
    const completed = activeTasks.filter((t) => t.status === 'completed').length;
    const overdue = activeTasks.filter((t) => isTaskOverdue(t.dueDate, t.status)).length;
    return {
      total: activeTasks.length,
      inProgress,
      completed,
      overdue,
    };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const nextWeekDate = new Date();
    nextWeekDate.setDate(nextWeekDate.getDate() + 7);
    const nextWeekStr = nextWeekDate.toISOString().slice(0, 10);
    const q = searchQuery.trim().toLowerCase();

    return tasks.filter((task) => {
      if (viewMode === 'board' && task.status === 'archived') {
        return false;
      }

      if (statusFilter === 'active') {
        if (task.status === 'archived') return false;
      } else if (statusFilter !== 'all' && task.status !== statusFilter) {
        return false;
      }

      if (priorityFilter !== 'all' && task.priority !== priorityFilter) {
        return false;
      }

      if (quickFilter === 'assigned' && task.assigneeId !== uid) {
        return false;
      }
      if (quickFilter === 'due_soon') {
        if (
          !task.dueDate ||
          task.dueDate < todayStr ||
          task.dueDate > nextWeekStr ||
          task.status === 'completed' ||
          task.status === 'archived'
        ) {
          return false;
        }
      }
      if (quickFilter === 'urgent') {
        if (task.priority !== 'urgent' && task.priority !== 'high') {
          return false;
        }
      }

      if (q) {
        const hay = `${task.title} ${task.description} ${task.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [tasks, statusFilter, priorityFilter, quickFilter, searchQuery, uid, viewMode]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="text-sm text-slate-500 dark:text-slate-400">
          Loading workspace...
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  const handleSaveTask = async (
    values: TaskFormValues,
    existing: TaskItem | null,
    isViewerSelfUpdate: boolean
  ) => {
    if (!selectedProjectId) return;
    if (existing) {
      await updateTask(selectedProjectId, existing.id, values, isViewerSelfUpdate);
    } else {
      await createTask(selectedProjectId, user.uid, values);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!selectedProjectId) return;
    await deleteTask(selectedProjectId, taskId);
  };

  const handleQuickStatusChange = async (
    task: TaskItem,
    nextStatus: TaskStatus,
    isViewerSelfUpdate: boolean
  ) => {
    if (!selectedProjectId) return;
    await quickUpdateTaskStatus(selectedProjectId, task, nextStatus, isViewerSelfUpdate);
  };

  const handleCreateProject = async (name: string, description: string) => {
    const newId = await createProject(
      user.uid,
      user.displayName || '',
      user.photoURL || '',
      name,
      description
    );
    setSelectedProjectId(newId);
  };

  const handleUpdateProject = async (name: string, description: string) => {
    if (!selectedProjectId) return;
    await updateProject(selectedProjectId, user.uid, members, { name, description });
  };

  const handleDeleteProject = async () => {
    if (!selectedProjectId) return;
    await deleteProject(selectedProjectId, members);
    setSelectedProjectId(null);
  };

  const handleSeedSamples = async () => {
    if (!selectedProjectId || seeding) return;
    setSeeding(true);
    try {
      await seedSampleTasks(selectedProjectId, user.uid);
    } finally {
      setSeeding(false);
    }
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'active' ||
    priorityFilter !== 'all' ||
    quickFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('active');
    setPriorityFilter('all');
    setQuickFilter('all');
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      <Sidebar
        user={user}
        projects={projects}
        selectedProjectId={selectedProjectId}
        quickFilter={quickFilter}
        isDark={isDark}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectProject={(id) => setSelectedProjectId(id)}
        onSelectQuickFilter={(mode) => setQuickFilter(mode)}
        onOpenNewProject={() => {
          setProjectModalMode('create');
          setProjectModalTab('settings');
          setProjectModalOpen(true);
        }}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        onSignOut={() => void signOut(auth)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-4 sm:px-6 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 dark:text-slate-500">
                Workspaces
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
                {activeProject?.name ?? currentAccess?.projectName ?? 'Select a Project'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {selectedProjectId && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setProjectModalMode('manage');
                    setProjectModalTab('team');
                    setProjectModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer min-h-[40px]"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Team</span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {members.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setProjectModalMode('manage');
                    setProjectModalTab('settings');
                    setProjectModalOpen(true);
                  }}
                  aria-label="Project settings"
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
                >
                  <Settings2 className="w-4 h-4" />
                </button>

                {canCreateOrEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTask(null);
                      setTaskModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                  >
                    <Plus className="w-4 h-4" />
                    New Task
                  </button>
                )}
              </>
            )}
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
          {!projectsLoaded ? (
            <div className="space-y-4">
              <div className="h-20 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
              <div className="h-64 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
            </div>
          ) : !selectedProjectId ? (
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center max-w-lg mx-auto my-12 space-y-4">
              <CheckSquare className="w-8 h-8 text-blue-600 dark:text-blue-400 mx-auto" />
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Create your first project workspace
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Organize tasks, assign teammates, and manage permissions across dedicated projects.
              </p>
              <button
                type="button"
                onClick={() => {
                  setProjectModalMode('create');
                  setProjectModalTab('settings');
                  setProjectModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer min-h-[44px]"
              >
                <Plus className="w-4 h-4" />
                Create Project
              </button>
            </div>
          ) : (
            <>
              {/* Project Summary Header & Metrics Strip */}
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
                    {activeProject?.description || 'Real-time workspace for coordinating project tasks.'}
                  </p>
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                    <span className="capitalize">Role: {userRole}</span>
                    <span aria-hidden="true">·</span>
                    <span>{tasksLoading ? 'Syncing tasks' : 'Real-time sync active'}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
                <div className="p-4">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Active Tasks
                  </div>
                  <div className="mt-1 text-2xl font-display font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {metrics.total}
                  </div>
                </div>
                <div className="p-4 border-l border-slate-200 dark:border-slate-800 lg:border-l-0">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    In Progress & Review
                  </div>
                  <div className="mt-1 text-2xl font-display font-semibold font-mono tabular-nums text-blue-600 dark:text-blue-400">
                    {metrics.inProgress}
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Completed
                  </div>
                  <div className="mt-1 text-2xl font-display font-semibold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                    {metrics.completed}
                  </div>
                </div>
                <div className="p-4 border-l border-slate-200 dark:border-slate-800 lg:border-l-0">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Overdue
                  </div>
                  <div className={`mt-1 text-2xl font-display font-semibold font-mono tabular-nums ${metrics.overdue > 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-slate-100'}`}>
                    {metrics.overdue}
                  </div>
                </div>
              </div>

              {/* Filter & View Toolbar */}
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px] sm:w-64 sm:flex-none">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search tasks or tags..."
                      aria-label="Search tasks"
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 min-h-[40px]"
                    />
                  </div>

                  <select
                    aria-label="Filter by priority"
                    value={priorityFilter}
                    onChange={(e) => setPriorityFilter(e.target.value as PriorityFilter)}
                    className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600/30 min-h-[40px]"
                  >
                    <option value="all">All Priorities</option>
                    <option value="urgent">Urgent</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto max-w-full">
                    {(
                      [
                        { id: 'active', label: 'Active' },
                        { id: 'todo', label: 'To Do' },
                        { id: 'in_progress', label: 'In Progress' },
                        { id: 'review', label: 'Review' },
                        { id: 'completed', label: 'Completed' },
                        { id: 'archived', label: 'Archived' },
                      ] as { id: StatusFilter; label: string }[]
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setStatusFilter(tab.id)}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          statusFilter === tab.id
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shrink-0">
                    <button
                      type="button"
                      onClick={() => setViewMode('list')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        viewMode === 'list'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <List className="w-3.5 h-3.5" />
                      List
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('board')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        viewMode === 'board'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      Board
                    </button>
                  </div>
                </div>
              </div>

              {/* Tasks Content */}
              {tasksLoading ? (
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
                  {[1, 2, 3, 4].map((row) => (
                    <div key={row} className="px-5 py-4 flex items-center justify-between gap-4">
                      <div className="h-4 w-56 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
                      <div className="h-4 w-24 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
                    </div>
                  ))}
                </div>
              ) : tasks.length === 0 ? (
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-4">
                  <div className="space-y-1.5 max-w-md mx-auto">
                    <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                      No tasks in this project yet
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Add your first task to start tracking progress, priorities, and deadlines in real time.
                    </p>
                  </div>
                  {canCreateOrEdit && (
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTask(null);
                          setTaskModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer min-h-[44px]"
                      >
                        <Plus className="w-4 h-4" />
                        Create First Task
                      </button>
                      <button
                        type="button"
                        disabled={seeding}
                        onClick={handleSeedSamples}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer min-h-[44px]"
                      >
                        <Sparkles className="w-4 h-4" />
                        {seeding ? 'Adding samples...' : 'Load Sample Tasks'}
                      </button>
                    </div>
                  )}
                </div>
              ) : filteredTasks.length === 0 ? (
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    No matching tasks
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Adjust your search query or status filters to see other tasks in this project.
                  </p>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer min-h-[40px]"
                    >
                      Clear Filters
                    </button>
                  )}
                </div>
              ) : viewMode === 'list' ? (
                <TaskList
                  tasks={filteredTasks}
                  members={members}
                  currentUid={user.uid}
                  userRole={userRole}
                  onSelectTask={(task) => {
                    setEditingTask(task);
                    setTaskModalOpen(true);
                  }}
                  onQuickStatusChange={handleQuickStatusChange}
                />
              ) : (
                <TaskBoard
                  tasks={filteredTasks}
                  members={members}
                  currentUid={user.uid}
                  userRole={userRole}
                  onSelectTask={(task) => {
                    setEditingTask(task);
                    setTaskModalOpen(true);
                  }}
                  onQuickStatusChange={handleQuickStatusChange}
                />
              )}
            </>
          )}
        </main>
      </div>

      <TaskModal
        open={taskModalOpen}
        task={editingTask}
        currentUid={user.uid}
        userRole={userRole}
        members={members}
        onClose={() => setTaskModalOpen(false)}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
      />

      <ProjectModal
        open={projectModalOpen}
        mode={projectModalMode}
        initialTab={projectModalTab}
        project={activeProject}
        members={members}
        currentUid={user.uid}
        userRole={userRole}
        onClose={() => setProjectModalOpen(false)}
        onCreateProject={handleCreateProject}
        onUpdateProject={handleUpdateProject}
        onDeleteProject={handleDeleteProject}
        onAddMember={(targetUid, role) =>
          addProjectMember(
            selectedProjectId || '',
            activeProject?.name || currentAccess?.projectName || 'Workspace',
            user.uid,
            targetUid,
            role
          )
        }
        onChangeMemberRole={(member, role) =>
          updateProjectMemberRole(
            selectedProjectId || '',
            activeProject?.name || currentAccess?.projectName || 'Workspace',
            user.uid,
            member,
            role
          )
        }
        onRemoveMember={(targetUid) => removeProjectMember(selectedProjectId || '', targetUid)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
