import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { toast } from 'sonner';
import { afterEach, vi } from 'vitest';

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

afterEach(() => {
  cleanup();
  vi.mocked(toast.error).mockClear();
  vi.mocked(toast.success).mockClear();
  // One place, so no test file can leak its fetch stub into the next.
  vi.unstubAllGlobals();
});
