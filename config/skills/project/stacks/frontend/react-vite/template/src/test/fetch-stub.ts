import { vi } from 'vitest';

export interface Reply {
  status: number;
  body?: unknown;
}

// Stubs the global fetch; the reply may depend on the request. No body (a 204) sends none.
export function stubFetch(reply: (url: string, init: RequestInit | undefined) => Reply) {
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    const { status, body } = reply(url, init);
    return Promise.resolve(new Response(body === undefined ? null : JSON.stringify(body), { status }));
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

export function answer(status: number, body?: unknown) {
  return stubFetch(() => ({ status, body }));
}
