'use client';

import { workspaceKeys, type WorkspaceSettingsView } from '@esk/api-client';
import { roleMay } from '@esk/permissions';
import type { Me } from '@esk/types';
import { workspaceSettingsSchema } from '@esk/validation';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { workspace } from '@/lib/api';
import { sampleDocumentNumber } from '@/lib/format';
import { applyApiErrors, useZodForm } from '@/lib/forms';
import { whoMay } from '@/lib/who-may';
import { SettingsSection } from './section';

const FORMATS = [
  { key: 'resolutionNumberFormat', label: 'SK resolutions' },
  { key: 'minutesNumberFormat', label: 'Minutes of meetings' },
  { key: 'programNumberFormat', label: 'Programs and projects' },
  { key: 'documentNumberFormat', label: 'Other documents' },
] as const;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-rule grid gap-0.5 border-b py-2.5 last:border-0 sm:grid-cols-[14rem_1fr] sm:gap-4">
      <dt className="text-ink-muted text-sm">{label}</dt>
      <dd className="text-sm wrap-break-word">{children}</dd>
    </div>
  );
}

const none = <span className="text-ink-muted">Not set</span>;

function ReadOnly({ s }: { s: WorkspaceSettingsView['settings'] }) {
  return (
    <dl>
      <Row label="Parts of the barangay are called">{s.areaLabel}s</Row>
      {FORMATS.map((f) => (
        <Row key={f.key} label={`${f.label} numbering`}>
          <span className="mono-figures">{s[f.key]}</span>
        </Row>
      ))}
      <Row label="Public email">{s.contactEmail ?? none}</Row>
      <Row label="Public phone">{s.contactPhone ?? none}</Row>
      <Row label="Office address">
        {s.officeAddress ? <span className="whitespace-pre-line">{s.officeAddress}</span> : none}
      </Row>
      <Row label="Facebook page">{s.facebookUrl ?? none}</Row>
    </dl>
  );
}

/** The form's values: blanks for "not set". */
function formValues(s: WorkspaceSettingsView['settings']) {
  return {
    areaLabel: s.areaLabel,
    resolutionNumberFormat: s.resolutionNumberFormat,
    minutesNumberFormat: s.minutesNumberFormat,
    programNumberFormat: s.programNumberFormat,
    documentNumberFormat: s.documentNumberFormat,
    contactEmail: s.contactEmail ?? '',
    contactPhone: s.contactPhone ?? '',
    officeAddress: s.officeAddress ?? '',
    facebookUrl: s.facebookUrl ?? '',
  };
}

function DetailsForm({ s }: { s: WorkspaceSettingsView['settings'] }) {
  const queryClient = useQueryClient();
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const form = useZodForm(workspaceSettingsSchema, { defaultValues: formValues(s) });
  const { errors, isSubmitting, isDirty } = form.formState;
  const year = s.fiscalYear;

  const submit = form.handleSubmit(async (input) => {
    setProblem(null);
    setSaved(false);
    try {
      const next = await workspace.updateSettings(input);
      queryClient.setQueryData(workspaceKeys.settings, next);
      form.reset(formValues(next.settings));
      setSaved(true);
    } catch (error) {
      setProblem(applyApiErrors(form, error));
    }
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-6">
      {problem && <Notice tone="danger">{problem}</Notice>}

      <fieldset className="space-y-4">
        <legend className="mb-3 text-sm font-semibold">The barangay</legend>
        <Field
          label="Parts of the barangay are called"
          hint="Used on youth profiles and lists. The list itself is under Lists."
          error={errors.areaLabel?.message}
        >
          <Select className="sm:max-w-xs" {...form.register('areaLabel')}>
            <option value="Sitio">Sitios</option>
            <option value="Purok">Puroks</option>
          </Select>
        </Field>
      </fieldset>

      <fieldset className="border-rule space-y-4 border-t pt-5">
        <legend className="sr-only">Document numbers</legend>
        <div aria-hidden>
          <p className="text-sm font-semibold">Document numbers</p>
          <p className="text-ink-muted text-sm">
            <span className="mono-figures">{'{YYYY}'}</span> or{' '}
            <span className="mono-figures">{'{YY}'}</span> is the year,{' '}
            <span className="mono-figures">{'{NNN}'}</span> the running number. Letters, numbers,
            dashes, slashes, dots and spaces are fine.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {FORMATS.map((f) => (
            <Field
              key={f.key}
              label={f.label}
              hint={
                <>
                  First of {year}:{' '}
                  <span className="mono-figures">
                    {sampleDocumentNumber(form.watch(f.key) ?? '', year)}
                  </span>
                </>
              }
              error={errors[f.key]?.message}
            >
              <Input
                className="mono-figures"
                autoComplete="off"
                spellCheck={false}
                {...form.register(f.key)}
              />
            </Field>
          ))}
        </div>
      </fieldset>

      <fieldset className="border-rule space-y-4 border-t pt-5">
        <legend className="sr-only">Public contact details</legend>
        <div aria-hidden>
          <p className="text-sm font-semibold">Public contact details</p>
          <p className="text-ink-muted text-sm">
            Shown on the workspace&apos;s public page, for the youth and the public. Use the SK
            office&apos;s details, not personal ones.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email" optional error={errors.contactEmail?.message}>
            <Input type="email" inputMode="email" {...form.register('contactEmail')} />
          </Field>
          <Field label="Phone" optional error={errors.contactPhone?.message}>
            <Input type="tel" inputMode="tel" {...form.register('contactPhone')} />
          </Field>
        </div>
        <Field label="Office address" optional error={errors.officeAddress?.message}>
          <Textarea rows={2} {...form.register('officeAddress')} />
        </Field>
        <Field
          label="Facebook page"
          optional
          hint="The full link, starting with https://"
          error={errors.facebookUrl?.message}
        >
          <Input type="url" inputMode="url" {...form.register('facebookUrl')} />
        </Field>
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={isSubmitting || !isDirty}>
          {isSubmitting ? 'Saving…' : 'Save details'}
        </Button>
        {saved && !isDirty && (
          <p role="status" className="text-ok text-sm">
            Saved.
          </p>
        )}
      </div>
    </form>
  );
}

/** Area label, document number formats and public contact details. */
export function DetailsSection({ user, data }: { user: Me; data: WorkspaceSettingsView }) {
  const canEdit = roleMay(user.role, 'workspace.settings.update');
  return (
    <SettingsSection
      id="details"
      title="Workspace details"
      description="How the barangay's parts are called, how documents are numbered, and how the public can reach the SK."
      readOnly={
        canEdit ? undefined : `Only ${whoMay('workspace.settings.update')} can change these.`
      }
    >
      {canEdit ? <DetailsForm s={data.settings} /> : <ReadOnly s={data.settings} />}
    </SettingsSection>
  );
}
