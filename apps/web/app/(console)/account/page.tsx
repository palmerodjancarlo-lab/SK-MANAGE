'use client';

import type { Me } from '@esk/types';
import { ROLE_LABELS } from '@esk/types';
import {
  changeEmailSchema,
  changePasswordSchema,
  updateProfileSchema,
  verifyCodeSchema,
} from '@esk/validation';
import { useState, type ReactNode } from 'react';
import { useMe } from '@/components/shell/require';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { PasswordInput } from '@/components/ui/password-input';
import { Stamp } from '@/components/ui/stamp';
import { applyApiErrors, errorMessage, useZodForm } from '@/lib/forms';
import { auth, startSession, updateUser } from '@/lib/session';

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="border-rule bg-surface rounded-panel border">
      <div className="border-rule border-b px-4 py-3 sm:px-5">
        <h2 className="text-base">{title}</h2>
        {description && <p className="text-ink-muted text-sm">{description}</p>}
      </div>
      <div className="px-4 py-4 sm:px-5">{children}</div>
    </section>
  );
}

function DetailsForm({ user }: { user: Me }) {
  const [result, setResult] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);
  const form = useZodForm(updateProfileSchema, {
    defaultValues: {
      firstName: user.firstName,
      middleName: user.middleName ?? '',
      lastName: user.lastName,
      suffix: user.suffix ?? '',
      contactNumber: user.contactNumber ?? '',
    },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    setResult(null);
    try {
      updateUser(await auth.updateProfile(values));
      setResult({ tone: 'ok', text: 'Saved.' });
    } catch (error) {
      setResult({ tone: 'danger', text: applyApiErrors(form, error) });
    }
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {result && <Notice tone={result.tone}>{result.text}</Notice>}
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
          <Input {...form.register('suffix')} />
        </Field>
        <Field label="Mobile number" optional error={errors.contactNumber?.message}>
          <Input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            {...form.register('contactNumber')}
          />
        </Field>
      </div>
      <Button type="submit" variant="secondary" disabled={isSubmitting}>
        {isSubmitting ? 'Saving…' : 'Save details'}
      </Button>
    </form>
  );
}

function CodeForm({
  label,
  submitLabel,
  onCode,
}: {
  label: string;
  submitLabel: string;
  onCode: (code: string) => Promise<void>;
}) {
  const [problem, setProblem] = useState<string | null>(null);
  const form = useZodForm(verifyCodeSchema, { defaultValues: { code: '' } });
  const { errors, isSubmitting } = form.formState;
  const submit = form.handleSubmit(async ({ code }) => {
    setProblem(null);
    try {
      await onCode(code);
    } catch (error) {
      setProblem(applyApiErrors(form, error));
    }
  });
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <Field label={label} error={errors.code?.message ?? problem ?? undefined} className="sm:w-56">
        <Input
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          className="figures tracking-[0.3em]"
          {...form.register('code')}
        />
      </Field>
      <Button type="submit" variant="accent" disabled={isSubmitting} className="sm:mb-0">
        {isSubmitting ? 'Checking…' : submitLabel}
      </Button>
    </form>
  );
}

