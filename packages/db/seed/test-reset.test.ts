import { describe, expect, it } from 'vitest';
import { databaseIdentity, refuseTarget } from './test-reset.js';

// Shaped like Neon connection strings; the hosts are made up.
const DEV_POOLED =
  'postgresql://u:p@ep-dev-123-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require';
const DEV_DIRECT =
  'postgresql://u:p@ep-dev-123.ap-southeast-1.aws.neon.tech/neondb?sslmode=require';
const TEST = 'postgresql://u:p@ep-test-456.ap-southeast-1.aws.neon.tech/neondb?sslmode=require';

describe('test database guard', () => {
  it("treats Neon's pooled and direct hosts as the same database", () => {
    expect(databaseIdentity(DEV_POOLED)).toBe(databaseIdentity(DEV_DIRECT));
    expect(databaseIdentity('postgres://localhost/x')).toBe('localhost:5432/x');
  });

  it('refuses a missing, invalid or dev URL', () => {
    expect(refuseTarget(undefined, [DEV_POOLED])).toContain('not set');
    expect(refuseTarget('not a url', [DEV_POOLED])).toContain('not a valid');
    expect(refuseTarget(DEV_DIRECT, [DEV_POOLED, undefined])).toContain('same database');
    expect(refuseTarget(DEV_POOLED, [undefined, DEV_DIRECT])).toContain('same database');
  });

  it('accepts another branch', () => {
    expect(refuseTarget(TEST, [DEV_POOLED, DEV_DIRECT])).toBeNull();
  });
});
