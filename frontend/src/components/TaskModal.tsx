/**
 * Reusable modal for creating and editing tasks.
 */

import { useState, useEffect, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import client from '../api/client';
import type { Task, TaskStatus, TaskPriority, User, TaskCreateRequest, TaskPatchRequest } from '../types';
import { useAuth } from '../auth/AuthContext';

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  taskToEdit?: Task | null;
  onToast: (message: string, type: 'success' | 'error') => void;
}

export default function TaskModal({
  isOpen,
  onClose,
  onSuccess,
  taskToEdit,
  onToast,
}: TaskModalProps) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'OWNER' || user?.role === 'ADMIN';

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('TODO');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [dueDate, setDueDate] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Available users for assignment
  const [users, setUsers] = useState<User[]>([]);

  // Load tenant users for assignment if admin
  useEffect(() => {
    if (isOpen && isAdmin) {
      client
        .get<User[]>('/users/')
        .then((res) => setUsers(res.data))
        .catch(() => {});
    }
  }, [isOpen, isAdmin]);

  // Sync state when editing or opening
  useEffect(() => {
    if (taskToEdit) {
      setTitle(taskToEdit.title || '');
      setDescription(taskToEdit.description || '');
      setStatus(taskToEdit.status || 'TODO');
      setPriority(taskToEdit.priority || 'MEDIUM');
      setDueDate(taskToEdit.due_date || '');
      setAssignedTo(taskToEdit.user_id || '');
    } else {
      setTitle('');
      setDescription('');
      setStatus('TODO');
      setPriority('MEDIUM');
      setDueDate('');
      setAssignedTo('');
    }
  }, [taskToEdit, isOpen]);

  // Handle escape key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      onToast('Task title is required', 'error');
      return;
    }

    setSubmitting(true);

    try {
      if (taskToEdit) {
        const patchData: TaskPatchRequest = {
          title: trimmedTitle,
          description: description.trim() || undefined,
          status,
          priority,
          due_date: dueDate || undefined,
        };
        if (assignedTo && assignedTo !== taskToEdit.user_id) {
          patchData.assigned_to = assignedTo;
        }
        await client.patch(`/tasks/${taskToEdit.id}`, patchData);
        onToast('Task updated successfully', 'success');
      } else {
        const createData: TaskCreateRequest = {
          title: trimmedTitle,
          description: description.trim() || undefined,
          status,
          priority,
          due_date: dueDate || undefined,
        };
        if (assignedTo) {
          createData.assigned_to = assignedTo;
        }
        await client.post('/tasks/', createData);
        onToast('Task created successfully', 'success');
      }

      onSuccess();
      onClose();
    } catch (err: unknown) {
      let errorMsg = 'Failed to save task';
      if (typeof err === 'object' && err !== null && 'response' in err) {
        const axiosErr = err as { response?: { data?: { detail?: unknown } } };
        const detail = axiosErr.response?.data?.detail;
        if (typeof detail === 'string') {
          errorMsg = detail;
        } else if (Array.isArray(detail)) {
          errorMsg = detail.map((d: { msg?: string; message?: string }) => d.msg || d.message).filter(Boolean).join(', ') || errorMsg;
        }
      }
      onToast(errorMsg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="modal max-w-lg w-full p-0 overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-2.5">
            <span className="text-xl">{taskToEdit ? '✏️' : '✨'}</span>
            <h2 className="text-lg font-bold text-[var(--color-text)]">
              {taskToEdit ? 'Edit Task' : 'Create Task'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] transition-colors text-lg"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {/* Title */}
          <div>
            <label className="label flex items-center justify-between">
              <span>Title <span className="text-red-400">*</span></span>
              <span className="text-xs text-[var(--color-text-dim)]">Required</span>
            </label>
            <input
              type="text"
              className="input w-full"
              placeholder="What needs to be done?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
              required
            />
          </div>

          {/* Description */}
          <div>
            <label className="label">Description</label>
            <textarea
              className="input w-full min-h-[5rem] resize-y"
              placeholder="Add details, notes, or links..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>

          {/* Status & Priority Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Status</label>
              <select
                className="select w-full"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
              >
                <option value="TODO">To Do</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </div>
            <div>
              <label className="label">Priority</label>
              <select
                className="select w-full"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </select>
            </div>
          </div>

          {/* Due Date */}
          <div>
            <label className="label">Due Date</label>
            <input
              type="date"
              className="input w-full"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>

          {/* Assign To (Admins/Owners only) */}
          {isAdmin && users.length > 0 && (
            <div>
              <label className="label">Assign To</label>
              <select
                className="select w-full"
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
              >
                <option value="">Myself</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.email})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Modal Footer */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[var(--color-border)] mt-6">
            <button
              type="button"
              className="btn btn-secondary px-5"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary px-6"
              disabled={submitting}
            >
              {submitting
                ? 'Saving...'
                : taskToEdit
                ? 'Save Changes'
                : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
