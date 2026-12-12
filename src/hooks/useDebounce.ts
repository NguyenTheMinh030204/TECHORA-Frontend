import { useState, useEffect } from 'react';

/** Trì hoãn cập nhật giá trị (dùng cho ô tìm kiếm, bộ lọc) sau khoảng delay ms. */
export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}
