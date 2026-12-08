import type { ApiItem, OnboardingStatus, WorkspaceStatus } from '@esk/types';
import type { ApiClient } from './client.js';
import { get, query, send } from './http.js';

export interface RegionView {
  id: string;
  psgcCode: string;
  name: string;
}

export interface ProvinceView extends RegionView {
  kind: string;
  regionId: string;
}

export interface MunicipalityView extends RegionView {
  kind: string;
  provinceId: string | null;
  regionId: string;
}

/** A barangay, with its workspace if it has one (PENDING: a request is under review). */
export interface BarangayOption extends RegionView {
  workspace: { status: WorkspaceStatus; slug: string | null } | null;
}

/** POST /onboarding answers with the new request. */
export interface OnboardingReceipt {
  id: string;
  status: OnboardingStatus;
  createdAt: string;
}

const data = <T>(res: ApiItem<T>) => res.data;

/** Public PSGC pickers and the request to open a workspace (no sign-in). */
export function publicApi(client: ApiClient) {
  return {
    regions: () => get<ApiItem<RegionView[]>>(client, '/locations/regions').then(data),
    provinces: (regionId: string) =>
      get<ApiItem<ProvinceView[]>>(client, `/locations/provinces${query({ regionId })}`).then(data),
    /** By province, or by region for regions without provinces (e.g. NCR). */
    municipalities: (where: { provinceId?: string; regionId?: string }) =>
      get<ApiItem<MunicipalityView[]>>(client, `/locations/municipalities${query(where)}`).then(
        data,
      ),
    barangays: (municipalityId: string) =>
      get<ApiItem<BarangayOption[]>>(
        client,
        `/locations/barangays${query({ municipalityId })}`,
      ).then(data),
    /** Multipart: the request fields and the `proof` file. */
    requestWorkspace: (form: FormData) =>
      send<ApiItem<OnboardingReceipt>>(client, 'POST', '/onboarding', form).then(data),
  };
}

export const locationKeys = {
  regions: ['locations', 'regions'] as const,
  provinces: (regionId: string) => ['locations', 'provinces', regionId] as const,
  municipalities: (parentId: string) => ['locations', 'municipalities', parentId] as const,
  barangays: (municipalityId: string) => ['locations', 'barangays', municipalityId] as const,
};
