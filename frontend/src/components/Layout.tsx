/**
 * Layout wrapper with responsive collapsible sidebar and persistent top navbar.
 */

import { useState, useEffect } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import Sidebar from './Sidebar';
import TaskModal from './TaskModal';
import ToastContainer from './ToastContainer';
import { useToast } from '../hooks/useToast';

export default function Layout() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const { toasts, addToast, removeToast } = useToast();

  // Sidebar open/close state — defaults to true on wide screens
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    const saved = localStorage.getItem('taskflow_sidebar_open');
    if (saved !== null) {
      return saved === 'true';
    }
    return typeof window !== 'undefined' ? window.innerWidth >= 1024 : true;
  });

  // Global task creation modal state
  const [globalCreateOpen, setGlobalCreateOpen] = useState(false);

  // Persist sidebar state
  useEffect(() => {
    localStorage.setItem('taskflow_sidebar_open', String(sidebarOpen));
  }, [sidebarOpen]);

  // Handle responsive resizing
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 1024 && sidebarOpen) {
        // Automatically close on small screens to prevent overlap
        setSidebarOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [sidebarOpen]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-mesh">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-primary animate-pulse flex items-center justify-center text-white text-2xl font-bold">
            ✓
          </div>
          <p className="text-[var(--color-text-muted)] text-sm">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const toggleSidebar = () => {
    setSidebarOpen((prev) => !prev);
  };

  const handleTaskCreated = () => {
    // Notify child components (Dashboard, Tasks) to refresh
    window.dispatchEvent(new CustomEvent('task-updated'));
  };

  return (
    <div className="min-h-screen bg-gradient-mesh relative flex flex-col">
      <ToastContainer toasts={toasts} removeToast={removeToast} />

      {/* Collapsible Sidebar */}
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col transition-all duration-300 ease-in-out ${
          sidebarOpen ? 'lg:ml-64' : 'ml-0'
        }`}
      >
        {/* Sticky Top Bar with Toggle and Quick Actions */}
        <header className="sticky top-0 z-20 glass-strong border-b border-[var(--color-border)] px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Left side: Open / Close Sidebar toggle button */}
            <button
              onClick={toggleSidebar}
              className="p-2 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)] hover:text-white hover:border-[var(--color-primary-500)] hover:bg-[var(--color-surface-hover)] transition-all shadow-sm flex items-center justify-center"
              title={sidebarOpen ? 'Close Menu' : 'Open Menu'}
              aria-label={sidebarOpen ? 'Close Menu' : 'Open Menu'}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                {sidebarOpen ? (
                  // Close / Collapse icon
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
                ) : (
                  // Hamburger / Open icon
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>

            <span className="text-sm font-semibold text-[var(--color-text)] hidden sm:inline-block">
              {sidebarOpen ? 'Menu' : 'TaskFlow'}
            </span>
          </div>

          {/* Right side: Create Task button and User Info */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setGlobalCreateOpen(true)}
              className="btn btn-primary text-sm py-2 px-3 sm:px-4 flex items-center gap-2 shadow-md hover:shadow-lg transition-all"
              title="Create new task"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              <span>Create Task</span>
            </button>

            <div className="flex items-center gap-2 pl-2 border-l border-[var(--color-border)]">
              <div className="w-8 h-8 rounded-full bg-gradient-primary flex items-center justify-center text-white text-xs font-bold">
                {user?.name?.[0]?.toUpperCase() || '?'}
              </div>
              <span className="text-xs font-medium text-[var(--color-text-muted)] hidden md:inline-block max-w-[120px] truncate">
                {user?.name}
              </span>
            </div>
          </div>
        </header>

        {/* Routed Page Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>

      {/* Global Create Task Modal */}
      <TaskModal
        isOpen={globalCreateOpen}
        onClose={() => setGlobalCreateOpen(false)}
        onSuccess={handleTaskCreated}
        onToast={addToast}
      />
    </div>
  );
}