function EmailSection({ user }: { user: Me }) {
  const [message, setMessage] = useState<{ tone: 'ok' | 'info' | 'danger'; text: string } | null>(
    null,
  );
  const [codeSent, setCodeSent] = useState(false);
  const [changing, setChanging] = useState(false);
  const form = useZodForm(changeEmailSchema, { defaultValues: { newEmail: '', password: '' } });
  const { errors, isSubmitting } = form.formState;

  const sendVerification = async () => {
    setMessage(null);
    try {
      await auth.sendVerification();
      setCodeSent(true);
      setMessage({ tone: 'info', text: `A 6-digit code was sent to ${user.email}.` });
    } catch (error) {
      setMessage({ tone: 'danger', text: errorMessage(error) });
    }
  };

  const startChange = form.handleSubmit(async (values) => {
    setMessage(null);
    try {
      updateUser(await auth.changeEmail(values));
      form.reset();
      setChanging(false);
    } catch (error) {
      setMessage({ tone: 'danger', text: applyApiErrors(form, error) });
    }
  });

  const cancelChange = async () => {
    try {
      await auth.cancelEmailChange();
      updateUser({ ...user, pendingEmail: null });
    } catch (error) {
      setMessage({ tone: 'danger', text: errorMessage(error) });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{user.email}</span>
        {user.emailVerified ? (
          <Stamp tone="ok">Verified</Stamp>
        ) : (
          <Stamp tone="warn">Not verified</Stamp>
        )}
      </div>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}

      {!user.emailVerified && (
        <div className="space-y-3">
          <p className="text-ink-muted text-sm">
            Verify your email so password reset codes and notices reach you.
          </p>
          {codeSent ? (
            <CodeForm
              label="Code from the email"
              submitLabel="Verify email"
              onCode={async (code) => {
                updateUser(await auth.verifyEmail({ code }));
                setMessage({ tone: 'ok', text: 'Your email is verified.' });
              }}
            />
          ) : (
            <Button variant="secondary" onClick={sendVerification}>
              Send verification code
            </Button>
          )}
        </div>
      )}

      {user.pendingEmail ? (
        <div className="border-rule space-y-3 border-t pt-4">
          <p className="text-sm">
            Changing to <strong>{user.pendingEmail}</strong>. Enter the code sent to that address
            within 10 minutes.
          </p>
          <CodeForm
            label="Code from the new address"
            submitLabel="Confirm new email"
            onCode={async (code) => {
              updateUser(await auth.confirmEmailChange({ code }));
              setMessage({ tone: 'ok', text: 'Your email was changed.' });
            }}
          />
          <Button variant="ghost" size="sm" onClick={cancelChange}>
            Cancel the change
          </Button>
        </div>
      ) : changing ? (
        <form onSubmit={startChange} noValidate className="border-rule space-y-4 border-t pt-4">
          <Field label="New email" error={errors.newEmail?.message}>
            <Input
              type="email"
              autoComplete="email"
              inputMode="email"
              {...form.register('newEmail')}
            />
          </Field>
          <Field
            label="Your password"
            hint="To confirm it is you."
            error={errors.password?.message}
          >
            <PasswordInput autoComplete="current-password" {...form.register('password')} />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" variant="secondary" disabled={isSubmitting}>
              {isSubmitting ? 'Sending…' : 'Send code to new email'}
            </Button>
            <Button variant="ghost" onClick={() => setChanging(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <Button variant="ghost" size="sm" onClick={() => setChanging(true)}>
          Change email
        </Button>
      )}
    </div>
  );
}

function PasswordForm() {
  const [result, setResult] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);
  const form = useZodForm(changePasswordSchema, {
    defaultValues: { currentPassword: '', newPassword: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    setResult(null);
    try {
      startSession(await auth.changePassword(values));
      form.reset();
      setResult({ tone: 'ok', text: 'Password changed. Other browsers were signed out.' });
    } catch (error) {
      setResult({ tone: 'danger', text: applyApiErrors(form, error) });
    }
  });

  return (
    <form onSubmit={submit} noValidate className="max-w-md space-y-4">
      {result && <Notice tone={result.tone}>{result.text}</Notice>}
      <Field label="Current password" error={errors.currentPassword?.message}>
        <PasswordInput autoComplete="current-password" {...form.register('currentPassword')} />
      </Field>
      <Field
        label="New password"
        hint="At least 12 characters. A short sentence is easy to remember."
        error={errors.newPassword?.message}
      >
        <PasswordInput autoComplete="new-password" {...form.register('newPassword')} />
      </Field>
      <Button type="submit" variant="secondary" disabled={isSubmitting}>
        {isSubmitting ? 'Saving…' : 'Change password'}
      </Button>
    </form>
  );
}

export default function AccountPage() {
  const user = useMe();
  if (!user) return null;
  return (
    <>
      <PageHeader
        title="My account"
        description={`${ROLE_LABELS[user.role]}${user.barangay ? ` · Barangay ${user.barangay.name}` : ''}`}
      />
      <div className="max-w-3xl space-y-6">
        <Section
          title="Your details"
          description="Shown on records you create and on signatory blocks."
        >
          <DetailsForm user={user} />
        </Section>
        <Section title="Email" description="You sign in with it; codes and notices go there.">
          <EmailSection user={user} />
        </Section>
        <Section title="Password">
          <PasswordForm />
        </Section>
      </div>
    </>
  );
}
