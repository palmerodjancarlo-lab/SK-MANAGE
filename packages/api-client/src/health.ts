import type { ApiItem, HealthStatus } from '@esk/types';
import { queryOptions, useQuery } from '@tanstack/react-query';
import type { ApiClient } from './client.js';

export const healthKeys = {
  all: ['health'] as const,
};

/** `GET /health`. A database outage answers 503, which arrives as an ApiError. */
export function healthQuery(client: ApiClient) {
  return queryOptions({
    queryKey: healthKeys.all,
    queryFn: () => client.request<ApiItem<HealthStatus>>('/health').then((res) => res.data),
    staleTime: 30_000,
    retry: false,
  });
}

export function useHealth(client: ApiClient) {
  return useQuery(healthQuery(client));
}
