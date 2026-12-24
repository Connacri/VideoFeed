import {supabase} from '../lib/supabase';
import type {WatchEvent} from '../types/feed';

export async function syncWatchEvent(event: WatchEvent): Promise<void> {
  // event_id is a client-generated UUID; database uniqueness makes retries idempotent.
  const {error} = await supabase.from('watch_history').upsert(event, {
    onConflict: 'event_id',
    ignoreDuplicates: false,
  });
  if (error) throw error;
}

// Production implementation: persist event + outbox atomically through Rust/SQLite,
// then retry with exponential backoff and delete/mark outbox row only after server ack.
