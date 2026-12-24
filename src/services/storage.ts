import type {FavoriteEntry, FeedItem, FeedSource, OutboxEntry, WatchEvent} from '../types/feed';

const STORAGE_KEYS = {
  sources: 'videofeed.sources.v1',
  items: 'videofeed.items.v1',
  history: 'videofeed.history.v1',
  favorites: 'videofeed.favorites.v1',
  outbox: 'videofeed.outbox.v1',
  lastSync: 'videofeed.last_sync.v1',
} as const;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-browsing failures silently.
  }
}

export const localStore = {
  getSources: (): FeedSource[] => readJson<FeedSource[]>(STORAGE_KEYS.sources, []),
  setSources: (rows: FeedSource[]): void => writeJson(STORAGE_KEYS.sources, rows),

  getItems: (): FeedItem[] => readJson<FeedItem[]>(STORAGE_KEYS.items, []),
  setItems: (rows: FeedItem[]): void => writeJson(STORAGE_KEYS.items, rows),

  getHistory: (): WatchEvent[] => readJson<WatchEvent[]>(STORAGE_KEYS.history, []),
  setHistory: (rows: WatchEvent[]): void => writeJson(STORAGE_KEYS.history, rows),

  getFavorites: (): FavoriteEntry[] => readJson<FavoriteEntry[]>(STORAGE_KEYS.favorites, []),
  setFavorites: (rows: FavoriteEntry[]): void => writeJson(STORAGE_KEYS.favorites, rows),

  getOutbox: (): OutboxEntry[] => readJson<OutboxEntry[]>(STORAGE_KEYS.outbox, []),
  setOutbox: (rows: OutboxEntry[]): void => writeJson(STORAGE_KEYS.outbox, rows),

  getLastSync: (): string | null => readJson<string | null>(STORAGE_KEYS.lastSync, null),
  setLastSync: (iso: string | null): void => writeJson(STORAGE_KEYS.lastSync, iso),
};

export function createUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => {
    const rand = Math.floor(Math.random() * 16);
    const value = char === 'x' ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}
