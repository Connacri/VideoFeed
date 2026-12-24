export type Platform = 'youtube' | 'tiktok';
export type SourceType = 'video' | 'playlist' | 'profile';
export type AppRole = 'user' | 'admin';

export interface UserProfile {
  id: string;
  email: string;
  display_name: string | null;
  avatar_url?: string | null;
  role: AppRole;
  is_active: boolean;
}

export interface FeedSource {
  id: string;
  platform: Platform;
  source_type: SourceType;
  source_url: string;
  title: string | null;
  is_active: boolean;
  sort_order: number;
  created_by: string;
  created_at: string;
}

export interface FeedItem {
  id: string;
  source_id: string;
  platform: Platform;
  source_type: SourceType;
  external_id: string;
  canonical_url: string;
  title: string | null;
  thumbnail_url: string | null;
  position: number;
  is_active: boolean;
}

export interface WatchEvent {
  event_id: string;
  user_id: string;
  feed_item_id: string;
  occurred_at: string;
  progress_seconds: number | null;
  duration_seconds: number | null;
  completed: boolean;
  sync_state?: 'pending' | 'synced' | 'error';
}

export interface FavoriteEntry {
  user_id: string;
  feed_item_id: string;
  created_at: string;
}

export interface OutboxEntry {
  event_id: string;
  table_name: 'watch_history';
  payload: WatchEvent;
  created_at: string;
  attempts: number;
}

export interface SyncStatus {
  pending_count: number;
  last_success_at: string | null;
  last_error: string | null;
  is_running: boolean;
  mode: 'supabase' | 'local';
}

export interface NormalizedSourceResult {
  platform: Platform;
  source_type: SourceType;
  external_id: string;
  canonical_url: string;
  embed_url: string | null;
  limitation_note: string | null;
}

export type AppTab = 'feed' | 'history' | 'favorites' | 'profile';
