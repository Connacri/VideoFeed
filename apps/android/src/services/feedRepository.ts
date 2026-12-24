import {supabase} from '../lib/supabase';
import type {FeedItem} from '../types/feed';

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
