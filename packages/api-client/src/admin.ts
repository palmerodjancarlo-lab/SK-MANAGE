import type {
  ApiItem,
  ApiList,
  OfficialPosition,
  OnboardingStatus,
  Role,
  WorkspaceStatus,
} from '@esk/types';
import type { ApiClient } from './client.js';
import { get, query, send } from './http.js';

/** Where a barangay is, as the admin lists show it. */
export interface PlaceView {
  id: string;
  name: string;
  psgcCode: string;
  municipality: { id: string; name: string; province: { name: string } | null };
}

/** A request to open a workspace (GET /admin/onboarding). */
export interface OnboardingRequestView {
  id: string;
  barangayId: string;
  municipalityId: string;
  requesterName: string;
  requesterEmail: string;
  requesterPhone: string | null;
  position: OfficialPosition;
  proofFileId: string | null;
  message: string | null;
  status: OnboardingStatus;
  reviewedById: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
  updatedAt: string;
  barangay: PlaceView;
}

/** The invite an approval sent to the requester (detail views only). */
export interface ApprovalInviteView {
  id: string;
  /** OPEN and EXPIRED can be sent again; ACCEPTED means the official signed up. */
  state: 'OPEN' | 'EXPIRED' | 'ACCEPTED' | 'CANCELLED';
  expiresAt: string;
  acceptedAt: string | null;
}

/** GET /admin/onboarding/:id: the request and, once approved, its invite. */
export interface OnboardingRequestDetail extends OnboardingRequestView {
  invite: ApprovalInviteView | null;
}

export interface ApprovalResult {
  workspace: { id: string; slug: string };
  inviteId: string;
  /** False when the invite email could not be sent; the invite can be resent. */
  emailSent: boolean;
}

/** A barangay that has a workspace (GET /admin/workspaces). */
export interface WorkspaceView {
  id: string;
  psgcCode: string;
  name: string;
  slug: string | null;
  workspaceStatus: WorkspaceStatus;
  setupCompletedAt: string | null;
  createdAt: string;
  municipality: {
    id: string;
    name: string;
    province: { name: string } | null;
    region: { name: string };
  };
}

export interface WorkspaceDetailView extends WorkspaceView {
  activeAccounts: number;
  activeOfficials: number;
  /** The approved request that opened it, and its invite. */
  onboarding: {
    requestId: string;
    requesterEmail: string;
    invite: ApprovalInviteView | null;
  } | null;
}

/** A super administrator or municipal admin (GET /admin/accounts). */
export interface SystemAccountView {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'SUPER_ADMIN' | 'MUNICIPAL_ADMIN';
  isActive: boolean;
  lockedUntil: string | null;
  createdAt: string;
  municipality: { id: string; name: string; province: { name: string } | null } | null;
}

/** An open invite (not accepted, not cancelled, not expired). */
export interface InviteView {
  id: string;
  email: string;
  role: Role;
  firstName: string | null;
  lastName: string | null;
  officialId: string | null;
  expiresAt: string;
  createdAt: string;
  invitedById: string | null;
}

export interface InviteSent {
  id: string;
  /** False when the email could not be sent; the invite can be resent. */
  emailSent: boolean;
}

export interface SystemInviteInput {
  email: string;
  role: 'SUPER_ADMIN' | 'MUNICIPAL_ADMIN';
  municipalityId?: string | null;
  firstName?: string | null;
  lastName?: string | null;
}

/** One entry of the Audit Logs. */
export interface AuditLogView {
  id: string;
  barangayId: string | null;
  actorId: string | null;
  actorRole: Role | null;
  action: string;
  entity: string;
  entityId: string | null;
  before: unknown;
  after: unknown;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
  actor: { id: string; firstName: string; lastName: string; email: string } | null;
  /** The workspace it happened in; null for system actions. */
  barangay: { id: string; name: string; municipality: { name: string } } | null;
}

export interface ListParams {
  page?: number;
  limit?: number;
  search?: string;
  order?: 'asc' | 'desc';
}

export interface AuditLogParams extends ListParams {
  action?: string;
  entity?: string;
  actorId?: string;
  barangayId?: string;
  /** YYYY-MM-DD, Manila days. */
  from?: string;
  to?: string;
}

const data = <T>(res: ApiItem<T>) => res.data;

/** Super and municipal administrators (`/admin/*`). */
export function adminApi(client: ApiClient) {
  return {
    requests: (params: ListParams & { status?: OnboardingStatus }) =>
      get<ApiList<OnboardingRequestView>>(client, `/admin/onboarding${query({ ...params })}`),
    request: (id: string) =>
      get<ApiItem<OnboardingRequestDetail>>(client, `/admin/onboarding/${id}`).then(data),
    /** The oath or appointment file; reviewers only, so it is fetched with the token. */
    proof: (id: string) => client.blob(`/admin/onboarding/${id}/proof`),
    approve: (id: string) =>
      send<ApiItem<ApprovalResult>>(client, 'POST', `/admin/onboarding/${id}/approve`).then(data),
    reject: (id: string, reason: string) =>
      send<void>(client, 'POST', `/admin/onboarding/${id}/reject`, { reason }),
    /** A new link for the requester; the old one stops working. */
    resendApprovalInvite: (id: string) =>
      send<ApiItem<InviteSent>>(client, 'POST', `/admin/onboarding/${id}/resend-invite`).then(data),

    workspaces: (params: ListParams & { status?: WorkspaceStatus; municipalityId?: string }) =>
      get<ApiList<WorkspaceView>>(client, `/admin/workspaces${query({ ...params })}`),
    workspace: (id: string) =>
      get<ApiItem<WorkspaceDetailView>>(client, `/admin/workspaces/${id}`).then(data),
    suspend: (id: string, reason: string) =>
      send<ApiItem<WorkspaceDetailView>>(client, 'POST', `/admin/workspaces/${id}/suspend`, {
        reason,
      }).then(data),
    reactivate: (id: string, reason: string) =>
      send<ApiItem<WorkspaceDetailView>>(client, 'POST', `/admin/workspaces/${id}/reactivate`, {
        reason,
      }).then(data),

    accounts: (params: ListParams) =>
      get<ApiList<SystemAccountView>>(client, `/admin/accounts${query({ ...params })}`),
    invites: () => get<ApiItem<InviteView[]>>(client, '/admin/invites').then(data),
    invite: (input: SystemInviteInput) =>
      send<ApiItem<InviteSent>>(client, 'POST', '/admin/invites', input).then(data),
    resendInvite: (id: string) =>
      send<ApiItem<InviteSent>>(client, 'POST', `/admin/invites/${id}/resend`).then(data),
    cancelInvite: (id: string) => send<void>(client, 'DELETE', `/admin/invites/${id}`),

    auditLogs: (params: AuditLogParams) =>
      get<ApiList<AuditLogView>>(client, `/admin/audit-logs${query({ ...params })}`),
  };
}

export const adminKeys = {
  all: ['admin'] as const,
  requests: (params: object) => ['admin', 'requests', params] as const,
  request: (id: string) => ['admin', 'request', id] as const,
  proof: (id: string) => ['admin', 'proof', id] as const,
  workspaces: (params: object) => ['admin', 'workspaces', params] as const,
  workspace: (id: string) => ['admin', 'workspace', id] as const,
  invites: ['admin', 'invites'] as const,
  accounts: (params: object) => ['admin', 'accounts', params] as const,
  auditLogs: (params: object) => ['admin', 'audit-logs', params] as const,
};
