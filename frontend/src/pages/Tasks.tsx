/**
 * Tasks page — full CRUD with filtering, pagination, and unified TaskModal.
 */

import { useState, useEffect, useCallback } from 'react';
import client from '../api/client';
import type { Task, PaginatedResponse, TaskStatus, TaskPriority } from '../types';
import { useToast } from '../hooks/useToast';
import ToastContainer from '../components/ToastContainer';
import TaskModal from '../components/TaskModal';

const STATUS_OPTIONS: { value: TaskStatus | ''; label: string }[] = [
  { value: '', label: 'All Statuses' },
  { value: 'TODO', label: 'To Do' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'COMPLETED', label: 'Completed' },
];

const PRIORITY_OPTIONS: { value: TaskPriority | ''; label: string }[] = [
  { value: '', label: 'All Priorities' },
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
];

export default function Tasks() {
  const { toasts, addToast, removeToast } = useToast();

  // State
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);

  // Filters
  const [statusFilter, setStatusFilter] = useState<TaskStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | ''>('');
  const [search, setSearch] = useState('');
  const [searchDebounce, setSearchDebounce] = useState('');

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setSearchDebounce(search), 400);
    return () => clearTimeout(timer);
  }, [search]);

  // Fetch tasks
  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { page, limit: 20 };
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;
      if (searchDebounce) params.search = searchDebounce;

      const res = await client.get<PaginatedResponse<Task>>('/tasks/', { params });
      setTasks(res.data.items);
      setTotalPages(res.data.total_pages);
      setTotal(res.data.total);
    } catch {
      addToast('Failed to load tasks', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, priorityFilter, searchDebounce, addToast]);

  useEffect(() => {
    fetchTasks();

    // Listen for global task updates (e.g. from top bar)
    const handleUpdate = () => {
      fetchTasks();
    };
    window.addEventListener('task-updated', handleUpdate);
    return () => window.removeEventListener('task-updated', handleUpdate);
  }, [fetchTasks]);

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [statusFilter, priorityFilter, searchDebounce]);

  // Modal handlers
  const openCreate = () => {
    setEditingTask(null);
    setModalOpen(true);
  };

  const openEdit = (task: Task) => {
    setEditingTask(task);
    setModalOpen(true);
  };

  const handleDelete = async (task: Task) => {
    if (!confirm(`Delete "${task.title}"?`)) return;
    try {
      await client.delete(`/tasks/${task.id}`);
      addToast('Task deleted', 'success');
      fetchTasks();
    } catch (err: unknown) {
      let errorMsg = 'Failed to delete task';
      if (typeof err === 'object' && err !== null && 'response' in err) {
        const axiosErr = err as { response?: { data?: { detail?: string } } };
        if (axiosErr.response?.data?.detail) {
          errorMsg = axiosErr.response.data.detail;
        }
      }
      addToast(errorMsg, 'error');
    }
  };

  const statusBadge = (s: TaskStatus) => {
    const map: Record<TaskStatus, string> = {
      TODO: 'badge-todo',
      IN_PROGRESS: 'badge-in-progress',
      COMPLETED: 'badge-completed',
    };
    return map[s] || '';
  };

  const priorityBadge = (p: TaskPriority) => {
    const map: Record<TaskPriority, string> = {
      LOW: 'badge-low',
      MEDIUM: 'badge-medium',
      HIGH: 'badge-high',
    };
    return map[p] || '';
  };

  return (
    <div className="animate-fade-in">
      <ToastContainer toasts={toasts} removeToast={removeToast} />

      {/* Header with Title on Left, Create Task on Right */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[var(--color-text)]">Tasks</h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">{total} total tasks</p>
        </div>
        <button
          onClick={openCreate}
          className="btn btn-primary self-start sm:self-auto flex items-center gap-2 shadow-lg hover:shadow-xl transition-all"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          <span>Create Task</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6">
        <input
          type="text"
          className="input max-w-xs"
          placeholder="Search tasks..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="select max-w-[10rem]"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as TaskStatus | '')}
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        <select
          className="select max-w-[10rem]"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | '')}
        >
          {PRIORITY_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>

      {/* Task table */}
      {loading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="skeleton h-16 rounded-lg" />
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <div className="card text-center py-16">
          <p className="text-4xl mb-4">📝</p>
          <p className="text-lg font-medium text-[var(--color-text)]">No tasks found</p>
          <p className="text-sm text-[var(--color-text-muted)] mt-1 mb-4">
            Create a new task to get started
          </p>
          <button onClick={openCreate} className="btn btn-primary">
            + Create Task
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto card p-0">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--color-border)]">
                <th className="text-left py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">Title</th>
                <th className="text-left py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">Status</th>
                <th className="text-left py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">Priority</th>
                <th className="text-left py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">Assigned</th>
                <th className="text-left py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">Due Date</th>
                <th className="text-left py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">Actions</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task, i) => (
                <tr
                  key={task.id}
                  className="border-b border-[var(--color-border)]/50 hover:bg-[var(--color-surface-hover)]/50 transition-colors"
                  style={{ animationDelay: `${i * 30}ms` }}
                >
                  <td className="py-3.5 px-4">
                    <div>
                      <p className="text-sm font-medium text-[var(--color-text)]">{task.title}</p>
                      {task.description && (
                        <p className="text-xs text-[var(--color-text-dim)] mt-0.5 truncate max-w-xs">{task.description}</p>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className={`badge ${statusBadge(task.status)}`}>
                      {task.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className={`badge ${priorityBadge(task.priority)}`}>
                      {task.priority}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="text-sm text-[var(--color-text-muted)]">
                      {task.assigned_user_name || '—'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="text-sm text-[var(--color-text-muted)]">
                      {task.due_date || '—'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex gap-1">
                      <button
                        onClick={() => openEdit(task)}
                        className="btn btn-ghost btn-sm"
                        title="Edit task"
                        aria-label="Edit task"
                      >
                        ✏️
                      </button>
                      <button
                        onClick={() => handleDelete(task)}
                        className="btn btn-ghost btn-sm text-red-400 hover:text-red-300"
                        title="Delete task"
                        aria-label="Delete task"
                      >
                        🗑️
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-6">
          <p className="text-sm text-[var(--color-text-muted)]">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <button
              className="btn btn-secondary btn-sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </button>
            <button
              className="btn btn-secondary btn-sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Unified Task Modal */}
      <TaskModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={fetchTasks}
        taskToEdit={editingTask}
        onToast={addToast}
      />
    </div>
  );
}
