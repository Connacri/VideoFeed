import {isSupabaseConfigured, supabase} from '../lib/supabase';
import {
  getYoutubeThumbnail,
  inferSourceTypeFromUrl,
  normalizeSourceUrl,
  validateWatchProgress,
} from '../lib/urlPolicy';
import type {
  FavoriteEntry,
  FeedItem,
  FeedSource,
  OutboxEntry,
  Platform,
  SourceType,
  SyncStatus,
  UserProfile,
  WatchEvent,
} from '../types/feed';
import {createUuid, localStore} from './storage';

const LOCAL_USER_ID = 'local-user';

export function getLocalUserProfile(): UserProfile {
  return {
    id: LOCAL_USER_ID,
    email: 'session.locale@videofeed',
    display_name: 'Mode local',
    role: 'admin',
    is_active: true,
  };
}

export async function loadCurrentProfile(): Promise<UserProfile | null> {
  if (!supabase) return getLocalUserProfile();

  const {
    data: {user},
  } = await supabase.auth.getUser();
  if (!user) return null;

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const metaName =
    (typeof meta.display_name === 'string' && meta.display_name.trim()) ||
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    null;
  const metaAvatar =
    (typeof meta.avatar_url === 'string' && meta.avatar_url.trim()) ||
    (typeof meta.picture === 'string' && meta.picture.trim()) ||
    null;

  const {data, error} = await supabase
    .from('profiles')
    .select('id,display_name,role,is_active')
    .eq('id', user.id)
    .maybeSingle();

  if (error || !data) {
    return {
      id: user.id,
      email: user.email ?? '',
      display_name: metaName,
      avatar_url: metaAvatar,
      role: 'user',
      is_active: true,
    };
  }

  return {
    id: data.id as string,
    email: user.email ?? '',
    display_name: ((data.display_name as string | null) || metaName) ?? null,
    avatar_url: metaAvatar,
    role: data.role === 'admin' ? 'admin' : 'user',
    is_active: Boolean(data.is_active),
  };
}

export async function loadSources(): Promise<FeedSource[]> {
  if (!supabase) {
    return [...localStore.getSources()].sort((a, b) => a.sort_order - b.sort_order);
  }

  const {data, error} = await supabase
    .from('feed_sources')
    .select('id,platform,source_type,source_url,title,is_active,sort_order,created_by,created_at')
    .order('sort_order', {ascending: true});

  if (error) throw error;
  const rows = (data ?? []) as FeedSource[];
  localStore.setSources(rows);
  return rows;
}

export async function loadFeed(limit = 50, afterPosition = -1): Promise<FeedItem[]> {
  if (!supabase) {
    return localStore
      .getItems()
      .filter(item => item.is_active && item.position > afterPosition)
      .sort((a, b) => a.position - b.position)
      .slice(0, limit);
  }

  const {data, error} = await supabase
    .from('feed_items')
    .select('id,source_id,platform,external_id,canonical_url,title,thumbnail_url,position,is_active')
    .eq('is_active', true)
    .gt('position', afterPosition)
    .order('position', {ascending: true})
    .limit(limit);

  if (error) throw error;
  const rows = ((data ?? []) as Array<Omit<FeedItem, 'source_type'>>).map(row => ({
    ...row,
    source_type: inferSourceTypeFromUrl(row.canonical_url),
  }));
  localStore.setItems(rows);
  return rows;
}

