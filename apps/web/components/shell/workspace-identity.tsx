'use client';

import { workspaceApi, workspaceKeys, type SealView } from '@esk/api-client';
import { roleMay } from '@esk/permissions';
import { ROLE_LABELS, type Me } from '@esk/types';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/session';
import { cn } from '@/lib/utils';

const workspace = workspaceApi(api);

/** The workspace's seals: the barangay's "branding" (DESIGN_BRIEF.md §3). */
export function useSeals(user: Me) {
  const enabled = user.barangay != null && roleMay(user.role, 'workspace.read');
  const query = useQuery({
    queryKey: workspaceKeys.settings,
    queryFn: workspace.settings,
    enabled,
    staleTime: 5 * 60_000,
  });
  const seals = query.data?.seals ?? [];
  return {
    barangay: seals.find((s) => s.kind === 'BARANGAY'),
    sk: seals.find((s) => s.kind === 'SK'),
  };
}

function Seal({ seal, label, size }: { seal?: SealView; label: string; size: number }) {
  if (!seal) {
    // No seal uploaded yet: an empty ring keeps the layout, the setup checklist asks for it.
    return (
      <span
        aria-hidden
        style={{ width: size, height: size }}
        className="border-rule-strong rounded-full border border-dashed"
      />
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- small uploaded image, served by the API
    <img
      src={seal.url}
      alt={label}
      width={size}
      height={size}
      className="rounded-full object-contain"
    />
  );
}

/** Who and where: seals, barangay and place, or the system area for admins. */
export function WorkspaceIdentity({ user, compact = false }: { user: Me; compact?: boolean }) {
  const seals = useSeals(user);
  const b = user.barangay;

  if (!b) {
    return (
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">e-SK Manage</p>
        <p className="text-ink-muted truncate text-xs">
          {user.role === 'MUNICIPAL_ADMIN' && user.municipality
            ? `${ROLE_LABELS[user.role]} · ${user.municipality.name}`
            : ROLE_LABELS[user.role]}
        </p>
      </div>
    );
  }

  const size = compact ? 32 : 40;
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <div className={cn('flex shrink-0', compact ? '-space-x-2' : '-space-x-2.5')}>
        <Seal seal={seals.barangay} label={`Barangay ${b.name} seal`} size={size} />
        <Seal seal={seals.sk} label={`SK ${b.name} seal`} size={size} />
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm leading-tight font-semibold">SK Barangay {b.name}</p>
        <p className="text-ink-muted truncate text-xs">
          {[b.municipality, b.province].filter(Boolean).join(', ')}
        </p>
      </div>
    </div>
  );
}
