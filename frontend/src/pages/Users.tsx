/**
 * Users management page — OWNER/ADMIN only.
 */

import { useState, useEffect, useCallback } from 'react';
import { Navigate } from 'react-router-dom';
import client from '../api/client';
import type { User } from '../types';
import { useAuth } from '../auth/AuthContext';
import { useToast } from '../hooks/useToast';
import ToastContainer from '../components/ToastContainer';
import UserModal from '../components/UserModal';

export default function Users() {
  const { user: currentUser } = useAuth();
  const { toasts, addToast, removeToast } = useToast();
  const isAdmin = currentUser?.role === 'OWNER' || currentUser?.role === 'ADMIN';

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  const fetchUsers = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const res = await client.get<User[]>('/users/');
      setUsers(res.data);
    } catch {
      addToast('Failed to load users', 'error');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, addToast]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Gate AFTER all hooks are called
  if (!isAdmin) return <Navigate to="/dashboard" replace />;

  const openCreate = () => {
    setEditingUser(null);
    setModalOpen(true);
  };

  const openEdit = (u: User) => {
    setEditingUser(u);
    setModalOpen(true);
  };

  const handleToggleActive = async (u: User) => {
    try {
      await client.patch(`/users/${u.id}`, { is_active: !u.is_active });
      addToast(`User ${u.is_active ? 'deactivated' : 'activated'}`, 'success');
      fetchUsers();
    } catch (err: unknown) {
      let msg = 'Failed to update user';
      if (typeof err === 'object' && err !== null && 'response' in err) {
        const axErr = err as { response?: { data?: { detail?: string } } };
        if (axErr.response?.data?.detail) msg = axErr.response.data.detail;
      }
      addToast(msg, 'error');
    }
  };

  const handleDelete = async (u: User) => {
    if (!confirm(`Delete user "${u.name}"?`)) return;
    try {
      await client.delete(`/users/${u.id}`);
      addToast('User deleted', 'success');
      fetchUsers();
    } catch (err: unknown) {
      let msg = 'Failed to delete user';
      if (typeof err === 'object' && err !== null && 'response' in err) {
        const axErr = err as { response?: { data?: { detail?: string } } };
        if (axErr.response?.data?.detail) msg = axErr.response.data.detail;
      }
      addToast(msg, 'error');
    }
  };

  const roleBadge = (role: string) => {
    const map: Record<string, string> = {
      OWNER: 'badge-owner',
      ADMIN: 'badge-admin',
      MEMBER: 'badge-member',
    };
    return map[role] || '';
  };

  return (
    <div className="animate-fade-in">
      <ToastContainer toasts={toasts} removeToast={removeToast} />

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[var(--color-text)]">Users</h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">Manage your team members</p>
        </div>
        <button onClick={openCreate} className="btn btn-primary flex items-center gap-2">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          <span>Add User</span>
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => <div key={i} className="skeleton h-16 rounded-lg" />)}
        </div>
      ) : users.length === 0 ? (
        <div className="card text-center py-12">
          <p className="text-lg font-medium text-[var(--color-text)]">No users found</p>
        </div>
      ) : (
        <div className="overflow-x-auto card p-0">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--color-border)]">
                <th className="text-left py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">Name</th>
                <th className="text-left py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">Email</th>
                <th className="text-left py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">Role</th>
                <th className="text-left py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">Status</th>
                <th className="text-left py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-[var(--color-border)]/50 hover:bg-[var(--color-surface-hover)]/50 transition-colors">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gradient-primary flex items-center justify-center text-white text-sm font-semibold">
                        {u.name[0]?.toUpperCase()}
                      </div>
                      <span className="text-sm font-medium text-[var(--color-text)]">{u.name}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-sm text-[var(--color-text-muted)]">{u.email}</td>
                  <td className="py-3.5 px-4">
                    <span className={`badge ${roleBadge(u.role)}`}>{u.role}</span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className={`badge ${u.is_active ? 'badge-completed' : 'badge-high'}`}>
                      {u.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    {u.role !== 'OWNER' && u.id !== currentUser?.id && (
                      <div className="flex gap-1">
                        <button
                          onClick={() => openEdit(u)}
                          className="btn btn-ghost btn-sm"
                          title="Edit user"
                          aria-label="Edit user"
                        >
                          ✏️
                        </button>
                        <button
                          onClick={() => handleToggleActive(u)}
                          className="btn btn-ghost btn-sm"
                          title={u.is_active ? 'Deactivate user' : 'Activate user'}
                          aria-label={u.is_active ? 'Deactivate user' : 'Activate user'}
                        >
                          {u.is_active ? '🔒' : '🔓'}
                        </button>
                        <button
                          onClick={() => handleDelete(u)}
                          className="btn btn-ghost btn-sm text-red-400 hover:text-red-300"
                          title="Delete user"
                          aria-label="Delete user"
                        >
                          🗑️
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Portalled, Viewport-Centered User Modal */}
      <UserModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={fetchUsers}
        userToEdit={editingUser}
        isOwner={currentUser?.role === 'OWNER'}
        onToast={addToast}
      />
    </div>
  );
}
