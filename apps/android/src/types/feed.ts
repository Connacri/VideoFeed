export type Platform = 'youtube' | 'tiktok';
export type SourceType = 'video' | 'playlist' | 'profile';

export type FeedItem = {
  id: string;
  source_id: string;
  platform: Platform;
  external_id: string;
  canonical_url: string;
  title: string | null;
  thumbnail_url: string | null;
  position: number;
};

export type WatchEvent = {
  event_id: string;
  user_id: string;
  feed_item_id: string;
  occurred_at: string;
  progress_seconds: number | null;
  duration_seconds: number | null;
  completed: boolean;
};
