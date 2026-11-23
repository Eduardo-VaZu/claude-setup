import { describe, expect, it } from 'vitest';
import { validateEnv } from '../validate-env';

const url = 'postgres://database:5432/app';

describe('validateEnv', () => {
  it('applies the defaults', () => {
    expect(validateEnv({ DATABASE_URL: url })).toEqual({ DATABASE_URL: url, PORT: 3000, LOG_LEVEL: 'log' });
  });

  it('reads an empty value as absent, so the default applies', () => {
    expect(validateEnv({ DATABASE_URL: url, LOG_LEVEL: '' }).LOG_LEVEL).toBe('log');
  });

  it('names the missing variable', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
  });

  it('rejects a URL that is not Postgres', () => {
    expect(() => validateEnv({ DATABASE_URL: 'mysql://database/app' })).toThrow(/DATABASE_URL/);
  });
});
