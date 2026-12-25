import {supabase} from '../lib/supabase';
import type {FeedItem} from '../types/feed';

export type FavoriteFeedItem = {
  feed_item_id: string;
  created_at: string;
  item: FeedItem;
};

export async function loadFeed(limit = 20, afterPosition = -1): Promise<FeedItem[]> {
  const {data, error} = await supabase
    .from('feed_items')
    .select('id,source_id,platform,external_id,canonical_url,title,thumbnail_url,position')
    .eq('is_active', true)
    .gt('position', afterPosition)
    .order('position', {ascending: true})
    .limit(limit);

  if (error) throw error;
  return (data ?? []) as FeedItem[];
}

export async function loadMyHistory(limit = 50) {
  const {data, error} = await supabase
    .from('watch_history')
    .select('event_id,feed_item_id,occurred_at,progress_seconds,duration_seconds,completed')
    .order('occurred_at', {ascending: false})
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

export async function loadMyFavorites(limit = 50): Promise<FavoriteFeedItem[]> {
  const {data, error} = await supabase
    .from('favorites')
    .select('feed_item_id,created_at,feed_items!inner(id,source_id,platform,external_id,canonical_url,title,thumbnail_url,position)')
    .order('created_at', {ascending: false})
    .limit(limit);

  if (error) throw error;

  const rows = (data ?? []) as unknown as Array<{
    feed_item_id: string;
    created_at: string;
    feed_items: FeedItem;
  }>;

  return rows.map(row => ({
    feed_item_id: row.feed_item_id,
    created_at: row.created_at,
    item: row.feed_items,
  }));
}

export async function removeFavorite(feedItemId: string): Promise<void> {
  const {error} = await supabase
    .from('favorites')
    .delete()
    .eq('feed_item_id', feedItemId);

  if (error) throw error;
}
