import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryWrapper } from '@/test/query-wrapper';
import { Home } from '..';

function answer(status: number, body: unknown): void {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status }))));
}

describe('Home', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows the backend status', async () => {
    answer(200, { status: 'ok' });
    render(<Home />, { wrapper: QueryWrapper });
    expect(await screen.findByText('Backend: ok')).toBeInTheDocument();
  });

  it('says when the backend is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('offline'))));
    render(<Home />, { wrapper: QueryWrapper });
    expect(await screen.findByText('Backend: unreachable', {}, { timeout: 5000 })).toBeInTheDocument();
  });
});
