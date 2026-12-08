import type { OnboardingStatus, WorkspaceStatus } from '@esk/types';
import { Stamp } from '@/components/ui/stamp';

const REQUEST = {
  PENDING: { tone: 'warn', label: 'For review' },
  APPROVED: { tone: 'ok', label: 'Approved' },
  REJECTED: { tone: 'danger', label: 'Rejected' },
} as const;

/** A request to open a workspace: FOR REVIEW, APPROVED or REJECTED. */
export function RequestStamp({ status }: { status: OnboardingStatus }) {
  const { tone, label } = REQUEST[status];
  return <Stamp tone={tone}>{label}</Stamp>;
}

const WORKSPACE = {
  PENDING: { tone: 'info', label: 'Pending' },
  ACTIVE: { tone: 'ok', label: 'Active' },
  SUSPENDED: { tone: 'danger', label: 'Suspended' },
} as const;

export function WorkspaceStamp({ status }: { status: WorkspaceStatus }) {
  const { tone, label } = WORKSPACE[status];
  return <Stamp tone={tone}>{label}</Stamp>;
}
