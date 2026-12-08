'use client';

import { OFFICIAL_POSITIONS, POSITION_LABELS } from '@esk/types';
import { onboardingRequestSchema, PROOF_LIMIT, uploadProblem } from '@esk/validation';
import { FileText } from 'lucide-react';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { PlacePicker, type PlaceChoice } from '@/components/place-picker';
import { Button, buttonVariants } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input, MobileNumberInput, Select, Textarea } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { publicData } from '@/lib/api';
import { applyApiErrors, useZodForm } from '@/lib/forms';

function Part({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="border-rule space-y-4 border-t pt-5 first:border-t-0 first:pt-0">
      <legend className="sr-only">{title}</legend>
      <div aria-hidden>
        <p className="text-base font-semibold">{title}</p>
        {hint && <p className="text-ink-muted text-sm">{hint}</p>}
      </div>
      {children}
    </fieldset>
  );
}

const kb = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;

/** The request to open a workspace (PROJECT_PLAN.md §5.0 onboarding flow). */
export function RequestForm() {
  const [place, setPlace] = useState<PlaceChoice>({});
  const [proof, setProof] = useState<File | null>(null);
  const [proofError, setProofError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const form = useZodForm(onboardingRequestSchema, {
    defaultValues: {
      barangayId: '',
      requesterName: '',
      requesterEmail: '',
      requesterPhone: '',
      position: 'CHAIRPERSON',
      message: '',
    },
  });
  const { errors, isSubmitting } = form.formState;

  const choosePlace = (next: PlaceChoice) => {
    setPlace(next);
    form.setValue('barangayId', next.barangayId ?? '', {
      shouldValidate: form.formState.isSubmitted,
    });
  };

  const submit = form.handleSubmit(
    async (values) => {
      const fileProblem = uploadProblem(proof, PROOF_LIMIT);
      setProofError(fileProblem);
      if (fileProblem) return;
      setProblem(null);
      const body = new FormData();
      for (const [key, value] of Object.entries(values)) {
        if (value !== undefined && value !== null && value !== '') body.append(key, String(value));
      }
      body.append('proof', proof!);
      try {
        await publicData.requestWorkspace(body);
        setSentTo(values.requesterEmail);
      } catch (error) {
        setProblem(applyApiErrors(form, error));
      }
    },
    // Show the proof's refusal together with the other fields'.
    () => setProofError(uploadProblem(proof, PROOF_LIMIT)),
  );

  if (sentTo) {
    return (
      <div className="space-y-4">
        <Notice tone="ok" title="Request sent">
          A receipt was sent to <strong>{sentTo}</strong>.
        </Notice>
        <div className="space-y-2 text-sm">
          <p className="font-medium">What happens next</p>
          <ol className="text-ink-muted list-decimal space-y-1 pl-5">
            <li>An administrator checks the proof against the barangay.</li>
            <li>
              When the request is approved, an invite link arrives at the same email. It works for 7
              days.
            </li>
            <li>
              Open it to create your account, then upload the seals and invite the other officials.
            </li>
          </ol>
        </div>
        <Link href="/login" className={buttonVariants({ variant: 'secondary' })}>
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      {problem && <Notice tone="danger">{problem}</Notice>}

      <Part title="Barangay" hint="The barangay whose SK will use the workspace.">
        <PlacePicker
          depth="barangay"
          value={place}
          onChange={choosePlace}
          errors={{ barangayId: errors.barangayId?.message }}
        />
      </Part>

      <Part title="You" hint="The official asking. The invite goes to this email.">
        <Field label="Full name" error={errors.requesterName?.message}>
          <Input autoComplete="name" {...form.register('requesterName')} />
        </Field>
        <Field
          label="Position"
          hint="Usually the SK Chairperson asks."
          error={errors.position?.message}
        >
          <Select {...form.register('position')}>
            {OFFICIAL_POSITIONS.map((p) => (
              <option key={p} value={p}>
                {POSITION_LABELS[p]}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email" error={errors.requesterEmail?.message}>
            <Input
              type="email"
              autoComplete="email"
              inputMode="email"
              {...form.register('requesterEmail')}
            />
          </Field>
          <Field
            label="Mobile number"
            optional
            hint="In case the reviewer needs to call."
            error={errors.requesterPhone?.message}
          >
            <MobileNumberInput {...form.register('requesterPhone')} />
          </Field>
        </div>
      </Part>

      <Part
        title="Proof"
        hint="Shows that you hold the position: the oath of office or the appointment."
      >
        <Field
          label="Proof file"
          hint={`${PROOF_LIMIT.typesLabel}, up to ${PROOF_LIMIT.sizeLabel}. A clear phone photo is fine.`}
          error={proofError ?? undefined}
        >
          <input
            type="file"
            accept={PROOF_LIMIT.types.join(',')}
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              setProof(file);
              setProofError(file ? uploadProblem(file, PROOF_LIMIT) : null);
            }}
            className="rounded-control border-rule-strong bg-surface text-ink file:rounded-control file:border-rule-strong file:bg-paper file:text-ink hover:file:bg-rule/50 block w-full border p-1.5 text-sm file:mr-3 file:h-9 file:border file:px-3 file:text-sm file:font-medium"
          />
        </Field>
        {proof && !proofError && (
          <p className="text-ink-muted flex items-center gap-2 text-sm">
            <FileText aria-hidden className="size-4" strokeWidth={1.5} />
            <span className="truncate">{proof.name}</span>
            <span className="figures shrink-0">{kb(proof.size)}</span>
          </p>
        )}
        <Field
          label="Message to the reviewer"
          optional
          hint="Anything that helps, e.g. when you took your oath."
          error={errors.message?.message}
        >
          <Textarea rows={3} {...form.register('message')} />
        </Field>
      </Part>

      <Button type="submit" className="w-full sm:w-auto" disabled={isSubmitting}>
        {isSubmitting ? 'Sending request…' : 'Send request'}
      </Button>
    </form>
  );
}
