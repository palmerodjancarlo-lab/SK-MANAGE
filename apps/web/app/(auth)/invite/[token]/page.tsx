'use client';

import { authKeys } from '@esk/api-client';
import { ROLE_LABELS } from '@esk/types';
import { acceptInviteSchema } from '@esk/validation';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { PasswordInput } from '@/components/ui/password-input';
import { formatManilaDateTime } from '@/lib/format';
import { applyApiErrors, errorMessage, useZodForm } from '@/lib/forms';
import { auth, homeFor, startSession } from '@/lib/session';

function AcceptForm({
  token,
  email,
  firstName,
  lastName,
}: {
  token: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
}) {
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useZodForm(acceptInviteSchema, {
    defaultValues: {
      token,
      firstName: firstName ?? '',
      middleName: '',
      lastName: lastName ?? '',
      suffix: '',
      contactNumber: '',
      password: '',
    },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    setProblem(null);
    try {
      const session = await auth.acceptInvite(values);
      startSession(session);
      router.replace(homeFor(session.user));
    } catch (error) {
      setProblem(applyApiErrors(form, error));
    }
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {problem && <Notice tone="danger">{problem}</Notice>}
      <Field label="Email" hint="Your sign-in. It cannot be changed here.">
        <Input value={email} readOnly disabled />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" error={errors.firstName?.message}>
          <Input autoComplete="given-name" {...form.register('firstName')} />
        </Field>
        <Field label="Middle name" optional error={errors.middleName?.message}>
          <Input autoComplete="additional-name" {...form.register('middleName')} />
        </Field>
        <Field label="Last name" error={errors.lastName?.message}>
          <Input autoComplete="family-name" {...form.register('lastName')} />
        </Field>
        <Field label="Suffix" optional hint="Jr., Sr., III" error={errors.suffix?.message}>
          <Input autoComplete="honorific-suffix" {...form.register('suffix')} />
        </Field>
      </div>
      <Field
        label="Mobile number"
        optional
        hint="For SK work only, e.g. 0917 123 4567."
        error={errors.contactNumber?.message}
      >
        <Input type="tel" inputMode="tel" autoComplete="tel" {...form.register('contactNumber')} />
      </Field>
      <Field
        label="Password"
        hint="At least 12 characters. A short sentence is easy to remember."
        error={errors.password?.message}
      >
        <PasswordInput autoComplete="new-password" {...form.register('password')} />
      </Field>
      <Button type="submit" className="w-full sm:w-auto" disabled={isSubmitting}>
        {isSubmitting ? 'Creating your account…' : 'Create account and sign in'}
      </Button>
    </form>
  );
}

function Invite() {
  const { token } = useParams<{ token: string }>();
  const invite = useQuery({
    queryKey: authKeys.invite(token),
    queryFn: () => auth.previewInvite(token),
    retry: false,
  });

  return (
    <section className="border-rule bg-surface rounded-panel max-w-2xl border p-5 sm:p-6">
      <h1 className="text-xl">Accept your invite</h1>

      {invite.isPending && <InviteSkeleton />}

      {invite.isError && (
        <div className="mt-6 space-y-4">
          <Notice tone="danger">{errorMessage(invite.error)}</Notice>
          <Link href="/login" className={buttonVariants({ variant: 'secondary' })}>
            Go to sign in
          </Link>
        </div>
      )}

      {invite.data && (
        <>
          <p className="text-ink-muted mt-1 mb-6 text-sm">
            You are invited as <strong className="text-ink">{ROLE_LABELS[invite.data.role]}</strong>
            {invite.data.workspace && (
              <>
                {' '}
                of{' '}
                <strong className="text-ink">
                  Barangay {invite.data.workspace.name}, {invite.data.workspace.municipality}
                  {invite.data.workspace.province ? `, ${invite.data.workspace.province}` : ''}
                </strong>
              </>
            )}
            . The link works until {formatManilaDateTime(invite.data.expiresAt)}.
          </p>
          {invite.data.accountExists ? (
            <div className="space-y-4">
              <Notice tone="warn">
                An account with {invite.data.email} already exists. Sign in instead, or ask for an
                invite to another email.
              </Notice>
              <Link
                href={`/login?email=${encodeURIComponent(invite.data.email)}`}
                className={buttonVariants({ variant: 'primary' })}
              >
                Sign in
              </Link>
            </div>
          ) : (
            <AcceptForm
              token={token}
              email={invite.data.email}
              firstName={invite.data.firstName}
              lastName={invite.data.lastName}
            />
          )}
        </>
      )}
    </section>
  );
}

function InviteSkeleton() {
  return (
    <div className="mt-6 space-y-3" aria-busy="true">
      <div className="bg-rule/60 rounded-control h-4 w-72 max-w-full" />
      <div className="bg-rule/40 rounded-control h-11 w-full" />
      <div className="bg-rule/40 rounded-control h-11 w-full" />
    </div>
  );
}

export default function InvitePage() {
  return (
    <Suspense
      fallback={
        <section className="border-rule bg-surface rounded-panel max-w-2xl border p-5 sm:p-6">
          <h1 className="text-xl">Accept your invite</h1>
          <InviteSkeleton />
        </section>
      }
    >
      <Invite />
    </Suspense>
  );
}
