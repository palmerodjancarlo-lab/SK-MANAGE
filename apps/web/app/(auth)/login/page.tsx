'use client';

import { loginSchema } from '@esk/validation';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { PasswordInput } from '@/components/ui/password-input';
import { applyApiErrors, useZodForm } from '@/lib/forms';
import { auth, homeFor, startSession, useSession } from '@/lib/session';

/** Only paths inside this app: never send someone to another site after sign-in. */
function safeNext(next: string | null): string | null {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : null;
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const session = useSession();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useZodForm(loginSchema, {
    defaultValues: { email: params.get('email') ?? '', password: '' },
  });
  const { errors, isSubmitting } = form.formState;

  // Already signed in (e.g. the refresh cookie is still valid): go straight in.
  useEffect(() => {
    if (session.status === 'signed-in') {
      router.replace(safeNext(params.get('next')) ?? homeFor(session.user));
    }
  }, [session, params, router]);

  const submit = form.handleSubmit(async (values) => {
    setProblem(null);
    try {
      const signed = await auth.login(values);
      startSession(signed);
      router.replace(safeNext(params.get('next')) ?? homeFor(signed.user));
    } catch (error) {
      setProblem(applyApiErrors(form, error));
    }
  });

  return (
    // POST: tapped before the page's script has loaded, the browser submits the form
    // itself, and a GET would put the password in the address bar and server logs.
    <form method="post" onSubmit={submit} noValidate className="space-y-5">
      {params.get('reset') === '1' && (
        <Notice tone="ok">Your password was changed. Sign in with the new one.</Notice>
      )}
      {problem && <Notice tone="danger">{problem}</Notice>}
      <Field label="Email" error={errors.email?.message}>
        <Input type="email" autoComplete="email" inputMode="email" {...form.register('email')} />
      </Field>
      <Field label="Password" error={errors.password?.message}>
        <PasswordInput autoComplete="current-password" {...form.register('password')} />
      </Field>
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? 'Signing in…' : 'Sign in'}
      </Button>
      <p className="text-sm">
        <Link href="/forgot-password">Forgot your password?</Link>
      </p>
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="grid gap-10 md:grid-cols-[minmax(0,26rem)_1fr]">
      <section className="border-rule bg-surface rounded-panel border p-5 sm:p-6">
        <h1 className="text-xl">Sign in</h1>
        <p className="text-ink-muted mt-1 mb-6 text-sm">
          For SK officials, workspace administrators and municipal reviewers.
        </p>
        <Suspense>
          <LoginForm />
        </Suspense>
      </section>
      <aside className="text-ink-muted max-w-sm space-y-4 text-sm md:pt-2">
        <div className="space-y-1">
          <h2 className="text-ink text-base">New to e-SK Manage?</h2>
          <p>
            SK officials get their account by invitation from their SK Chairperson. If your barangay
            does not have a workspace yet, the SK Chairperson can request one.
          </p>
          <p>
            <Link href="/onboarding">Request a workspace for your barangay</Link>
          </p>
        </div>
      </aside>
    </div>
  );
}
