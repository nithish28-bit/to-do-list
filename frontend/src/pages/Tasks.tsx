/**
 * Tasks page — full CRUD with filtering, pagination, and create/edit modal.
 */

import { useState, useEffect, useCallback, type FormEvent } from 'react';
import client from '../api/client';
import type { Task, PaginatedResponse, TaskStatus, TaskPriority, User, TaskCreateRequest, TaskPatchRequest } from '../types';
import { useAuth } from '../auth/AuthContext';
import { useToast } from '../hooks/useToast';
import ToastContainer from '../components/ToastContainer';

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
  const { user } = useAuth();
  const { toasts, addToast, removeToast } = useToast();
  const isAdmin = user?.role === 'OWNER' || user?.role === 'ADMIN';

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

  // Form
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formStatus, setFormStatus] = useState<TaskStatus>('TODO');
  const [formPriority, setFormPriority] = useState<TaskPriority>('MEDIUM');
  const [formDueDate, setFormDueDate] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);

  // Users for assignment (admin only)
  const [users, setUsers] = useState<User[]>([]);
  const [formAssignedTo, setFormAssignedTo] = useState('');

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setSearchDebounce(search), 400);
    return () => clearTimeout(timer);
  }, [search]);

  // Load users for assignment
  useEffect(() => {
    if (isAdmin) {
      client.get<User[]>('/users/').then((res) => setUsers(res.data)).catch(() => {});
    }
  }, [isAdmin]);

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
  }, [fetchTasks]);

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [statusFilter, priorityFilter, searchDebounce]);

  // Modal handlers
  const openCreate = () => {
    setEditingTask(null);
    setFormTitle('');
    setFormDesc('');
    setFormStatus('TODO');
    setFormPriority('MEDIUM');
    setFormDueDate('');
    setFormAssignedTo('');
    setModalOpen(true);
  };

  const openEdit = (task: Task) => {
    setEditingTask(task);
    setFormTitle(task.title);
    setFormDesc(task.description || '');
    setFormStatus(task.status);
    setFormPriority(task.priority);
    setFormDueDate(task.due_date || '');
    setFormAssignedTo(task.user_id);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormSubmitting(true);
    try {
      if (editingTask) {
        const data: TaskPatchRequest = {
          title: formTitle,
          description: formDesc || undefined,
          status: formStatus,
          priority: formPriority,
          due_date: formDueDate || undefined,
        };
        if (formAssignedTo && formAssignedTo !== editingTask.user_id) {
          data.assigned_to = formAssignedTo;
        }
        await client.patch(`/tasks/${editingTask.id}`, data);
        addToast('Task updated successfully', 'success');
      } else {
        const data: TaskCreateRequest = {
          title: formTitle,
          description: formDesc || undefined,
          status: formStatus,
          priority: formPriority,
          due_date: formDueDate || undefined,
        };
        if (formAssignedTo) data.assigned_to = formAssignedTo;
        await client.post('/tasks/', data);
        addToast('Task created successfully', 'success');
      }
      setModalOpen(false);
      fetchTasks();
    } catch {
      addToast('Failed to save task', 'error');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleDelete = async (task: Task) => {
    if (!confirm(`Delete "${task.title}"?`)) return;
    try {
      await client.delete(`/tasks/${task.id}`);
      addToast('Task deleted', 'success');
      fetchTasks();
    } catch {
      addToast('Failed to delete task', 'error');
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

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[var(--color-text)]">Tasks</h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">{total} total tasks</p>
        </div>
        <button onClick={openCreate} className="btn btn-primary">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          Create Task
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
          <p className="text-sm text-[var(--color-text-muted)] mt-1">Create a new task to get started</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--color-border)]">
                <th className="text-left py-3 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">Title</th>
                <th className="text-left py-3 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">Status</th>
                <th className="text-left py-3 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">Priority</th>
                <th className="text-left py-3 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">Assigned</th>
                <th className="text-left py-3 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">Due Date</th>
                <th className="text-left py-3 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">Actions</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task, i) => (
                <tr
                  key={task.id}
                  className="border-b border-[var(--color-border)]/50 hover:bg-[var(--color-surface-hover)]/50 transition-colors"
                  style={{ animationDelay: `${i * 30}ms` }}
                >
                  <td className="py-3 px-4">
                    <div>
                      <p className="text-sm font-medium text-[var(--color-text)]">{task.title}</p>
                      {task.description && (
                        <p className="text-xs text-[var(--color-text-dim)] mt-0.5 truncate max-w-xs">{task.description}</p>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <span className={`badge ${statusBadge(task.status)}`}>
                      {task.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className={`badge ${priorityBadge(task.priority)}`}>
                      {task.priority}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className="text-sm text-[var(--color-text-muted)]">
                      {task.assigned_user_name || '—'}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className="text-sm text-[var(--color-text-muted)]">
                      {task.due_date || '—'}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex gap-1">
                      <button onClick={() => openEdit(task)} className="btn btn-ghost btn-sm">
                        ✏️
                      </button>
                      <button onClick={() => handleDelete(task)} className="btn btn-ghost btn-sm text-red-400 hover:text-red-300">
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

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div className="modal-overlay" onClick={() => setModalOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="modal-title">
              {editingTask ? 'Edit Task' : 'Create Task'}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="label">Title</label>
                <input
                  className="input"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Task title"
                  required
                />
              </div>
              <div>
                <label className="label">Description</label>
                <textarea
                  className="input min-h-[5rem] resize-y"
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Optional description..."
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Status</label>
                  <select className="select" value={formStatus} onChange={(e) => setFormStatus(e.target.value as TaskStatus)}>
                    <option value="TODO">To Do</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
                </div>
                <div>
                  <label className="label">Priority</label>
                  <select className="select" value={formPriority} onChange={(e) => setFormPriority(e.target.value as TaskPriority)}>
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="label">Due Date</label>
                <input
                  type="date"
                  className="input"
                  value={formDueDate}
                  onChange={(e) => setFormDueDate(e.target.value)}
                />
              </div>
              {isAdmin && users.length > 0 && (
                <div>
                  <label className="label">Assign To</label>
                  <select className="select" value={formAssignedTo} onChange={(e) => setFormAssignedTo(e.target.value)}>
                    <option value="">Myself</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn btn-primary flex-1" disabled={formSubmitting}>
                  {formSubmitting ? 'Saving...' : editingTask ? 'Update' : 'Create'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
