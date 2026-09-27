/**
 * Reusable modal for adding and editing users with perfect viewport centering.
 */

import { useState, useEffect, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import client from '../api/client';
import type { User, UserCreateRequest, UserUpdateRequest } from '../types';

interface UserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  userToEdit?: User | null;
  isOwner?: boolean;
  onToast: (message: string, type: 'success' | 'error') => void;
}

export default function UserModal({
  isOpen,
  onClose,
  onSuccess,
  userToEdit,
  isOwner = false,
  onToast,
}: UserModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'MEMBER' | 'ADMIN'>('MEMBER');
  const [submitting, setSubmitting] = useState(false);

  // Sync state on open / userToEdit change
  useEffect(() => {
    if (userToEdit) {
      setName(userToEdit.name || '');
      setEmail(userToEdit.email || '');
      setPassword('');
      setRole((userToEdit.role as 'MEMBER' | 'ADMIN') || 'MEMBER');
    } else {
      setName('');
      setEmail('');
      setPassword('');
      setRole('MEMBER');
    }
  }, [userToEdit, isOpen]);

  // Handle Escape key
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

    const trimmedName = name.trim();
    if (!trimmedName) {
      onToast('User name is required', 'error');
      return;
    }

    if (!userToEdit) {
      const trimmedEmail = email.trim();
      if (!trimmedEmail) {
        onToast('Email is required', 'error');
        return;
      }
      if (password.length < 8) {
        onToast('Password must be at least 8 characters', 'error');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (userToEdit) {
        const patchData: UserUpdateRequest = { name: trimmedName };
        if (role !== userToEdit.role) {
          patchData.role = role;
        }
        await client.patch(`/users/${userToEdit.id}`, patchData);
        onToast('User updated successfully', 'success');
      } else {
        const createData: UserCreateRequest = {
          name: trimmedName,
          email: email.trim(),
          password,
          role,
        };
        await client.post('/users/', createData);
        onToast('User created successfully', 'success');
      }

      onSuccess();
      onClose();
    } catch (err: unknown) {
      let errorMsg = 'Failed to save user';
      if (typeof err === 'object' && err !== null && 'response' in err) {
        const axiosErr = err as { response?: { data?: { detail?: unknown } } };
        const detail = axiosErr.response?.data?.detail;
        if (typeof detail === 'string') {
          errorMsg = detail;
        } else if (Array.isArray(detail)) {
          errorMsg =
            detail
              .map((d: { msg?: string; message?: string }) => d.msg || d.message)
              .filter(Boolean)
              .join(', ') || errorMsg;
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
        className="modal max-w-md w-full p-0 overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-2.5">
            <span className="text-xl">{userToEdit ? '✏️' : '👥'}</span>
            <h2 className="text-lg font-bold text-[var(--color-text)]">
              {userToEdit ? 'Edit User' : 'Add New User'}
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

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <div>
            <label className="label">
              Full Name <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              className="input w-full"
              placeholder="e.g. Alex Morgan"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              required
            />
          </div>

          {!userToEdit ? (
            <>
              <div>
                <label className="label">
                  Email Address <span className="text-red-400">*</span>
                </label>
                <input
                  type="email"
                  className="input w-full"
                  placeholder="alex@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="label">
                  Temporary Password <span className="text-red-400">*</span>
                </label>
                <input
                  type="password"
                  className="input w-full"
                  placeholder="Min. 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={8}
                  required
                />
                <p className="text-xs text-[var(--color-text-dim)] mt-1">
                  At least 8 characters
                </p>
              </div>
            </>
          ) : (
            <div>
              <label className="label">Email Address</label>
              <input
                type="email"
                className="input w-full opacity-60 cursor-not-allowed"
                value={email}
                disabled
              />
              <p className="text-xs text-[var(--color-text-dim)] mt-1">
                Email cannot be modified
              </p>
            </div>
          )}

          <div>
            <label className="label">Role</label>
            <select
              className="select w-full"
              value={role}
              onChange={(e) => setRole(e.target.value as 'MEMBER' | 'ADMIN')}
            >
              <option value="MEMBER">Member (Standard Access)</option>
              {isOwner && <option value="ADMIN">Admin (Manage Team & Tasks)</option>}
            </select>
          </div>

          {/* Footer */}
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
                : userToEdit
                ? 'Save Changes'
                : 'Create User'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
