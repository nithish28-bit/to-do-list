/**
 * Task details page.
 */

import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import client from '../api/client';
import type { Task } from '../types';
import { useAuth } from '../auth/AuthContext';

export default function TaskDetails() {
  const { taskId } = useParams<{ taskId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!taskId) return;
    client.get<Task>(`/tasks/${taskId}`)
      .then((res) => setTask(res.data))
      .catch(() => navigate('/tasks'))
      .finally(() => setLoading(false));
  }, [taskId, navigate]);

  if (loading) {
    return (
      <div className="animate-fade-in space-y-4">
        <div className="skeleton h-8 w-64 rounded-lg" />
        <div className="skeleton h-40 rounded-xl" />
      </div>
    );
  }

  if (!task) return null;

  const statusLabel: Record<string, string> = {
    TODO: 'To Do',
    IN_PROGRESS: 'In Progress',
    COMPLETED: 'Completed',
  };

  const statusClass: Record<string, string> = {
    TODO: 'badge-todo',
    IN_PROGRESS: 'badge-in-progress',
    COMPLETED: 'badge-completed',
  };

  const priorityClass: Record<string, string> = {
    LOW: 'badge-low',
    MEDIUM: 'badge-medium',
    HIGH: 'badge-high',
  };

  return (
    <div className="animate-fade-in max-w-3xl">
      <button onClick={() => navigate('/tasks')} className="btn btn-ghost mb-6">
        ← Back to Tasks
      </button>

      <div className="card">
        <div className="flex items-start justify-between mb-6">
          <h1 className="text-xl font-bold text-[var(--color-text)]">{task.title}</h1>
          <div className="flex gap-2">
            <span className={`badge ${statusClass[task.status]}`}>{statusLabel[task.status]}</span>
            <span className={`badge ${priorityClass[task.priority]}`}>{task.priority}</span>
          </div>
        </div>

        {task.description && (
          <div className="mb-6">
            <h3 className="text-sm font-medium text-[var(--color-text-muted)] mb-2">Description</h3>
            <p className="text-sm text-[var(--color-text)] whitespace-pre-wrap">{task.description}</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4 pt-4 border-t border-[var(--color-border)]">
          <div>
            <p className="text-xs text-[var(--color-text-dim)] mb-1">Assigned To</p>
            <p className="text-sm text-[var(--color-text)]">{task.assigned_user_name || '—'}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--color-text-dim)] mb-1">Due Date</p>
            <p className="text-sm text-[var(--color-text)]">{task.due_date || 'No due date'}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--color-text-dim)] mb-1">Created</p>
            <p className="text-sm text-[var(--color-text)]">{new Date(task.created_at).toLocaleDateString()}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--color-text-dim)] mb-1">Updated</p>
            <p className="text-sm text-[var(--color-text)]">{new Date(task.updated_at).toLocaleDateString()}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
