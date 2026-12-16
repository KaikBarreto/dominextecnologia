import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useIsMobile } from '@/hooks/use-mobile';

describe('useIsMobile shell breakpoint', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    [1000, true],
    [1024, false],
    [1093, false],
    [1280, false],
    [1366, false],
  ])('classifica %ipx como mobile=%s', async (width, expected) => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });

    const { result, unmount } = renderHook(() => useIsMobile());
    await waitFor(() => expect(result.current).toBe(expected));
    unmount();
  });

  it('usa listeners legados do MediaQueryList no Safari antigo', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    const addListener = vi.fn();
    const removeListener = vi.fn();

    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: true,
      media: '(max-width: 1023px)',
      onchange: null,
      addListener,
      removeListener,
      dispatchEvent: vi.fn(),
    } as unknown as MediaQueryList);

    const { result, unmount } = renderHook(() => useIsMobile());

    await waitFor(() => expect(result.current).toBe(true));
    expect(addListener).toHaveBeenCalledOnce();

    unmount();
    expect(removeListener).toHaveBeenCalledOnce();
  });
});
