import { validateEnv } from './env.js';

const valid = {
  DATABASE_URL: 'postgresql://u:p@ep-x-pooler.example.neon.tech/neondb?sslmode=require',
};

describe('validateEnv', () => {
  it('applies defaults', () => {
    expect(validateEnv(valid)).toMatchObject({
      NODE_ENV: 'development',
      PORT: 4000,
      WEB_URL: ['http://localhost:3001'],
    });
  });

  it('splits several web origins and trims trailing slashes', () => {
    const env = validateEnv({
      ...valid,
      WEB_URL: 'https://esk.example.ph/, http://localhost:3001',
    });
    expect(env.WEB_URL).toEqual(['https://esk.example.ph', 'http://localhost:3001']);
  });

  it('names a bad variable without repeating its value', () => {
    const secret = 'mysql://admin:hunter2@db.example.com/x';
    expect(() => validateEnv({ DATABASE_URL: secret })).toThrow(/DATABASE_URL/);
    try {
      validateEnv({ DATABASE_URL: secret });
    } catch (error) {
      expect(String(error)).not.toContain('hunter2');
    }
  });

  it('treats empty values as not set', () => {
    const env = validateEnv({ ...valid, JWT_SECRET: '', PORT: '' });
    expect(env.JWT_SECRET).toBeUndefined();
    expect(env.PORT).toBe(4000);
  });

  it('requires DATABASE_URL', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
  });

  it('prints emails to the console outside production by default', () => {
    expect(validateEnv(valid).EMAIL_PROVIDER).toBe('console');
  });

  it('requires secrets and Brevo settings in production', () => {
    const error = (() => {
      try {
        validateEnv({ ...valid, NODE_ENV: 'production' });
      } catch (e) {
        return String(e);
      }
      return '';
    })();
    for (const key of [
      'JWT_SECRET',
      'JWT_REFRESH_SECRET',
      'PROXY_SHARED_SECRET',
      'EMAIL_API_KEY',
      'EMAIL_FROM',
    ]) {
      expect(error).toContain(key);
    }
  });

  it('refuses the same secret for both JWT variables', () => {
    const secret = 'x'.repeat(40);
    expect(() => validateEnv({ ...valid, JWT_SECRET: secret, JWT_REFRESH_SECRET: secret })).toThrow(
      /JWT_REFRESH_SECRET/,
    );
  });
});
