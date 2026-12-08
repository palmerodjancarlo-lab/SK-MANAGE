import type { ApiItem } from '@esk/types';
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
  settings: {
    fiscalYear: number;
    skFundAmount: string | null;
    areaLabel: 'Sitio' | 'Purok';
    resolutionNumberFormat: string;
    minutesNumberFormat: string;
    programNumberFormat: string;
    documentNumberFormat: string;
    psLimitPercent: string;
    trainingLimitPercent: string;
    capitalOutlayMinimum: string;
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

export const workspaceKeys = {
  all: ['workspace'] as const,
  settings: ['workspace', 'settings'] as const,
  setup: ['workspace', 'setup'] as const,
};
