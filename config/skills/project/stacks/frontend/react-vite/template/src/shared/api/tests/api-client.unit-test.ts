import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { apiGet } from '../api-client';
import { ApiError } from '../api-error';

const Schema = z.object({ status: z.literal('ok') });

function answer(status: number, body: unknown): void {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status }))));
}

describe('apiGet', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the body when it matches the schema', async () => {
    answer(200, { status: 'ok' });
    await expect(apiGet('/health', Schema)).resolves.toEqual({ status: 'ok' });
  });

  it('rejects a body that does not match the schema', async () => {
    answer(200, { status: 'nope' });
    await expect(apiGet('/health', Schema)).rejects.toBeInstanceOf(ApiError);
  });

  it('rejects an error status with that status', async () => {
    answer(503, { status: 'unavailable' });
    await expect(apiGet('/health', Schema)).rejects.toMatchObject({ status: 503 });
  });
});
