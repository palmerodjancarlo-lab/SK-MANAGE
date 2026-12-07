import type { Role } from './enums.js';

/** Response shapes (PROJECT_PLAN.md §7). */

export interface ApiItem<T> {
  data: T;
}

export interface ListMeta {
  page: number;
  limit: number;
  total: number;
}

export interface ApiList<T> {
  data: T[];
  meta: ListMeta;
}

export interface ApiErrorBody {
  statusCode: number;
  message: string;
  errors?: Array<{ path: string; message: string }>;
}

export interface HealthStatus {
  status: 'ok' | 'degraded';
  database: 'up' | 'down';
  uptimeSeconds: number;
  time: string;
}

// ── Sign-in (GET /auth/me, login, refresh, accept invite) ─────────────

/** The signed-in account and its workspace. */
export interface Me {
  id: string;
  email: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  suffix: string | null;
  role: Role;
  contactNumber: string | null;
  emailVerified: boolean;
  /** An email change waiting for its code. */
  pendingEmail: string | null;
  municipality: { id: string; name: string } | null;
  barangay: {
    id: string;
    name: string;
    slug: string | null;
    psgcCode: string;
    workspaceStatus: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | null;
    setupCompleted: boolean;
    municipality: string;
    province: string | null;
  } | null;
}

/** What login, refresh and accepting an invite answer. The refresh token is a cookie. */
export interface Session {
  accessToken: string;
  /** Seconds. */
  expiresIn: number;
  user: Me;
}
