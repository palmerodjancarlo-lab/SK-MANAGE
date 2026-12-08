import { listKeyToSlug, type ApiItem, type ListKey } from '@esk/types';
import type { BudgetSettingsInput, WorkspaceSettingsInput } from '@esk/validation';
import type { ApiClient } from './client.js';
import { get, send } from './http.js';

export type SealKindName = 'BARANGAY' | 'SK' | 'MUNICIPALITY';

export interface SealView {
  kind: SealKindName;
  fileId: string;
  updatedAt: string;
  /** Public image URL on this origin, e.g. /api/v1/files/:id. */
  url: string;
}

/** GET /workspace/settings. Money and percentages are 2-decimal strings. */
export interface WorkspaceSettingsView {
  workspace: {
    id: string;
    psgcCode: string;
    name: string;
    slug: string | null;
    workspaceStatus: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | null;
    setupCompletedAt: string | null;
    municipality: string;
    province: string | null;
    region: string;
  };
  /**
   * The money settings (SK fund amount and limits) are left out for roles without
   * `budget.settings.read`: the workspace administrator.
   */
  settings: {
    fiscalYear: number;
    skFundAmount?: string | null;
    areaLabel: 'Sitio' | 'Purok';
    resolutionNumberFormat: string;
    minutesNumberFormat: string;
    programNumberFormat: string;
    documentNumberFormat: string;
    psLimitPercent?: string;
    trainingLimitPercent?: string;
    capitalOutlayMinimum?: string;
    contactEmail: string | null;
    contactPhone: string | null;
    officeAddress: string | null;
    facebookUrl: string | null;
    updatedAt: string;
  };
  seals: SealView[];
}

/** One item of the setup checklist (GET /workspace/setup). */
export interface SetupStep {
  /** seal-barangay, seal-sk, seal-municipality, council, sitios, fiscal-year, sk-fund, officials */
  key: string;
  label: string;
  done: boolean;
  /** Needed before the setup can be finished. */
  required: boolean;
}

export interface SetupStatus {
  steps: SetupStep[];
  completedAt: string | null;
  canComplete: boolean;
}

const data = <T>(res: ApiItem<T>) => res.data;

/** The signed-in official's own workspace (`/workspace/*`). */
export function workspaceApi(client: ApiClient) {
  return {
    settings: () => get<ApiItem<WorkspaceSettingsView>>(client, '/workspace/settings').then(data),
    updateSettings: (input: WorkspaceSettingsInput) =>
      send<ApiItem<WorkspaceSettingsView>>(client, 'PATCH', '/workspace/settings', input).then(
        data,
      ),
    updateBudgetSettings: (input: BudgetSettingsInput) =>
      send<ApiItem<WorkspaceSettingsView>>(
        client,
        'PATCH',
        '/workspace/settings/budget',
        input,
      ).then(data),
    setup: () => get<ApiItem<SetupStatus>>(client, '/workspace/setup').then(data),
    completeSetup: () =>
      send<ApiItem<SetupStatus>>(client, 'POST', '/workspace/setup/complete').then(data),
    lists: () => get<ApiItem<ListItemView[]>>(client, '/workspace/lists').then(data),
    addListItem: (key: ListKey, label: string) =>
      send<ApiItem<ListItemView>>(client, 'POST', `/workspace/lists/${listKeyToSlug(key)}`, {
        label,
      }).then(data),
    updateListItem: (id: string, input: { label?: string; isHidden?: boolean }) =>
      send<ApiItem<ListItemView>>(client, 'PATCH', `/workspace/list-items/${id}`, input).then(data),
    reorderList: (key: ListKey, ids: string[]) =>
      send<ApiItem<ListItemView[]>>(client, 'PUT', `/workspace/lists/${listKeyToSlug(key)}/order`, {
        ids,
      }).then(data),
    removeListItem: (id: string) => send<void>(client, 'DELETE', `/workspace/list-items/${id}`),
    uploadSeal: (kind: SealKindName, file: File) => {
      const form = new FormData();
      form.append('file', file);
      return send<ApiItem<SealView>>(
        client,
        'PUT',
        `/workspace/seals/${kind.toLowerCase()}`,
        form,
      ).then(data);
    },
  };
}

/** One item of a workspace list (sitios, program categories…). */
export interface ListItemView {
  id: string;
  listKey: ListKey;
  label: string;
  sortOrder: number;
  /** Hidden: not offered for new records, still shown on old ones. */
  isHidden: boolean;
  /** Built in: can be renamed or hidden, not removed. */
  isLocked: boolean;
}

export const workspaceKeys = {
  all: ['workspace'] as const,
  lists: ['workspace', 'lists'] as const,
  settings: ['workspace', 'settings'] as const,
  setup: ['workspace', 'setup'] as const,
};
