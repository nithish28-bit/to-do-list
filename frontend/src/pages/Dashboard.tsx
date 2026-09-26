/**
 * Dashboard page with stats cards, overview, and quick task creation.
 */

import { useState, useEffect, useCallback } from 'react';
import client from '../api/client';
import type { DashboardStats } from '../types';
import { useAuth } from '../auth/AuthContext';
import TaskModal from '../components/TaskModal';
import { useToast } from '../hooks/useToast';
import ToastContainer from '../components/ToastContainer';

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const { toasts, addToast, removeToast } = useToast();

  const fetchStats = useCallback(async () => {
    try {
      const res = await client.get<DashboardStats>('/tasks/stats');
      setStats(res.data);
    } catch {
      // Ignore initial load errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();

    // Listen for global task updates (e.g. from top bar)
    const handleUpdate = () => {
      fetchStats();
    };
    window.addEventListener('task-updated', handleUpdate);
    return () => window.removeEventListener('task-updated', handleUpdate);
  }, [fetchStats]);

  const statCards = stats ? [
    {
      label: 'Total Tasks',
      value: stats.total_tasks,
      icon: '📋',
      gradient: 'from-indigo-500/20 to-purple-500/20',
      border: 'border-indigo-500/30',
      text: 'text-indigo-400',
    },
    {
      label: 'Pending',
      value: stats.todo,
      icon: '⏳',
      gradient: 'from-blue-500/20 to-cyan-500/20',
      border: 'border-blue-500/30',
      text: 'text-blue-400',
    },
    {
      label: 'In Progress',
      value: stats.in_progress,
      icon: '🔄',
      gradient: 'from-amber-500/20 to-orange-500/20',
      border: 'border-amber-500/30',
      text: 'text-amber-400',
    },
    {
      label: 'Completed',
      value: stats.completed,
      icon: '✅',
      gradient: 'from-emerald-500/20 to-green-500/20',
      border: 'border-emerald-500/30',
      text: 'text-emerald-400',
    },
    {
      label: 'High Priority',
      value: stats.high_priority,
      icon: '🔥',
      gradient: 'from-red-500/20 to-rose-500/20',
      border: 'border-red-500/30',
      text: 'text-red-400',
    },
  ] : [];

  return (
    <div className="animate-fade-in">
      <ToastContainer toasts={toasts} removeToast={removeToast} />

      {/* Header with Title on Left, Create Task on Right */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--color-text)]">
            Welcome back, {user?.name} 👋
          </h1>
          <p className="text-[var(--color-text-muted)] mt-1">
            Here's what's happening in your workspace
          </p>
        </div>
        <button
          onClick={() => setCreateModalOpen(true)}
          className="btn btn-primary self-start sm:self-auto flex items-center gap-2 shadow-lg hover:shadow-xl transition-all"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          <span>Create Task</span>
        </button>
      </div>

      {/* Stats Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="skeleton h-32 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
          {statCards.map((card, i) => (
            <div
              key={card.label}
              className={`card bg-gradient-to-br ${card.gradient} ${card.border} group cursor-default`}
              style={{ animationDelay: `${i * 80}ms` }}
            >
              <div className="flex items-center justify-between mb-4">
                <span className="text-2xl">{card.icon}</span>
                <div className={`w-2 h-2 rounded-full ${card.text} bg-current opacity-60 group-hover:opacity-100 transition-opacity`} />
              </div>
              <div className={`text-3xl font-bold ${card.text} mb-1`}>
                {card.value}
              </div>
              <div className="text-sm text-[var(--color-text-muted)]">
                {card.label}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Quick info */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-lg font-semibold text-[var(--color-text)] mb-4">Quick Overview</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between py-2 border-b border-[var(--color-border)]">
              <span className="text-sm text-[var(--color-text-muted)]">Your Role</span>
              <span className={`badge ${user?.role === 'OWNER' ? 'badge-owner' : user?.role === 'ADMIN' ? 'badge-admin' : 'badge-member'}`}>
                {user?.role}
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[var(--color-border)]">
              <span className="text-sm text-[var(--color-text-muted)]">Completion Rate</span>
              <span className="text-sm font-semibold text-emerald-400">
                {stats && stats.total_tasks > 0
                  ? `${Math.round((stats.completed / stats.total_tasks) * 100)}%`
                  : '0%'}
              </span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-sm text-[var(--color-text-muted)]">Account Status</span>
              <span className="badge badge-completed">Active</span>
            </div>
          </div>
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold text-[var(--color-text)] mb-4">Progress</h3>
          {stats && stats.total_tasks > 0 ? (
            <div className="space-y-4">
              {[
                { label: 'To Do', value: stats.todo, color: 'bg-blue-500' },
                { label: 'In Progress', value: stats.in_progress, color: 'bg-amber-500' },
                { label: 'Completed', value: stats.completed, color: 'bg-emerald-500' },
              ].map((item) => (
                <div key={item.label}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm text-[var(--color-text-muted)]">{item.label}</span>
                    <span className="text-sm font-medium text-[var(--color-text)]">{item.value}</span>
                  </div>
                  <div className="w-full h-2 bg-[var(--color-surface)] rounded-full overflow-hidden">
                    <div
                      className={`h-full ${item.color} rounded-full transition-all duration-700 ease-out`}
                      style={{ width: `${(item.value / stats.total_tasks) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-sm text-[var(--color-text-dim)] mb-4">
                No tasks yet. Create your first task to see progress!
              </p>
              <button
                onClick={() => setCreateModalOpen(true)}
                className="btn btn-secondary text-sm"
              >
                + Create Task
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Create Task Modal */}
      <TaskModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onSuccess={fetchStats}
        onToast={addToast}
      />
    </div>
  );
}