export async function addSourceAndItem(params: {
  url: string;
  title?: string;
  userId: string;
}): Promise<{source: FeedSource; item: FeedItem; limitationNote: string | null}> {
  const normalized = normalizeSourceUrl(params.url);
  const existingSources = await loadSources();
  const cleanTitle = params.title?.trim() || null;

  if (
    existingSources.some(
      s => s.source_url.toLowerCase() === normalized.canonical_url.toLowerCase()
    )
  ) {
    throw new Error('Cette source est déjà enregistrée.');
  }

  const now = new Date().toISOString();
  const nextOrder = existingSources.reduce((max, s) => Math.max(max, s.sort_order), -1) + 1;

  if (!supabase) {
    const source: FeedSource = {
      id: createUuid(),
      platform: normalized.platform,
      source_type: normalized.source_type,
      source_url: normalized.canonical_url,
      title: cleanTitle ?? defaultLabel(normalized.platform, normalized.source_type, normalized.external_id),
      is_active: true,
      sort_order: nextOrder,
      created_by: params.userId,
      created_at: now,
    };

    const existingItems = localStore.getItems();
    const duplicateItem = existingItems.find(
      item =>
        item.platform === normalized.platform && item.external_id === normalized.external_id
    );
    if (duplicateItem) {
      throw new Error('Ce contenu est déjà présent dans le flux.');
    }

    const nextPos = existingItems.reduce((max, item) => Math.max(max, item.position), -1) + 1;
    const item: FeedItem = {
      id: createUuid(),
      source_id: source.id,
      platform: normalized.platform,
      source_type: normalized.source_type,
      external_id: normalized.external_id,
      canonical_url: normalized.canonical_url,
      title: source.title,
      thumbnail_url:
        normalized.platform === 'youtube'
          ? getYoutubeThumbnail(normalized.external_id, normalized.source_type)
          : null,
      position: nextPos,
      is_active: true,
    };

    localStore.setSources([...existingSources, source]);
    localStore.setItems([...existingItems, item]);
    return {source, item, limitationNote: normalized.limitation_note};
  }

  const {data: insertedSource, error: sourceError} = await supabase
    .from('feed_sources')
    .insert({
      platform: normalized.platform,
      source_type: normalized.source_type,
      source_url: normalized.canonical_url,
      title: cleanTitle ?? defaultLabel(normalized.platform, normalized.source_type, normalized.external_id),
      is_active: true,
      sort_order: nextOrder,
      created_by: params.userId,
    })
    .select('id,platform,source_type,source_url,title,is_active,sort_order,created_by,created_at')
    .single();

  if (sourceError) throw sourceError;

  const source = insertedSource as FeedSource;
  const {data: insertedItem, error: itemError} = await supabase
    .from('feed_items')
    .insert({
      source_id: source.id,
      platform: normalized.platform,
      external_id: normalized.external_id,
      canonical_url: normalized.canonical_url,
      title: source.title,
      thumbnail_url:
        normalized.platform === 'youtube'
          ? getYoutubeThumbnail(normalized.external_id, normalized.source_type)
          : null,
      position: nextOrder,
      is_active: true,
    })
    .select('id,source_id,platform,external_id,canonical_url,title,thumbnail_url,position,is_active')
    .single();

  if (itemError) {
    await supabase.from('feed_sources').delete().eq('id', source.id);
    if (itemError.code === '23505') {
      throw new Error('Ce contenu est déjà présent dans le flux.');
    }
    throw itemError;
  }

  const item: FeedItem = {
    ...(insertedItem as Omit<FeedItem, 'source_type'>),
    source_type: normalized.source_type,
  };

  return {source, item, limitationNote: normalized.limitation_note};
}

export async function toggleSourceActive(sourceId: string, isActive: boolean): Promise<void> {
  if (!supabase) {
    const sources = localStore.getSources().map(s =>
      s.id === sourceId ? {...s, is_active: isActive} : s
    );
    const items = localStore.getItems().map(item =>
      item.source_id === sourceId ? {...item, is_active: isActive} : item
    );
    localStore.setSources(sources);
    localStore.setItems(items);
    return;
  }

  const {error: sourceError} = await supabase
    .from('feed_sources')
    .update({is_active: isActive})
    .eq('id', sourceId);
  if (sourceError) throw sourceError;

  const {error: itemError} = await supabase
    .from('feed_items')
    .update({is_active: isActive})
    .eq('source_id', sourceId);
  if (itemError) throw itemError;
}

export async function deleteSource(sourceId: string): Promise<void> {
  if (!supabase) {
    localStore.setSources(localStore.getSources().filter(s => s.id !== sourceId));
    localStore.setItems(localStore.getItems().filter(item => item.source_id !== sourceId));
    return;
  }

  const {error} = await supabase.from('feed_sources').delete().eq('id', sourceId);
  if (error) throw error;
}

export async function updateSourceTitle(sourceId: string, title: string): Promise<void> {
  const cleanTitle = title.trim();
  if (!cleanTitle) {
    throw new Error('Le titre ne peut pas être vide.');
  }

  if (!supabase) {
    localStore.setSources(
      localStore.getSources().map(s => (s.id === sourceId ? {...s, title: cleanTitle} : s))
    );
    localStore.setItems(
      localStore.getItems().map(item =>
        item.source_id === sourceId ? {...item, title: cleanTitle} : item
      )
    );
    return;
  }

  const [sourceRes, itemRes] = await Promise.all([
    supabase.from('feed_sources').update({title: cleanTitle}).eq('id', sourceId),
    supabase.from('feed_items').update({title: cleanTitle}).eq('source_id', sourceId),
  ]);
  if (sourceRes.error) throw sourceRes.error;
  if (itemRes.error) throw itemRes.error;
}

