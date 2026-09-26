/**
 * Settings page — organization/tenant settings.
 */

import { useState, useEffect, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import client from '../api/client';
import type { Tenant } from '../types';
import { useAuth } from '../auth/AuthContext';
import { useToast } from '../hooks/useToast';
import ToastContainer from '../components/ToastContainer';

export default function Settings() {
  const { user } = useAuth();
  const { toasts, addToast, removeToast } = useToast();
  const isAdmin = user?.role === 'OWNER' || user?.role === 'ADMIN';

  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    client.get<Tenant>('/tenant/')
      .then((res) => {
        setTenant(res.data);
        setName(res.data.name);
      })
      .catch(() => addToast('Failed to load settings', 'error'))
      .finally(() => setLoading(false));
  }, [isAdmin, addToast]);

  // Gate AFTER all hooks are called
  if (!isAdmin) return <Navigate to="/dashboard" replace />;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await client.patch<Tenant>('/tenant/', { name });
      setTenant(res.data);
      addToast('Settings saved', 'success');
    } catch {
      addToast('Failed to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-fade-in max-w-2xl">
      <ToastContainer toasts={toasts} removeToast={removeToast} />

      <h1 className="text-2xl font-bold text-[var(--color-text)] mb-2">Settings</h1>
      <p className="text-sm text-[var(--color-text-muted)] mb-8">Manage your organization settings</p>

      {loading ? (
        <div className="space-y-4">
          <div className="skeleton h-12 rounded-lg" />
          <div className="skeleton h-12 rounded-lg" />
        </div>
      ) : (
        <div className="card">
          <h3 className="text-lg font-semibold text-[var(--color-text)] mb-6">Organization</h3>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="label">Organization Name</label>
              <input
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
              />
            </div>
            <div>
              <label className="label">Organization Slug</label>
              <input
                className="input opacity-60"
                value={tenant?.slug || ''}
                disabled
              />
              <p className="text-xs text-[var(--color-text-dim)] mt-1">
                Used for login. Updates automatically when you change the name.
              </p>
            </div>
            <div>
              <label className="label">Created</label>
              <p className="text-sm text-[var(--color-text)]">
                {tenant ? new Date(tenant.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : ''}
              </p>
            </div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
