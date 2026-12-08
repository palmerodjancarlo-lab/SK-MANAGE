import { describe, expect, it } from 'vitest';
import { MESSAGES } from './messages.js';
import { budgetSettingsSchema, workspaceSettingsSchema } from './workspace.js';

describe('workspaceSettingsSchema', () => {
  it('saves emptied contact fields as none', () => {
    expect(
      workspaceSettingsSchema.parse({
        contactEmail: '',
        contactPhone: '',
        officeAddress: '  ',
        facebookUrl: '',
      }),
    ).toEqual({ contactEmail: null, contactPhone: null, officeAddress: null, facebookUrl: null });
  });

  it('wants https links and a running number in each format', () => {
    const result = workspaceSettingsSchema.safeParse({
      facebookUrl: 'http://example.test/sk',
      resolutionNumberFormat: 'SK-RES-{YYYY}',
    });
    expect(result.success).toBe(false);
    const messages = result.error!.issues.map((i) => [i.path[0], i.message]);
    expect(messages).toContainEqual(['facebookUrl', 'Enter the full https:// link.']);
    expect(messages).toContainEqual(['resolutionNumberFormat', MESSAGES.workspace.numberFormat]);
    expect(
      workspaceSettingsSchema.parse({ resolutionNumberFormat: 'SK RES No. {NNN}/{YY}' }),
    ).toEqual({ resolutionNumberFormat: 'SK RES No. {NNN}/{YY}' });
  });
});

describe('budgetSettingsSchema', () => {
  it('keeps a blank SK fund as not set, not ₱0.00, and money as 2-decimal strings', () => {
    expect(
      budgetSettingsSchema.parse({
        fiscalYear: '2027',
        skFundAmount: '',
        psLimitPercent: '25',
        capitalOutlayMinimum: '50000',
      }),
    ).toEqual({
      fiscalYear: 2027,
      skFundAmount: null,
      psLimitPercent: '25.00',
      capitalOutlayMinimum: '50000.00',
    });
  });
});