export async function addSourcesBulk(params: {
  rawLines: string;
  userId: string;
}): Promise<{added: number; skipped: number; errors: string[]}> {
  const lines = params.rawLines
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);

  let added = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const line of lines) {
    try {
      await addSourceAndItem({url: line, userId: params.userId});
      added += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'URL invalide';
      if (msg.includes('déjà')) {
        skipped += 1;
      } else {
        errors.push(`${line} → ${msg}`);
      }
    }
  }

  return {added, skipped, errors};
}

export async function moveSourceOrder(sourceId: string, direction: 'up' | 'down'): Promise<void> {
  const ordered = await loadSources();
  const index = ordered.findIndex(s => s.id === sourceId);
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (index < 0 || targetIndex < 0 || targetIndex >= ordered.length) return;

  const current = ordered[index];
  const neighbor = ordered[targetIndex];
  if (!current || !neighbor) return;

  const swapped = [...ordered];
  swapped[index] = {...neighbor, sort_order: index};
  swapped[targetIndex] = {...current, sort_order: targetIndex};

  const reindexed = swapped.map((s, idx) => ({...s, sort_order: idx}));

  if (!supabase) {
    const orderBySource = new Map(reindexed.map(s => [s.id, s.sort_order]));
    localStore.setSources(reindexed);
    localStore.setItems(
      localStore.getItems().map(item => ({
        ...item,
        position: orderBySource.get(item.source_id) ?? item.position,
      }))
    );
    return;
  }

  const results = await Promise.all([
    supabase.from('feed_sources').update({sort_order: targetIndex}).eq('id', current.id),
    supabase.from('feed_sources').update({sort_order: index}).eq('id', neighbor.id),
    supabase.from('feed_items').update({position: targetIndex}).eq('source_id', current.id),
    supabase.from('feed_items').update({position: index}).eq('source_id', neighbor.id),
  ]);
  const failed = results.find(r => r.error);
  if (failed?.error) throw failed.error;
}

