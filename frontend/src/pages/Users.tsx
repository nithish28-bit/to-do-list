/**
 * Users management page — OWNER/ADMIN only.
 */

import { useState, useEffect, useCallback, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import client from '../api/client';
import type { User, UserCreateRequest, UserUpdateRequest } from '../types';
import { useAuth } from '../auth/AuthContext';
import { useToast } from '../hooks/useToast';
import ToastContainer from '../components/ToastContainer';

export default function Users() {
  const { user: currentUser } = useAuth();
  const { toasts, addToast, removeToast } = useToast();
  const isAdmin = currentUser?.role === 'OWNER' || currentUser?.role === 'ADMIN';

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  // Form
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formRole, setFormRole] = useState<'MEMBER' | 'ADMIN'>('MEMBER');
  const [formSubmitting, setFormSubmitting] = useState(false);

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
    setFormName('');
    setFormEmail('');
    setFormPassword('');
    setFormRole('MEMBER');
    setModalOpen(true);
  };

  const openEdit = (u: User) => {
    setEditingUser(u);
    setFormName(u.name);
    setFormEmail(u.email);
    setFormPassword('');
    setFormRole(u.role as 'MEMBER' | 'ADMIN');
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormSubmitting(true);
    try {
      if (editingUser) {
        const data: UserUpdateRequest = { name: formName };
        if (formRole !== editingUser.role) data.role = formRole;
        await client.patch(`/users/${editingUser.id}`, data);
        addToast('User updated', 'success');
      } else {
        const data: UserCreateRequest = {
          name: formName,
          email: formEmail,
          password: formPassword,
          role: formRole,
        };
        await client.post('/users/', data);
        addToast('User created', 'success');
      }
      setModalOpen(false);
      fetchUsers();
    } catch (err: any) {
      addToast(err.response?.data?.detail || 'Failed to save user', 'error');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleToggleActive = async (u: User) => {
    try {
      await client.patch(`/users/${u.id}`, { is_active: !u.is_active });
      addToast(`User ${u.is_active ? 'deactivated' : 'activated'}`, 'success');
      fetchUsers();
    } catch (err: any) {
      addToast(err.response?.data?.detail || 'Failed to update user', 'error');
    }
  };

  const handleDelete = async (u: User) => {
    if (!confirm(`Delete user "${u.name}"?`)) return;
    try {
      await client.delete(`/users/${u.id}`);
      addToast('User deleted', 'success');
      fetchUsers();
    } catch (err: any) {
      addToast(err.response?.data?.detail || 'Failed to delete user', 'error');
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
        <button onClick={openCreate} className="btn btn-primary">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          Add User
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
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--color-border)]">
                <th className="text-left py-3 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">Name</th>
                <th className="text-left py-3 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">Email</th>
                <th className="text-left py-3 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">Role</th>
                <th className="text-left py-3 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">Status</th>
                <th className="text-left py-3 px-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-[var(--color-border)]/50 hover:bg-[var(--color-surface-hover)]/50 transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gradient-primary flex items-center justify-center text-white text-sm font-semibold">
                        {u.name[0]?.toUpperCase()}
                      </div>
                      <span className="text-sm font-medium text-[var(--color-text)]">{u.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-sm text-[var(--color-text-muted)]">{u.email}</td>
                  <td className="py-3 px-4">
                    <span className={`badge ${roleBadge(u.role)}`}>{u.role}</span>
                  </td>
                  <td className="py-3 px-4">
                    <span className={`badge ${u.is_active ? 'badge-completed' : 'badge-high'}`}>
                      {u.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    {u.role !== 'OWNER' && u.id !== currentUser?.id && (
                      <div className="flex gap-1">
                        <button onClick={() => openEdit(u)} className="btn btn-ghost btn-sm">✏️</button>
                        <button onClick={() => handleToggleActive(u)} className="btn btn-ghost btn-sm">
                          {u.is_active ? '🔒' : '🔓'}
                        </button>
                        <button onClick={() => handleDelete(u)} className="btn btn-ghost btn-sm text-red-400">🗑️</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div className="modal-overlay" onClick={() => setModalOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="modal-title">{editingUser ? 'Edit User' : 'Add User'}</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="label">Name</label>
                <input className="input" value={formName} onChange={(e) => setFormName(e.target.value)} required />
              </div>
              {!editingUser && (
                <>
                  <div>
                    <label className="label">Email</label>
                    <input type="email" className="input" value={formEmail} onChange={(e) => setFormEmail(e.target.value)} required />
                  </div>
                  <div>
                    <label className="label">Password</label>
                    <input type="password" className="input" value={formPassword} onChange={(e) => setFormPassword(e.target.value)} required minLength={8} />
                  </div>
                </>
              )}
              <div>
                <label className="label">Role</label>
                <select className="select" value={formRole} onChange={(e) => setFormRole(e.target.value as 'MEMBER' | 'ADMIN')}>
                  <option value="MEMBER">Member</option>
                  {currentUser?.role === 'OWNER' && <option value="ADMIN">Admin</option>}
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn btn-primary flex-1" disabled={formSubmitting}>
                  {formSubmitting ? 'Saving...' : editingUser ? 'Update' : 'Create'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
