import { z } from 'zod';
import { env } from '@/shared/config';
import { ApiError } from './api-error';

const TIMEOUT_MS = 15_000;

// Transport only: knows no domain, and validates each answer against the schema the caller passes.
export async function apiRequest<TSchema extends z.ZodType>(
  path: string,
  schema: TSchema,
  init: RequestInit = {},
): Promise<z.infer<TSchema>> {
  const headers = new Headers(init.headers);
  if (!headers.has('content-type')) headers.set('content-type', 'application/json');
  let response: Response;
  try {
    response = await fetch(`${env.VITE_API_BASE_URL}${path}`, {
      ...init,
      headers,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (cause) {
    throw new ApiError('The server could not be reached.', 0, { cause });
  }
  if (!response.ok) throw new ApiError(`The server answered ${String(response.status)}.`, response.status);
  const body: unknown = response.status === 204 ? undefined : await response.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new ApiError('The server sent an unexpected answer.', response.status, { cause: parsed.error });
  return parsed.data;
}

export function apiGet<TSchema extends z.ZodType>(path: string, schema: TSchema): Promise<z.infer<TSchema>> {
  return apiRequest(path, schema);
}

export function apiPost<TSchema extends z.ZodType>(path: string, schema: TSchema, body: unknown): Promise<z.infer<TSchema>> {
  return apiRequest(path, schema, { method: 'POST', body: JSON.stringify(body) });
}

export function apiPatch<TSchema extends z.ZodType>(path: string, schema: TSchema, body: unknown): Promise<z.infer<TSchema>> {
  return apiRequest(path, schema, { method: 'PATCH', body: JSON.stringify(body) });
}

// A delete answers 204 with no body; anything else is unexpected.
export function apiDelete(path: string): Promise<undefined> {
  return apiRequest(path, z.undefined(), { method: 'DELETE' });
}
