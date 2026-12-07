import { sanitize } from './audit.service.js';

describe('sanitize (Audit Logs)', () => {
  it('drops secrets at any depth and keeps the rest', () => {
    expect(
      sanitize({
        email: 'a@b.test',
        passwordHash: 'x',
        nested: { tokenHash: 'y', code: '123456', name: 'Seal', bytes: [1, 2] },
        when: new Date('2026-12-08T00:00:00.000Z'),
      }),
    ).toEqual({ email: 'a@b.test', nested: { name: 'Seal' }, when: '2026-12-08T00:00:00.000Z' });
  });

  it('leaves nothing for empty values', () => {
    expect(sanitize(undefined)).toBeUndefined();
    expect(sanitize(null)).toBeUndefined();
  });
});
