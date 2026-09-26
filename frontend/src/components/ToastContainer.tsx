/**
 * Toast notification container component.
 */

import type { Toast } from '../hooks/useToast';

interface Props {
  toasts: Toast[];
  removeToast: (id: string) => void;
}

export default function ToastContainer({ toasts, removeToast }: Props) {
  if (toasts.length === 0) return null;

  return (
    <div className="toast-container">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast ${toast.type === 'success' ? 'toast-success' : 'toast-error'} flex items-center justify-between`}
          onClick={() => removeToast(toast.id)}
        >
          <span>{toast.message}</span>
          <button className="ml-3 text-current opacity-60 hover:opacity-100 transition-opacity">
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
