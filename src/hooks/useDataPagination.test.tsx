import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useDataPagination } from '@/hooks/useDataPagination';

describe('useDataPagination', () => {
  afterEach(() => vi.restoreAllMocks());

  it('continua funcional quando o sessionStorage está bloqueado', () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Storage bloqueado', 'SecurityError');
    });
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Storage bloqueado', 'SecurityError');
    });

    const { result } = renderHook(() =>
      useDataPagination([1, 2, 3], 25, 'inventory-kardex-movements'),
    );

    expect(result.current.page).toBe(1);
    expect(result.current.pageSize).toBe(25);
    expect(result.current.paginatedItems).toEqual([1, 2, 3]);
    expect(getItem).toHaveBeenCalled();
    expect(setItem).toHaveBeenCalled();
  });
});
