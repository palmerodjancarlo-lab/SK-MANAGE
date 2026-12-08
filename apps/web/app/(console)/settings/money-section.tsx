'use client';

import { workspaceKeys, type WorkspaceSettingsView } from '@esk/api-client';
import { roleMay } from '@esk/permissions';
import type { Me } from '@esk/types';
import { budgetSettingsSchema } from '@esk/validation';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { workspace } from '@/lib/api';
import { formatPeso } from '@/lib/format';
import { applyApiErrors, useZodForm } from '@/lib/forms';
import { whoMay } from '@/lib/who-may';
import { SettingsSection } from './section';

type Settings = WorkspaceSettingsView['settings'];

const GUIDELINES =
  'The limits are starting values for the budget checks. Make sure they match the current DBM and DILG guidelines for the SK fund.';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-rule grid gap-0.5 border-b py-2.5 last:border-0 sm:grid-cols-[14rem_1fr] sm:gap-4">
      <dt className="text-ink-muted text-sm">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

const percent = (value?: string) => (value == null ? '—' : `${Number(value)}%`);

function ReadOnly({ s }: { s: Settings }) {
  return (
    <dl>
      <Row label="Fiscal year">
        <span className="tabular-nums">{s.fiscalYear}</span>
      </Row>
      <Row label="SK fund for the year">
        {s.skFundAmount ? (
          <span className="mono-figures">{formatPeso(s.skFundAmount)}</span>
        ) : (
          <span className="text-ink-muted">Not set yet</span>
        )}
      </Row>
      <Row label="Personal services limit">
        <span className="tabular-nums">{percent(s.psLimitPercent)}</span>
      </Row>
      <Row label="Training limit">
        <span className="tabular-nums">{percent(s.trainingLimitPercent)}</span>
      </Row>
      <Row label="Capital outlay minimum">
        <span className="mono-figures">
          {s.capitalOutlayMinimum ? formatPeso(s.capitalOutlayMinimum) : '—'}
        </span>
      </Row>
    </dl>
  );
}

/** The form's values: a blank SK fund is "not set yet". */
function formValues(s: Settings) {
  return {
    fiscalYear: s.fiscalYear,
    skFundAmount: s.skFundAmount ?? '',
    psLimitPercent: s.psLimitPercent ?? '',
    trainingLimitPercent: s.trainingLimitPercent ?? '',
    capitalOutlayMinimum: s.capitalOutlayMinimum ?? '',
  };
}

function MoneyForm({ s }: { s: Settings }) {
  const queryClient = useQueryClient();
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const form = useZodForm(budgetSettingsSchema, {
    defaultValues: formValues(s),
  });
  const { errors, isSubmitting, isDirty } = form.formState;

  const submit = form.handleSubmit(async (input) => {
    setProblem(null);
    setSaved(false);
    try {
      const next = await workspace.updateBudgetSettings(input);
      queryClient.setQueryData(workspaceKeys.settings, next);
      await queryClient.invalidateQueries({ queryKey: workspaceKeys.setup });
      form.reset(formValues(next.settings));
      setSaved(true);
    } catch (error) {
      setProblem(applyApiErrors(form, error));
    }
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-5">
      {problem && <Notice tone="danger">{problem}</Notice>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Fiscal year" error={errors.fiscalYear?.message}>
          <Input
            className="tabular-nums sm:max-w-40"
            inputMode="numeric"
            autoComplete="off"
            {...form.register('fiscalYear')}
          />
        </Field>
        <Field
          label="SK fund for the year (₱)"
          optional
          hint="Leave it blank until the amount is known."
          error={errors.skFundAmount?.message}
        >
          <Input
            className="mono-figures"
            inputMode="decimal"
            autoComplete="off"
            {...form.register('skFundAmount')}
          />
        </Field>
      </div>

      <fieldset className="border-rule space-y-4 border-t pt-5">
        <legend className="sr-only">Budget limits</legend>
        <div aria-hidden>
          <p className="text-sm font-semibold">Budget limits</p>
          <p className="text-ink-muted max-w-prose text-sm">{GUIDELINES}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            label="Personal services limit (%)"
            hint="Of the SK fund above."
            error={errors.psLimitPercent?.message}
          >
            <Input
              className="tabular-nums"
              inputMode="decimal"
              autoComplete="off"
              {...form.register('psLimitPercent')}
            />
          </Field>
          <Field
            label="Training limit (%)"
            hint="Of the SK fund above."
            error={errors.trainingLimitPercent?.message}
          >
            <Input
              className="tabular-nums"
              inputMode="decimal"
              autoComplete="off"
              {...form.register('trainingLimitPercent')}
            />
          </Field>
          <Field
            label="Capital outlay minimum (₱)"
            hint="Items that cost less are not Capital Outlay."
            error={errors.capitalOutlayMinimum?.message}
          >
            <Input
              className="mono-figures"
              inputMode="decimal"
              autoComplete="off"
              {...form.register('capitalOutlayMinimum')}
            />
          </Field>
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={isSubmitting || !isDirty}>
          {isSubmitting ? 'Saving…' : 'Save money settings'}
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

/** Fiscal year, SK fund and the limits the budget checks use. Hidden from the workspace administrator. */
export function MoneySection({ user, settings }: { user: Me; settings: Settings }) {
  const canEdit = roleMay(user.role, 'budget.settings.update');
  return (
    <SettingsSection
      id="budget"
      title="Money settings"
      description="The fiscal year, the SK fund for the year and the limits the budget checks use."
      readOnly={canEdit ? undefined : `Only ${whoMay('budget.settings.update')} can change these.`}
    >
      {canEdit ? <MoneyForm s={settings} /> : <ReadOnly s={settings} />}
    </SettingsSection>
  );
}
