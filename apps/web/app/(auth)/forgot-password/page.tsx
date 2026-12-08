'use client';

import { forgotPasswordSchema, resetPasswordSchema } from '@esk/validation';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { PasswordInput } from '@/components/ui/password-input';
import { applyApiErrors, useZodForm } from '@/lib/forms';
import { auth } from '@/lib/session';

function RequestCode({ onSent }: { onSent: (email: string) => void }) {
  const [problem, setProblem] = useState<string | null>(null);
  const form = useZodForm(forgotPasswordSchema, { defaultValues: { email: '' } });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    setProblem(null);
    try {
      await auth.forgotPassword(values);
      onSent(values.email);
    } catch (error) {
      setProblem(applyApiErrors(form, error));
    }
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-5">
      {problem && <Notice tone="danger">{problem}</Notice>}
      <Field label="Email" hint="The email you sign in with." error={errors.email?.message}>
        <Input type="email" autoComplete="email" inputMode="email" {...form.register('email')} />
      </Field>
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? 'Sending…' : 'Email me a code'}
      </Button>
    </form>
  );
}

function ResetWithCode({ email, onRestart }: { email: string; onRestart: () => void }) {
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useZodForm(resetPasswordSchema, {
    defaultValues: { email, code: '', newPassword: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    setProblem(null);
    try {
      await auth.resetPassword(values);
      router.replace(`/login?reset=1&email=${encodeURIComponent(values.email)}`);
    } catch (error) {
      setProblem(applyApiErrors(form, error));
    }
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-5">
      <Notice tone="info">
        If <strong>{email}</strong> has an account, a 6-digit code is on its way. It works for 15
        minutes. Check the spam folder too.
      </Notice>
      {problem && <Notice tone="danger">{problem}</Notice>}
      <input type="hidden" {...form.register('email')} />
      <Field label="Code from the email" error={errors.code?.message}>
        <Input
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          className="mono-figures tracking-[0.3em]"
          {...form.register('code')}
        />
      </Field>
      <Field
        label="New password"
        hint="At least 12 characters. A short sentence is easy to remember."
        error={errors.newPassword?.message}
      >
        <PasswordInput autoComplete="new-password" {...form.register('newPassword')} />
      </Field>
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? 'Saving…' : 'Set new password'}
      </Button>
      <p className="text-sm">
        <button
          type="button"
          onClick={onRestart}
          className="text-accent underline-offset-3 hover:underline"
        >
          Use a different email or get a new code
        </button>
      </p>
    </form>
  );
}

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState<string | null>(null);
  return (
    <section className="border-rule bg-surface rounded-panel max-w-[26rem] border p-5 sm:p-6">
      <h1 className="text-xl">Reset your password</h1>
      <p className="text-ink-muted mt-1 mb-6 text-sm">
        We email you a code; you then choose a new password. Every browser signed in to the account
        is signed out.
      </p>
      {email ? (
        <ResetWithCode email={email} onRestart={() => setEmail(null)} />
      ) : (
        <RequestCode onSent={setEmail} />
      )}
      <p className="border-rule mt-6 border-t pt-4 text-sm">
        <Link href="/login">Back to sign in</Link>
      </p>
    </section>
  );
}
