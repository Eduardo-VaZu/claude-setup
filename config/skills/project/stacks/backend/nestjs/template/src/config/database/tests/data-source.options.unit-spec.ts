import { describe, expect, it } from 'vitest';
import { buildDataSourceOptions } from '../data-source.options';

describe('buildDataSourceOptions', () => {
  it('never synchronizes the schema', () => {
    expect(buildDataSourceOptions({ DATABASE_URL: 'postgres://db/app' }).synchronize).toBe(false);
  });
});
