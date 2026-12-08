'use client';

import { adminKeys, type InviteView, type SystemAccountView } from '@esk/api-client';
import { ROLE_LABELS } from '@esk/types';
import { systemInviteSchema } from '@esk/validation';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { PlacePicker, type PlaceChoice } from '@/components/place-picker';
import { Require } from '@/components/shell/require';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { columnsFor, DataTable, EmptyState } from '@/components/ui/data-table';
import { Field } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Stamp } from '@/components/ui/stamp';
import { admin } from '@/lib/api';
import { formatManilaDate } from '@/lib/format';
import { applyApiErrors, errorMessage, useZodForm } from '@/lib/forms';

type Sent = { email: string; emailSent: boolean; resent?: boolean };

function SentNotice({ sent }: { sent: Sent }) {
  return sent.emailSent ? (
    <Notice tone="ok" title={sent.resent ? 'Invite sent again' : 'Invite sent'}>
      <strong>{sent.email}</strong> has 7 days to open the link and create the account.
    </Notice>
  ) : (
    <Notice tone="warn" title="The invite email was not sent">
      The invite to <strong>{sent.email}</strong> is saved, but the email could not be sent. Use
      Send again below.
    </Notice>
  );
}

function InviteForm({ onSent }: { onSent: (sent: Sent) => void }) {
  const queryClient = useQueryClient();
  const [place, setPlace] = useState<PlaceChoice>({});
  const [problem, setProblem] = useState<string | null>(null);
  const form = useZodForm(systemInviteSchema, {
    defaultValues: {
      email: '',
      role: 'MUNICIPAL_ADMIN',
      municipalityId: null,
      firstName: '',
      lastName: '',
    },
  });
  const { errors, isSubmitting } = form.formState;
  const role = form.watch('role');

  const submit = form.handleSubmit(async (values) => {
    setProblem(null);
    try {
      const result = await admin.invite({
        ...values,
        municipalityId: values.role === 'MUNICIPAL_ADMIN' ? values.municipalityId : null,
      });
      onSent({ email: values.email, emailSent: result.emailSent });
      form.reset();
      setPlace({});
      await queryClient.invalidateQueries({ queryKey: adminKeys.invites });
    } catch (error) {
      setProblem(applyApiErrors(form, error));
    }
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {problem && <Notice tone="danger">{problem}</Notice>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" inputMode="email" autoComplete="off" {...form.register('email')} />
        </Field>
        <Field
          label="Role"
          hint={
            role === 'SUPER_ADMIN'
              ? 'Sees and manages every workspace.'
              : 'Reviews requests and sees workspaces in one municipality.'
          }
          error={errors.role?.message}
        >
          <Select {...form.register('role')}>
            <option value="MUNICIPAL_ADMIN">{ROLE_LABELS.MUNICIPAL_ADMIN}</option>
            <option value="SUPER_ADMIN">{ROLE_LABELS.SUPER_ADMIN}</option>
          </Select>
        </Field>
      </div>
      {role === 'MUNICIPAL_ADMIN' && (
        <PlacePicker
          depth="municipality"
          value={place}
          onChange={(next) => {
            setPlace(next);
            form.setValue('municipalityId', next.municipalityId ?? null, {
              shouldValidate: form.formState.isSubmitted,
            });
          }}
          errors={{ municipalityId: errors.municipalityId?.message }}
        />
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" optional error={errors.firstName?.message}>
          <Input autoComplete="off" {...form.register('firstName')} />
        </Field>
        <Field
          label="Last name"
          optional
          hint="They can change their name when they sign up."
          error={errors.lastName?.message}
        >
          <Input autoComplete="off" {...form.register('lastName')} />
        </Field>
      </div>
      <Button type="submit" className="w-full sm:w-auto" disabled={isSubmitting}>
        {isSubmitting ? 'Sending invite…' : 'Send invite'}
      </Button>
    </form>
  );
}

function InviteRow({ invite, onSent }: { invite: InviteView; onSent: (sent: Sent) => void }) {
  const queryClient = useQueryClient();
  const [cancelling, setCancelling] = useState(false);
  const resend = useMutation({
    mutationFn: () => admin.resendInvite(invite.id),
    onSuccess: async (result) => {
      onSent({ email: invite.email, emailSent: result.emailSent, resent: true });
      await queryClient.invalidateQueries({ queryKey: adminKeys.invites });
    },
  });
  const name = [invite.firstName, invite.lastName].filter(Boolean).join(' ');

  return (
    <li className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:px-5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{name || invite.email}</p>
        <p className="text-ink-muted text-xs">
          {name && <>{invite.email} · </>}
          {ROLE_LABELS[invite.role]} · link works until{' '}
          <span className="tabular-nums">{formatManilaDate(invite.expiresAt)}</span>
        </p>
        {resend.isError && (
          <p className="text-danger mt-1 text-xs" role="alert">
            {errorMessage(resend.error)}
          </p>
        )}
      </div>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          size="sm"
          className="h-11 sm:h-9"
          disabled={resend.isPending}
          onClick={() => resend.mutate()}
        >
          {resend.isPending ? 'Sending…' : 'Send again'}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="h-11 sm:h-9"
          onClick={() => setCancelling(true)}
        >
          Cancel invite
        </Button>
      </div>
      <ConfirmDialog
        open={cancelling}
        onOpenChange={setCancelling}
        title="Cancel this invite?"
        confirmLabel="Cancel invite"
        busyLabel="Cancelling…"
        onConfirm={async () => {
          await admin.cancelInvite(invite.id);
          await queryClient.invalidateQueries({ queryKey: adminKeys.invites });
        }}
      >
        <p>
          The link sent to <strong>{invite.email}</strong> stops working. You can invite them again
          later.
        </p>
      </ConfirmDialog>
    </li>
  );
}

function OpenInvites({ onSent }: { onSent: (sent: Sent) => void }) {
  const invites = useQuery({ queryKey: adminKeys.invites, queryFn: admin.invites });
  return (
    <section aria-labelledby="open-invites" className="border-rule bg-surface rounded-panel border">
      <h2 id="open-invites" className="border-rule border-b px-4 py-3 text-base sm:px-5">
        Invites not yet accepted
      </h2>
      {invites.isPending && (
        <div className="space-y-2 px-4 py-4 sm:px-5" aria-busy="true" aria-label="Loading">
          <span className="bg-rule/60 rounded-control block h-4 w-2/3" />
          <span className="bg-rule/40 rounded-control block h-3 w-1/2" />
        </div>
      )}
      {invites.isError && (
        <div className="p-4 sm:p-5">
          <Notice tone="danger">{errorMessage(invites.error)}</Notice>
        </div>
      )}
      {invites.data?.length === 0 && (
        <div className="px-4 py-6 sm:px-5">
          <EmptyState title="No open invites.">
            An invite stays here until it is accepted, cancelled or runs out after 7 days.
          </EmptyState>
        </div>
      )}
      {invites.data && invites.data.length > 0 && (
        <ul className="divide-rule divide-y">
          {invites.data.map((invite) => (
            <InviteRow key={invite.id} invite={invite} onSent={onSent} />
          ))}
        </ul>
      )}
    </section>
  );
}

const column = columnsFor<SystemAccountView>();

function status(account: SystemAccountView) {
  if (!account.isActive) return <Stamp tone="neutral">Inactive</Stamp>;
  if (account.lockedUntil && new Date(account.lockedUntil) > new Date()) {
    return <Stamp tone="warn">Locked</Stamp>;
  }
  return <Stamp tone="ok">Active</Stamp>;
}

const scope = (account: SystemAccountView) =>
  account.municipality
    ? [account.municipality.name, account.municipality.province?.name].filter(Boolean).join(', ')
    : 'Every workspace';

const COLUMNS = [
  column.accessor('lastName', {
    header: 'Name',
    cell: ({ row }) => (
      <>
        <span className="block font-medium">
          {row.original.firstName} {row.original.lastName}
        </span>
        <span className="text-ink-muted block text-xs wrap-break-word">{row.original.email}</span>
      </>
    ),
  }),
  column.accessor('role', {
    header: 'Role',
    cell: ({ row }) => (
      <>
        <span className="block">{ROLE_LABELS[row.original.role]}</span>
        <span className="text-ink-muted block text-xs">{scope(row.original)}</span>
      </>
    ),
  }),
  column.accessor('createdAt', {
    header: 'Since',
    cell: ({ getValue }) => <span className="tabular-nums">{formatManilaDate(getValue())}</span>,
  }),
  column.display({ id: 'status', header: 'Status', cell: ({ row }) => status(row.original) }),
];

/** Who has a system account now (the invites below are people still to sign up). */
function People() {
  const [page, setPage] = useState(1);
  const params = { page };
  const list = useQuery({
    queryKey: adminKeys.accounts(params),
    queryFn: () => admin.accounts(params),
    placeholderData: keepPreviousData,
  });
  return (
    <section aria-labelledby="people" className="mb-8">
      <h2 id="people" className="mb-3 text-base">
        People with a system account
      </h2>
      <DataTable
        label="Super administrators and municipal administrators"
        columns={COLUMNS}
        rows={list.data?.data}
        meta={list.data?.meta}
        loading={list.isPending}
        error={list.error}
        onPage={setPage}
        phoneRow={(a) => (
          <>
            <span className="flex items-start justify-between gap-2">
              <span className="text-sm font-medium">
                {a.firstName} {a.lastName}
              </span>
              {status(a)}
            </span>
            <span className="text-ink-muted block text-xs">
              {ROLE_LABELS[a.role]} · {scope(a)}
            </span>
          </>
        )}
        empty={<EmptyState title="No system accounts yet." />}
      />
    </section>
  );
}

function Accounts() {
  const [sent, setSent] = useState<Sent | null>(null);
  return (
    <>
      <PageHeader
        title="System accounts"
        description="Super administrators and municipal administrators: who has an account, and invites for new ones. Officials are invited from their own workspace's Accounts page."
      />
      <People />
      {sent && (
        <div className="mb-6">
          <SentNotice sent={sent} />
        </div>
      )}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,40rem)_1fr] xl:items-start">
        <section
          aria-labelledby="invite"
          className="border-rule bg-surface rounded-panel border p-4 sm:p-5"
        >
          <h2 id="invite" className="mb-4 text-base">
            Invite someone
          </h2>
          <InviteForm onSent={setSent} />
        </section>
        <OpenInvites onSent={setSent} />
      </div>
    </>
  );
}

export function SystemAccounts() {
  return <Require permission="system-users.invite">{() => <Accounts />}</Require>;
}
