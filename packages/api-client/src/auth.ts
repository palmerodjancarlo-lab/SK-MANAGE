import type { ApiItem, Me, Role, Session } from '@esk/types';
import type {
  AcceptInviteInput,
  ChangeEmailInput,
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  ResetPasswordInput,
  VerifyCodeInput,
} from '@esk/validation';
import type { ApiClient } from './client.js';
import { get, send } from './http.js';

/** What an invite link is for, shown before the account is created. */
export interface InvitePreview {
  email: string;
  role: Role;
  firstName: string | null;
  lastName: string | null;
  expiresAt: string;
  workspace: { name: string; municipality: string; province: string | null } | null;
  accountExists: boolean;
}

export interface ProfileInput {
  firstName?: string;
  middleName?: string | null;
  lastName?: string;
  suffix?: string | null;
  contactNumber?: string | null;
}

const data = <T>(res: ApiItem<T>) => res.data;

/** Sign-in and account endpoints (`/auth/*`). */
export function authApi(client: ApiClient) {
  return {
    login: (input: LoginInput) =>
      send<ApiItem<Session>>(client, 'POST', '/auth/login', input).then(data),
    /** Uses the refresh cookie; rotates it. */
    refresh: () => send<ApiItem<Session>>(client, 'POST', '/auth/refresh').then(data),
    logout: () => send<void>(client, 'POST', '/auth/logout'),
    me: () => get<ApiItem<Me>>(client, '/auth/me').then(data),
    updateProfile: (input: ProfileInput) =>
      send<ApiItem<Me>>(client, 'PATCH', '/auth/me', input).then(data),

    forgotPassword: (input: ForgotPasswordInput) =>
      send<{ message: string }>(client, 'POST', '/auth/password/forgot', input),
    resetPassword: (input: ResetPasswordInput) =>
      send<void>(client, 'POST', '/auth/password/reset', input),
    /** Other browsers are signed out; this one gets a new session. */
    changePassword: (input: ChangePasswordInput) =>
      send<ApiItem<Session>>(client, 'POST', '/auth/password/change', input).then(data),

    sendVerification: () => send<{ message: string }>(client, 'POST', '/auth/email/verify/send'),
    verifyEmail: (input: VerifyCodeInput) =>
      send<ApiItem<Me>>(client, 'POST', '/auth/email/verify', input).then(data),
    /** A code goes to the new address; `pendingEmail` shows until it is confirmed. */
    changeEmail: (input: ChangeEmailInput) =>
      send<ApiItem<Me>>(client, 'POST', '/auth/email/change', input).then(data),
    confirmEmailChange: (input: VerifyCodeInput) =>
      send<ApiItem<Me>>(client, 'POST', '/auth/email/change/confirm', input).then(data),
    cancelEmailChange: () => send<void>(client, 'DELETE', '/auth/email/change'),

    previewInvite: (token: string) =>
      get<ApiItem<InvitePreview>>(client, `/auth/invites/${encodeURIComponent(token)}`).then(data),
    acceptInvite: (input: AcceptInviteInput) =>
      send<ApiItem<Session>>(client, 'POST', '/auth/invites/accept', input).then(data),
  };
}

export const authKeys = {
  me: ['auth', 'me'] as const,
  invite: (token: string) => ['auth', 'invite', token] as const,
};
