/* TypeScript types matching the backend schemas */

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface User {
  id: string;
  tenant_id: string;
  name: string;
  email: string;
  role: 'OWNER' | 'ADMIN' | 'MEMBER';
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  created_at: string;
  updated_at: string;
}

export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'COMPLETED';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface Task {
  id: string;
  tenant_id: string;
  user_id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  created_at: string;
  updated_at: string;
  assigned_user_name: string | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export interface DashboardStats {
  total_tasks: number;
  todo: number;
  in_progress: number;
  completed: number;
  high_priority: number;
}

export interface RegisterRequest {
  organization_name: string;
  name: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
  tenant_slug: string;
}

export interface TaskCreateRequest {
  title: string;
  description?: string;
  priority?: TaskPriority;
  status?: TaskStatus;
  due_date?: string;
  assigned_to?: string;
}

export interface TaskPatchRequest {
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  due_date?: string;
  assigned_to?: string;
}

export interface UserCreateRequest {
  name: string;
  email: string;
  password: string;
  role?: 'OWNER' | 'ADMIN' | 'MEMBER';
}

export interface UserUpdateRequest {
  name?: string;
  role?: 'OWNER' | 'ADMIN' | 'MEMBER';
  is_active?: boolean;
}

export interface MessageResponse {
  message: string;
}
