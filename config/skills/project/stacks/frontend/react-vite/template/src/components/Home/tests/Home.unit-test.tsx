import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { answer } from '@/test/fetch-stub';
import { QueryWrapper } from '@/test/query-wrapper';
import { Home } from '..';

describe('Home', () => {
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
