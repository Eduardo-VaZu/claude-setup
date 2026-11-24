import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { answer } from '@/test/fetch-stub';
import { apiDelete, apiGet, apiPatch, apiPost } from '../api-client';
import { ApiError } from '../api-error';

const Schema = z.object({ status: z.literal('ok') });

describe('apiGet', () => {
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

describe.each([
  ['POST', apiPost],
  ['PATCH', apiPatch],
] as const)('%s', (method, call) => {
  it('sends the JSON body with the method and validates the answer', async () => {
    const fetchMock = answer(200, { status: 'ok' });
    await expect(call('/things', Schema, { a: 1 })).resolves.toEqual({ status: 'ok' });
    const init = fetchMock.mock.calls[0]?.[1];
    expect(init?.method).toBe(method);
    expect(init?.body).toBe('{"a":1}');
  });

  it('rejects a body that does not match the schema', async () => {
    answer(200, { status: 'nope' });
    await expect(call('/things', Schema, {})).rejects.toBeInstanceOf(ApiError);
  });
});

describe('apiDelete', () => {
  it('sends DELETE and resolves undefined on an empty 204', async () => {
    const fetchMock = answer(204);
    await expect(apiDelete('/things/1')).resolves.toBeUndefined();
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('DELETE');
  });

  it('rejects a 200 with a body, which is not the empty answer it expects', async () => {
    answer(200, { status: 'ok' });
    await expect(apiDelete('/things/1')).rejects.toBeInstanceOf(ApiError);
  });

  it('rejects an error status with that status', async () => {
    answer(404, { detail: 'not found' });
    await expect(apiDelete('/things/1')).rejects.toMatchObject({ status: 404 });
  });
});
