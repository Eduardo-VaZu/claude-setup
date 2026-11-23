import { describe, expect, it } from 'vitest';
import { logLevelsFrom } from '../log-levels';

describe('logLevelsFrom', () => {
  it('enables the threshold and everything more severe', () => {
    expect(logLevelsFrom('warn')).toEqual(['fatal', 'error', 'warn']);
  });

  it('enables everything at verbose', () => {
    expect(logLevelsFrom('verbose')).toHaveLength(6);
  });
});
