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