export async function loadMyHistory(userId: string, limit = 100): Promise<WatchEvent[]> {
  if (!supabase) {
    return localStore
      .getHistory()
      .filter(ev => ev.user_id === userId)
      .sort((a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime())
      .slice(0, limit);
  }

  const {data, error} = await supabase
    .from('watch_history')
    .select('event_id,user_id,feed_item_id,occurred_at,progress_seconds,duration_seconds,completed')
    .eq('user_id', userId)
    .order('occurred_at', {ascending: false})
    .limit(limit);

  if (error) throw error;
  const rows = ((data ?? []) as WatchEvent[]).map(row => ({...row, sync_state: 'synced' as const}));
  localStore.setHistory(rows);
  return rows;
}

export async function recordWatchEvent(params: {
  userId: string;
  feedItemId: string;
  progressSeconds?: number | null;
  durationSeconds?: number | null;
  completed?: boolean;
}): Promise<WatchEvent> {
  const progress = params.progressSeconds ?? null;
  const duration = params.durationSeconds ?? null;
  const validationError = validateWatchProgress(progress, duration);
  if (validationError) throw new Error(validationError);

  const event: WatchEvent = {
    event_id: createUuid(),
    user_id: params.userId,
    feed_item_id: params.feedItemId,
    occurred_at: new Date().toISOString(),
    progress_seconds: progress,
    duration_seconds: duration,
    completed: Boolean(params.completed),
    sync_state: supabase ? 'pending' : 'synced',
  };

  // Persist locally immediately (mirrors Rust SQLite + transactional outbox pattern).
  const currentHistory = localStore.getHistory();
  localStore.setHistory([event, ...currentHistory.filter(e => e.event_id !== event.event_id)]);

  if (!supabase) {
    localStore.setLastSync(event.occurred_at);
    return event;
  }

  const outbox = localStore.getOutbox();
  const outboxEntry: OutboxEntry = {
    event_id: event.event_id,
    table_name: 'watch_history',
    payload: {
      event_id: event.event_id,
      user_id: event.user_id,
      feed_item_id: event.feed_item_id,
      occurred_at: event.occurred_at,
      progress_seconds: event.progress_seconds,
      duration_seconds: event.duration_seconds,
      completed: event.completed,
    },
    created_at: event.occurred_at,
    attempts: 0,
  };
  localStore.setOutbox([outboxEntry, ...outbox]);

  try {
    await syncOutbox();
    return {...event, sync_state: 'synced'};
  } catch {
    return {...event, sync_state: 'pending'};
  }
}

export async function deleteHistoryEvent(eventId: string): Promise<void> {
  localStore.setHistory(localStore.getHistory().filter(e => e.event_id !== eventId));
  localStore.setOutbox(localStore.getOutbox().filter(e => e.event_id !== eventId));

  if (!supabase) return;
  const {error} = await supabase.from('watch_history').delete().eq('event_id', eventId);
  if (error) throw error;
}

export async function clearMyHistory(userId: string): Promise<void> {
  localStore.setHistory(localStore.getHistory().filter(e => e.user_id !== userId));
  localStore.setOutbox(localStore.getOutbox().filter(e => e.payload.user_id !== userId));

  if (!supabase) return;
  const {error} = await supabase.from('watch_history').delete().eq('user_id', userId);
  if (error) throw error;
}

export async function loadMyFavorites(userId: string): Promise<FavoriteEntry[]> {
  if (!supabase) {
    return localStore
      .getFavorites()
      .filter(fav => fav.user_id === userId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  const {data, error} = await supabase
    .from('favorites')
    .select('user_id,feed_item_id,created_at')
    .eq('user_id', userId)
    .order('created_at', {ascending: false});

  if (error) throw error;
  const rows = (data ?? []) as FavoriteEntry[];
  localStore.setFavorites(rows);
  return rows;
}

export async function toggleFavorite(userId: string, feedItemId: string): Promise<boolean> {
  const favorites = localStore.getFavorites();
  const exists = favorites.some(f => f.user_id === userId && f.feed_item_id === feedItemId);

  if (exists) {
    localStore.setFavorites(
      favorites.filter(f => !(f.user_id === userId && f.feed_item_id === feedItemId))
    );
    if (supabase) {
      const {error} = await supabase
        .from('favorites')
        .delete()
        .eq('user_id', userId)
        .eq('feed_item_id', feedItemId);
      if (error) {
        localStore.setFavorites(favorites);
        throw error;
      }
    }
    return false;
  }

  const entry: FavoriteEntry = {
    user_id: userId,
    feed_item_id: feedItemId,
    created_at: new Date().toISOString(),
  };
  localStore.setFavorites([entry, ...favorites]);

  if (supabase) {
    const {error} = await supabase.from('favorites').insert(entry);
    if (error) {
      localStore.setFavorites(favorites);
      throw error;
    }
  }
  return true;
}

export async function syncOutbox(): Promise<SyncStatus> {
  if (!supabase) {
    const now = new Date().toISOString();
    localStore.setLastSync(now);
    return {
      pending_count: 0,
      last_success_at: now,
      last_error: null,
      is_running: false,
      mode: 'local',
    };
  }

  const pending = localStore.getOutbox();
  if (pending.length === 0) {
    return getSyncStatus();
  }

  const remaining: OutboxEntry[] = [];
  let lastError: string | null = null;
  const syncedIds = new Set<string>();

  for (const entry of pending) {
    const {error} = await supabase.from('watch_history').upsert(entry.payload, {
      onConflict: 'event_id',
      ignoreDuplicates: false,
    });
    if (error) {
      remaining.push({...entry, attempts: entry.attempts + 1});
      lastError = error.message;
    } else {
      syncedIds.add(entry.event_id);
    }
  }

  localStore.setOutbox(remaining);
  if (syncedIds.size > 0) {
    const updatedHistory = localStore.getHistory().map(row =>
      syncedIds.has(row.event_id) ? {...row, sync_state: 'synced' as const} : row
    );
    localStore.setHistory(updatedHistory);
    localStore.setLastSync(new Date().toISOString());
  }

  return {
    pending_count: remaining.length,
    last_success_at: localStore.getLastSync(),
    last_error: lastError,
    is_running: false,
    mode: isSupabaseConfigured ? 'supabase' : 'local',
  };
}

export function getSyncStatus(): SyncStatus {
  return {
    pending_count: localStore.getOutbox().length,
    last_success_at: localStore.getLastSync(),
    last_error: null,
    is_running: false,
    mode: isSupabaseConfigured ? 'supabase' : 'local',
  };
}

function defaultLabel(platform: Platform, sourceType: SourceType, externalId: string): string {
  const provider = platform === 'youtube' ? 'YouTube' : 'TikTok';
  const typeLabel =
    sourceType === 'playlist' ? 'Playlist' : sourceType === 'profile' ? 'Profil' : 'Vidéo';
  return `${provider} · ${typeLabel} (${externalId})`;
}
