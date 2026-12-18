import { apiClient } from './apiClient';

export interface SearchHistoryEntry {
  id: number;
  keyword: string;
  searchedAt: string;
}

const GUEST_STORAGE_KEY = 'techora_search_history_guest';
const MAX_ITEMS = 8;

const readGuestHistory = (): SearchHistoryEntry[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x.keyword === 'string' && x.keyword.trim().length > 0)
      .slice(0, MAX_ITEMS);
  } catch {
    return [];
  }
};

const writeGuestHistory = (items: SearchHistoryEntry[]) => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(items.slice(0, MAX_ITEMS)));
  } catch {
    // Ignore quota errors.
  }
};

export const searchHistoryService = {
  async list(isAuthenticated: boolean): Promise<SearchHistoryEntry[]> {
    if (!isAuthenticated) {
      return readGuestHistory();
    }
    try {
      const res = await apiClient.get<{ success: boolean; data: SearchHistoryEntry[] }>(
        '/users/search-history',
        { params: { limit: MAX_ITEMS } }
      );
      return Array.isArray(res.data?.data) ? res.data.data : [];
    } catch {
      return [];
    }
  },

  async save(keyword: string, isAuthenticated: boolean): Promise<SearchHistoryEntry[]> {
    const trimmed = keyword.trim().slice(0, 120);
    if (!trimmed) {
      return this.list(isAuthenticated);
    }

    if (!isAuthenticated) {
      const current = readGuestHistory().filter(
        (x) => x.keyword.toLowerCase() !== trimmed.toLowerCase()
      );
      const next: SearchHistoryEntry[] = [
        { id: Date.now(), keyword: trimmed, searchedAt: new Date().toISOString() },
        ...current,
      ].slice(0, MAX_ITEMS);
      writeGuestHistory(next);
      return next;
    }

    try {
      const res = await apiClient.post<{ success: boolean; data: SearchHistoryEntry[] }>(
        '/users/search-history',
        { keyword: trimmed }
      );
      return Array.isArray(res.data?.data) ? res.data.data : [];
    } catch {
      return [];
    }
  },

  async remove(id: number, isAuthenticated: boolean): Promise<void> {
    if (!isAuthenticated) {
      const next = readGuestHistory().filter((x) => x.id !== id);
      writeGuestHistory(next);
      return;
    }
    try {
      await apiClient.delete(`/users/search-history/${id}`);
    } catch {
      // Best-effort delete.
    }
  },

  async clear(isAuthenticated: boolean): Promise<void> {
    if (!isAuthenticated) {
      writeGuestHistory([]);
      return;
    }
    try {
      await apiClient.delete('/users/search-history');
    } catch {
      // Best-effort clear.
    }
  },
};
